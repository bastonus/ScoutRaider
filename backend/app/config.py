# app/config.py - Configuration via Pydantic Settings
from pydantic_settings import BaseSettings
from pydantic import Field, ConfigDict
from typing import Optional
import os


class Settings(BaseSettings):
    model_config = ConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True
    )
    # App
    APP_NAME: str = "ScoutRaider API"
    APP_VERSION: str = "0.12.10"
    DEBUG: bool = False
    API_PREFIX: str = "/api"

    # Database
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://scoutraider:scoutraider@localhost:5432/scoutraider",
        description="PostgreSQL async connection string"
    )

    # JWT Auth
    SECRET_KEY: str = Field(default="your-secret-key-change-in-production", min_length=32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Garage S3 (Auto-hébergé sur Coolify)
    GARAGE_ENDPOINT: str = Field(default="http://garage:3900", description="Internal Garage endpoint")
    GARAGE_PUBLIC_URL: str = Field(default="https://s3.silverhorse.fr", description="Public URL via Cloudflare tunnel")
    GARAGE_ACCESS_KEY: str = Field(default="", description="Garage access key")
    GARAGE_SECRET_KEY: str = Field(default="", description="Garage secret key")
    GARAGE_BUCKET: str = Field(default="scoutraider-assets", description="Bucket name")
    GARAGE_REGION: str = Field(default="garage", description="S3 region")

    # CORS
    CORS_ORIGINS: list[str] = Field(
        default=[
            "http://localhost:5173",
            "tauri://localhost",
            "https://scoutraider.app",
            "https://scoutraider.silverhorse.fr",
            "http://scoutraider.silverhorse.fr"
        ],
        description="Allowed CORS origins"
    )

    # WeasyPrint
    WEASYPRINT_BIN: Optional[str] = Field(default=None, description="Path to weasyprint binary if not in PATH")

    # Rate limiting
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW: int = 60  # seconds

    # MCP, artefacts temporaires & sessions invité
    MCP_VERSION: str = Field(default="2024-11-05", description="MCP protocol version advertised by the server")
    MCP_ALLOW_GUEST: bool = Field(default=True, description="Allow temporary guest workspaces without an account")
    MCP_GUEST_TTL_HOURS: int = Field(default=24, ge=1, le=168, description="Lifetime of a temporary guest API key")
    MCP_MAX_OUTPUT_CHARS: int = Field(default=120_000, description="Maximum text returned by one MCP tool")
    TEMP_DIR: str = Field(default="", description="Root directory for temporary artifacts (empty = OS temp dir)")
    ARTIFACT_MAX_SIZE_MB: int = Field(default=50, ge=1, le=512)
    ARTIFACT_TTL_HOURS: int = Field(default=24, ge=1, le=720)
    ARTIFACT_MAX_FILES: int = Field(default=200, ge=1, le=5000)
    CODE_SEARCH_MAX_RESULTS: int = Field(default=50, ge=1, le=500)

    # Email / SMTP (Brevo ou autre relais)
    SMTP_HOST: str = Field(default="", description="SMTP relay host")
    SMTP_PORT: int = Field(default=587, description="SMTP relay port")
    SMTP_USER: str = Field(default="", description="SMTP username")
    SMTP_PASSWORD: str = Field(default="", description="SMTP password")
    SMTP_FROM: str = Field(default="noreply@silverhorse.fr", description="Sender address")
    SMTP_FROM_NAME: str = Field(default="ScoutRaider", description="Sender display name")
    SMTP_USE_TLS: bool = Field(default=True, description="Use STARTTLS on the SMTP connection")
    FRONTEND_URL: str = Field(default="http://localhost:5173", description="Frontend base URL for links")
    EMAIL_VERIFICATION_EXPIRE_HOURS: int = 24
    PASSWORD_RESET_EXPIRE_MINUTES: int = 60


settings = Settings()


# Database URL sync version for Alembic
def get_sync_database_url() -> str:
    """Convert asyncpg URL to psycopg2 for Alembic migrations."""
    return settings.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")