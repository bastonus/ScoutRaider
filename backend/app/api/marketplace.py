# app/api/marketplace.py - Marketplace static resource assets (theme previews)
import re
import unicodedata

import structlog
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status

from app.api.auth import get_current_user_dependency
from app.config import settings
from app.models.user import User
from app.services.image_processor import optimize_image, validate_image
from app.services.s3_client import garage_client

logger = structlog.get_logger()

router = APIRouter(prefix="/marketplace", tags=["marketplace"])

# Theme ids are stable slugs because they become S3 object keys.
THEME_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
THEME_PREVIEW_EXTENSIONS = (
    ("webp", "image/webp"),
    ("jpg", "image/jpeg"),
    ("jpeg", "image/jpeg"),
    ("png", "image/png"),
)
MAX_THEME_PREVIEW_SIZE = 15 * 1024 * 1024  # 15 MB


def _ascii_metadata(value: str) -> str:
    """S3 metadata must stay ASCII and free of repeated whitespace."""
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", normalized).strip()


def _validate_theme_id(theme_id: str) -> str:
    normalized = theme_id.strip().lower()
    if not THEME_ID_PATTERN.fullmatch(normalized):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Identifiant de thème invalide.",
        )
    return normalized


@router.get("/theme-previews/{theme_id}")
async def get_theme_preview(theme_id: str):
    """Stream a theme preview from Garage S3.

    Garage does not expose anonymous bucket access, so the API proxies the
    object with long-lived public cache headers. The image itself is only
    stored on S3, never bundled with the application.
    """
    normalized = _validate_theme_id(theme_id)

    for extension, mime_type in THEME_PREVIEW_EXTENSIONS:
        try:
            data = await garage_client.download_asset(
                f"{normalized}.{extension}",
                asset_type="theme",
            )
            return Response(
                content=data,
                media_type=mime_type,
                headers={
                    "Cache-Control": "public, max-age=604800, immutable",
                    "X-Content-Type-Options": "nosniff",
                },
            )
        except FileNotFoundError:
            continue
        except Exception as exc:  # pragma: no cover - depends on remote S3
            logger.error(
                "theme_preview_download_failed",
                theme_id=normalized,
                extension=extension,
                error=str(exc),
            )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Stockage S3 indisponible.",
            )

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Aperçu de thème introuvable.",
    )


@router.get("/theme-previews")
async def list_theme_previews():
    """List theme preview objects stored in the S3 `themes/` prefix."""
    try:
        objects = await garage_client.list_assets(prefix="themes/")
    except Exception as exc:  # pragma: no cover - depends on remote S3
        logger.error("theme_previews_list_failed", error=str(exc))
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Stockage S3 indisponible.",
        )

    items = []
    for obj in objects:
        key = obj.get("Key", "")
        if not key.startswith("themes/"):
            continue
        filename = key.split("/", 1)[1]
        theme_id, _, extension = filename.rpartition(".")
        if not theme_id:
            theme_id = filename
            extension = ""
        items.append(
            {
                "theme_id": theme_id,
                "extension": extension,
                "key": key,
                "size": obj.get("Size"),
                "last_modified": obj.get("LastModified").isoformat()
                if obj.get("LastModified")
                else None,
                "url": f"{settings.API_PREFIX.rstrip('/')}/marketplace/theme-previews/{theme_id}",
            }
        )

    return {"items": items}


@router.post(
    "/theme-previews/{theme_id}",
    status_code=status.HTTP_201_CREATED,
)
async def upload_theme_preview(
    theme_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user_dependency),
):
    """Upload or replace a theme preview image in Garage S3.

    Authenticated maintenance endpoint used by the seeding script and for
    S3 connectivity checks. Images are optimized to WebP before upload.
    """
    normalized = _validate_theme_id(theme_id)
    content = await file.read()

    if not content:
        raise HTTPException(status_code=400, detail="Fichier vide.")
    if len(content) > MAX_THEME_PREVIEW_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image trop volumineuse (max 15 MB).",
        )
    if not validate_image(content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format d'image non supporté.",
        )

    try:
        optimized, mime_type, width, height = optimize_image(
            content,
            file.content_type or "application/octet-stream",
            max_dimension=1920,
            quality=85,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Erreur de traitement de l'image : {exc}",
        )

    try:
        s3_url = await garage_client.upload_asset(
            asset_id=f"{normalized}.webp",
            data=optimized,
            mime_type=mime_type,
            asset_type="theme",
            metadata={
                "theme_id": normalized,
                "uploaded_by": str(current_user.id),
                "original_filename": _ascii_metadata(file.filename or ""),
            },
        )
    except Exception as exc:  # pragma: no cover - depends on remote S3
        logger.error(
            "theme_preview_upload_failed",
            theme_id=normalized,
            error=str(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Échec de l'upload vers S3.",
        )

    return {
        "theme_id": normalized,
        "url": f"{settings.API_PREFIX.rstrip('/')}/marketplace/theme-previews/{normalized}",
        "s3_url": s3_url,
        "mime_type": mime_type,
        "width": width,
        "height": height,
        "size": len(optimized),
    }


@router.delete("/theme-previews/{theme_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_theme_preview(
    theme_id: str,
    current_user: User = Depends(get_current_user_dependency),
):
    """Delete every stored variant of a theme preview."""
    normalized = _validate_theme_id(theme_id)
    deleted = 0

    for extension, _ in THEME_PREVIEW_EXTENSIONS:
        asset_id = f"{normalized}.{extension}"
        try:
            if not await garage_client.asset_exists(asset_id, asset_type="theme"):
                continue
            if await garage_client.delete_asset(asset_id, asset_type="theme"):
                deleted += 1
        except Exception as exc:  # pragma: no cover - depends on remote S3
            logger.error(
                "theme_preview_delete_failed",
                theme_id=normalized,
                extension=extension,
                error=str(exc),
            )

    if deleted == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aperçu de thème introuvable.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
