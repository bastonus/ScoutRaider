# app/schemas/auth.py - Auth schemas
from pydantic import BaseModel, EmailStr, Field, model_validator, ConfigDict
from datetime import datetime
from typing import Optional
import uuid


class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=128)


class UserLogin(BaseModel):
    username: str | None = None
    email: str | None = None
    password: str

    @model_validator(mode="after")
    def check_username_or_email(self) -> "UserLogin":
        if not self.username and not self.email:
            raise ValueError("Either username or email must be provided")
        return self


class RefreshRequest(BaseModel):
    """Corps de la requête de rafraîchissement de token."""
    refresh_token: str | None = None


class UserResponse(UserBase):
    id: uuid.UUID
    is_active: bool
    is_superuser: bool
    email_verified: bool = False
    created_at: datetime
    last_login: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class EmailVerifyRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)


class UserUpdate(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    email: EmailStr | None = None
    current_password: str | None = Field(default=None, max_length=128)

    @model_validator(mode="after")
    def check_something_to_update(self) -> "UserUpdate":
        if self.username is None and self.email is None:
            raise ValueError("Aucune modification fournie")
        return self


class PasswordChange(BaseModel):
    current_password: str = Field(..., max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user: Optional[UserResponse] = None


class TokenPayload(BaseModel):
    sub: uuid.UUID  # user id
    exp: int
    iat: int
    type: str  # "access" | "refresh"