# app/api/auth.py - Routes d'authentification
from fastapi import APIRouter, Depends, HTTPException, status, Response, Header, Body, Query, Cookie
from fastapi.responses import RedirectResponse
from pydantic import EmailStr
import re
from urllib.parse import quote
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.database import get_db
from app.services.auth import (
    authenticate_user, create_user, create_access_token, create_refresh_token,
    decode_token, update_last_login, get_user_by_id, get_user_by_username,
    get_user_by_email, get_user_by_email_case_insensitive, get_password_hash, verify_password,
    issue_verification_token, verify_email_token,
    issue_password_reset_token, reset_password_with_token,
)
from app.schemas.auth import (
    UserCreate, UserLogin, UserResponse, Token, TokenPayload, RefreshRequest,
    EmailVerifyRequest, UserUpdate, PasswordChange,
    ForgotPasswordRequest, PasswordReset,
)
from app.services.email import (
    send_verification_email, send_password_changed_email,
    send_email_changed_email, verification_url,
    send_password_reset_email, send_password_reset_confirmation_email,
    password_reset_url,
)
from app.config import settings
from app.models.user import User
from app.services.api_keys import resolve_api_key, create_guest_session

router = APIRouter(prefix="/auth", tags=["auth"])


def _extract_bearer_token(
    authorization: Optional[str] = None,
    x_api_key: Optional[str] = None,
) -> Optional[str]:
    """Accept ``Authorization: Bearer …`` and the portable ``X-API-Key`` header."""
    if x_api_key and x_api_key.strip():
        return x_api_key.strip()
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        return token or None
    return None


async def _resolve_user_from_token(db: AsyncSession, token: str) -> User | None:
    # Personal / guest API keys use a recognisable prefix and are hashed in DB.
    if token.startswith(("sr_live_", "sr_guest_", "sr_")):
        return await resolve_api_key(db, token)
    payload = decode_token(token)
    if not payload or payload.type != "access":
        return None
    user = await get_user_by_id(db, payload.sub)
    if not user or not user.is_active:
        return None
    return user


# Dependency pour récupérer l'utilisateur courant
async def get_current_user_dependency(
    authorization: Optional[str] = Header(default=None),
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
    db: AsyncSession = Depends(get_db)
) -> User:
    token = _extract_bearer_token(authorization, x_api_key)
    if not token:
        raise HTTPException(status_code=401, detail="Token manquant")

    user = await _resolve_user_from_token(db, token)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Token ou clé API invalide ou expiré",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


async def get_current_user_optional(
    authorization: Optional[str] = Header(default=None),
    x_api_key: Optional[str] = Header(default=None, alias="X-API-Key"),
    db: AsyncSession = Depends(get_db)
) -> User | None:
    """Récupère l'utilisateur s'il est authentifié, sinon None (accès invité/public)."""
    token = _extract_bearer_token(authorization, x_api_key)
    if not token:
        return None
    return await _resolve_user_from_token(db, token)


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate, db: AsyncSession = Depends(get_db)):
    """Inscription d'un nouvel utilisateur."""
    # Vérifier si username/email existe déjà
    existing = await get_user_by_username(db, user_data.username)
    if existing:
        raise HTTPException(status_code=400, detail="Nom d'utilisateur déjà pris")
    existing = await get_user_by_email(db, user_data.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")

    try:
        user = await create_user(db, user_data.model_dump())
        raw_token = issue_verification_token(user)
        await db.commit()
        await db.refresh(user)
        await send_verification_email(user, raw_token)
        return user
    except ValueError as e:
        # Mot de passe refuse par bcrypt (ex: caractere nul)
        raise HTTPException(status_code=400, detail=f"Mot de passe invalide: {e}")
    except Exception as e:
        import traceback
        import sys
        traceback.print_exc(file=sys.stderr)
        if settings.DEBUG:
            raise HTTPException(status_code=500, detail=f"Registration failed: {type(e).__name__}: {str(e)}")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur")

@router.get("/debug/test-db")
async def debug_test_db(db: AsyncSession = Depends(get_db)):
    """Test database connection."""
    from sqlalchemy import text
    result = await db.execute(text("SELECT 1"))
    return {"result": result.scalar()}


@router.post("/login", response_model=Token)
async def login(response: Response, credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    """Connexion - retourne access + refresh tokens. Accepte username OU email."""
    identifier = credentials.username or credentials.email
    user = await authenticate_user(db, identifier, credentials.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides",
            headers={"WWW-Authenticate": "Bearer"},
        )

    await update_last_login(db, user)

    access_token = create_access_token(user.id, username=user.username, email=user.email)
    refresh_token = create_refresh_token(user.id)

    # Cookie sécurisé pour le refresh token
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/auth/refresh"
    )

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user)
    )


