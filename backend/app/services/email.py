# app/services/email.py - Envoi d'emails transactionnels (SMTP / Brevo)
import asyncio
import html as html_lib
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr
from typing import Optional
from urllib.parse import quote
import structlog

from app.config import settings

logger = structlog.get_logger()


def smtp_configured() -> bool:
    return bool(settings.SMTP_HOST and settings.SMTP_FROM)


def _smtp_send_sync(to: str, subject: str, text: str, html: Optional[str] = None) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((settings.SMTP_FROM_NAME, settings.SMTP_FROM))
    msg["To"] = to
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")

    if settings.SMTP_USE_TLS and int(settings.SMTP_PORT) == 465:
        context = ssl.create_default_context()
        with smtplib.SMTP_SSL(settings.SMTP_HOST, int(settings.SMTP_PORT), context=context, timeout=20) as smtp:
            if settings.SMTP_USER:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
    else:
        with smtplib.SMTP(settings.SMTP_HOST, int(settings.SMTP_PORT), timeout=20) as smtp:
            if settings.SMTP_USE_TLS:
                smtp.starttls(context=ssl.create_default_context())
            if settings.SMTP_USER:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)


async def send_email(to: str, subject: str, text: str, html: Optional[str] = None) -> bool:
    """Envoie un email sans bloquer la boucle asyncio. Retourne False si non configuré/échec."""
    if not smtp_configured():
        logger.warning("email.smtp_not_configured", to=to, subject=subject)
        return False
    try:
        await asyncio.to_thread(_smtp_send_sync, to, subject, text, html)
        logger.info("email.sent", to=to, subject=subject)
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("email.send_failed", to=to, subject=subject, error=str(exc))
        return False


def verification_url(token: str) -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    # Lien « chemin + query » plutôt qu'un fragment : mieux préservé par les
    # relais email et les systèmes de suivi de clics (Brevo, Gmail, etc.).
    return f"{base}/api/auth/verify-email/confirm?token={quote(token)}"


def _layout(title: str, body_html: str) -> str:
    return f"""<!doctype html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f5f6f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#1f2937">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">ScoutRaider — {html_lib.escape(title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f6f5;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px">
        <tr><td style="padding:32px 34px 28px">
          <div style="font-size:15px;font-weight:700;letter-spacing:-0.02em;color:#111827;margin-bottom:28px">
            Scout<span style="color:#15803d">Raider</span>
          </div>
          <h1 style="margin:0 0 16px;font-size:20px;line-height:1.35;font-weight:600;color:#111827;letter-spacing:-0.02em">
            {html_lib.escape(title)}
          </h1>
          <div style="font-size:14px;line-height:1.65;color:#4b5563">{body_html}</div>
          <div style="margin-top:32px;padding-top:18px;border-top:1px solid #f0f1f0;font-size:11px;line-height:1.5;color:#9ca3af">
            Email automatique envoyé par ScoutRaider — merci de ne pas répondre.
          </div>
        </td></tr>
      </table>
      <div style="max-width:520px;margin-top:14px;font-size:10.5px;color:#9ca3af;text-align:center">
        Sécurité des comptes · ScoutRaider
      </div>
    </td></tr>
  </table>
</body>
</html>"""


async def send_verification_email(user, token: str) -> bool:
    url = verification_url(token)
    title = "Vérifiez votre adresse email"
    text = (
        f"Bonjour {user.username},\n\n"
        "Confirmez votre adresse email pour sécuriser votre compte ScoutRaider :\n"
        f"{url}\n\n"
        f"Ce lien expire dans {settings.EMAIL_VERIFICATION_EXPIRE_HOURS} heures.\n"
        "Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email."
    )
    body = (
        f"<p style=\"margin:0 0 12px\">Bonjour {html_lib.escape(user.username)},</p>"
        "<p style=\"margin:0 0 22px\">Confirmez votre adresse email pour activer la vérification de votre compte ScoutRaider.</p>"
        f'<p style="margin:0 0 22px"><a href="{html_lib.escape(url)}" style="display:inline-block;background:#15803d;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600">Vérifier mon email</a></p>'
        f"<p style=\"margin:0;font-size:12px;color:#9ca3af\">Ce lien expire dans {settings.EMAIL_VERIFICATION_EXPIRE_HOURS} heures. Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email.</p>"
    )
    return await send_email(user.email, "ScoutRaider — Vérifiez votre email", text, _layout(title, body))


async def send_password_changed_email(user) -> bool:
    title = "Votre mot de passe a été modifié"
    body = (
        f"<p>Bonjour <strong>{html_lib.escape(user.username)}</strong>,</p>"
        "<p>Le mot de passe de votre compte ScoutRaider vient d'être modifié.</p>"
        "<p>Si vous n'êtes pas à l'origine de ce changement, contactez immédiatement l'administrateur et réinitialisez votre mot de passe.</p>"
    )
    text = (
        f"Bonjour {user.username},\n\nLe mot de passe de votre compte ScoutRaider vient d'être modifié.\n"
        "Si vous n'êtes pas à l'origine de ce changement, contactez immédiatement l'administrateur."
    )
    return await send_email(user.email, "ScoutRaider — Mot de passe modifié", text, _layout(title, body))


async def send_email_changed_email(old_email: str, username: str) -> bool:
    title = "L'adresse email de votre compte a changé"
    body = (
        f"<p>Bonjour <strong>{html_lib.escape(username)}</strong>,</p>"
        "<p>L'adresse email associée à votre compte ScoutRaider vient d'être modifiée.</p>"
        "<p>Si vous n'êtes pas à l'origine de ce changement, contactez immédiatement l'administrateur.</p>"
    )
    text = (
        f"Bonjour {username},\n\nL'adresse email de votre compte ScoutRaider vient d'être modifiée.\n"
        "Si vous n'êtes pas à l'origine de ce changement, contactez immédiatement l'administrateur."
    )
    return await send_email(old_email, "ScoutRaider — Adresse email modifiée", text, _layout(title, body))