@router.post("/refresh", response_model=Token)
async def refresh_token(
    response: Response,
    payload: RefreshRequest | None = Body(default=None),
    refresh_token: str | None = Query(default=None, description="Refresh token (query param, legacy)"),
    refresh_cookie: str | None = Cookie(default=None, alias="refresh_token"),
    db: AsyncSession = Depends(get_db)
):
    """Rafraîchir l'access token via le body JSON, le cookie ou le query param."""
    token = None
    if payload and payload.refresh_token:
        token = payload.refresh_token
    elif refresh_cookie:
        token = refresh_cookie
    elif refresh_token:
        token = refresh_token

    if not token:
        raise HTTPException(status_code=401, detail="Refresh token manquant")

    payload_data = decode_token(token)
    if not payload_data or payload_data.type != "refresh":
        raise HTTPException(status_code=401, detail="Refresh token invalide ou expiré")

    user = await get_user_by_id(db, payload_data.sub)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Utilisateur inactif")

    new_access = create_access_token(user.id, username=user.username, email=user.email)
    new_refresh = create_refresh_token(user.id)

    response.set_cookie(
        key="refresh_token",
        value=new_refresh,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/auth/refresh"
    )

    return Token(
        access_token=new_access,
        refresh_token=new_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user)
    )


@router.post("/logout")
async def logout(response: Response):
    """Déconnexion - supprime le cookie refresh."""
    response.delete_cookie(key="refresh_token", path="/api/auth/refresh")
    return {"message": "Déconnecté"}


@router.get("/availability")
async def check_availability(
    username: str | None = Query(None, min_length=1, max_length=50),
    email: EmailStr | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Vérifie en direct la disponibilité d'un pseudo ou d'un email à l'inscription."""
    response: dict[str, object] = {}
    if username is not None:
        if len(username) < 3 or not re.fullmatch(r"[a-zA-Z0-9_-]+", username):
            response["username_available"] = False
            response["username_valid"] = False
        else:
            existing = await get_user_by_username(db, username)
            response["username_available"] = existing is None
            response["username_valid"] = True
    if email is not None:
        existing = await get_user_by_email(db, str(email))
        response["email_available"] = existing is None
    return response


@router.get("/me", response_model=UserResponse)
async def get_current_user(
    current_user: User = Depends(get_current_user_dependency)
):
    """Récupère le profil de l'utilisateur connecté."""
    return current_user


@router.get("/verify-email/confirm")
async def confirm_email_from_link(token: str = Query(..., min_length=16), db: AsyncSession = Depends(get_db)):
    """Confirme l'email depuis le lien reçu, puis redirige vers l'application."""
    user = await verify_email_token(db, token)
    base = settings.FRONTEND_URL.rstrip("/")
    if user:
        return RedirectResponse(url=f"{base}/#/projects?email_verified=1", status_code=302)
    return RedirectResponse(url=f"{base}/#/verify-email?status=invalid", status_code=302)


@router.post("/verify-email")
async def verify_email(payload: EmailVerifyRequest, db: AsyncSession = Depends(get_db)):
    """Vérifie une adresse email à partir du token reçu par email."""
    user = await verify_email_token(db, payload.token)
    if not user:
        raise HTTPException(status_code=400, detail="Lien de vérification invalide ou expiré")
    return {"message": "Adresse email vérifiée.", "email_verified": True}


@router.post("/resend-verification")
async def resend_verification(
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db),
):
    """Renvoie l'email de vérification (sans révéler d'informations sensibles)."""
    if current_user.email_verified:
        return {"message": "Cette adresse email est déjà vérifiée.", "email_verified": True, "sent": False}

    raw_token = issue_verification_token(current_user)
    await db.commit()
    sent = await send_verification_email(current_user, raw_token)
    response = {
        "message": "Si l'adresse est valide, un email de vérification a été envoyé.",
        "email_verified": False,
        "sent": sent,
    }
    if settings.DEBUG and not sent:
        response["debug_verification_url"] = verification_url(raw_token)
    return response


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Envoie un lien de réinitialisation si un compte correspond à l'adresse.

    La réponse est volontairement générique afin de ne pas révéler l'existence
    d'un compte pour une adresse donnée (protection contre l'énumération).
    """
    response: dict[str, object] = {
        "message": "Si un compte est associé à cette adresse, un email de réinitialisation a été envoyé.",
    }
    user = await get_user_by_email_case_insensitive(db, str(payload.email))
    if not user or not user.is_active:
        return response

    raw_token = issue_password_reset_token(user)
    await db.commit()
    sent = await send_password_reset_email(user, raw_token)
    if settings.DEBUG and not sent:
        response["debug_reset_url"] = password_reset_url(raw_token)
    return response


@router.get("/reset-password/confirm")
async def confirm_password_reset_link(token: str = Query(..., min_length=16)):
    """Redirige le lien email vers la page de réinitialisation du frontend."""
    base = settings.FRONTEND_URL.rstrip("/")
    return RedirectResponse(url=f"{base}/#/reset-password?token={quote(token)}", status_code=302)


@router.post("/reset-password")
async def reset_password(payload: PasswordReset, db: AsyncSession = Depends(get_db)):
    """Consomme le token reçu par email et enregistre le nouveau mot de passe."""
    user = await reset_password_with_token(db, payload.token, payload.new_password)
    if not user:
        raise HTTPException(status_code=400, detail="Lien de réinitialisation invalide ou expiré")
    await send_password_reset_confirmation_email(user)
    return {"message": "Votre mot de passe a été réinitialisé. Vous pouvez maintenant vous connecter."}


@router.patch("/me", response_model=UserResponse)
async def update_current_user(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db),
):
    """Modifie le nom d'utilisateur et/ou l'adresse email du compte."""
    if payload.username and payload.username != current_user.username:
        existing = await get_user_by_username(db, payload.username)
        if existing and existing.id != current_user.id:
            raise HTTPException(status_code=400, detail="Nom d'utilisateur déjà pris")
        current_user.username = payload.username

    if payload.email and payload.email.lower() != (current_user.email or "").lower():
        if not payload.current_password or not verify_password(payload.current_password, current_user.hashed_password):
            raise HTTPException(status_code=400, detail="Mot de passe actuel requis pour changer d'email")
        existing = await get_user_by_email(db, str(payload.email))
        if existing and existing.id != current_user.id:
            raise HTTPException(status_code=400, detail="Email déjà utilisé")
        old_email = current_user.email
        current_user.email = str(payload.email)
        current_user.email_verified = False
        raw_token = issue_verification_token(current_user)
        await db.commit()
        await db.refresh(current_user)
        await send_verification_email(current_user, raw_token)
        await send_email_changed_email(old_email, current_user.username)
        return current_user

    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.post("/change-password")
async def change_password(
    payload: PasswordChange,
    current_user: User = Depends(get_current_user_dependency),
    db: AsyncSession = Depends(get_db),
):
    """Change le mot de passe après vérification du mot de passe actuel."""
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Mot de passe actuel incorrect")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="Le nouveau mot de passe doit être différent")
    current_user.hashed_password = get_password_hash(payload.new_password)
    current_user.password_reset_token_hash = None
    current_user.password_reset_expires = None
    await db.commit()
    await send_password_changed_email(current_user)
    return {"message": "Mot de passe modifié."}


@router.post("/guest")
async def create_guest_access(
    payload: dict | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Crée un espace de travail temporaire, sans compte ni email.

    Le jeton renvoyé est une clé API éphémère (préfixe ``sr_guest_``) utilisable
    partout où un Bearer token est accepté, y compris par le serveur MCP. Les
    documents créés restent accessibles jusqu'à expiration de la clé.
    """
    try:
        user, key, raw, expires_at = await create_guest_session(
            db,
            ttl_hours=(payload or {}).get("ttl_hours"),
            label=(payload or {}).get("label"),
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))

    return {
        "access_token": raw,
        "token": raw,
        "token_type": "bearer",
        "api_key": raw,
        "guest": True,
        "user": {
            "id": str(user.id),
            "username": user.username,
            "email": user.email,
        },
        "scopes": key.scope_list,
        "expires_at": expires_at.isoformat(),
        "mcp_endpoint": f"{settings.API_PREFIX}/mcp",
        "warning": "Session temporaire : exportez ou copiez vos documents avant expiration.",
    }
