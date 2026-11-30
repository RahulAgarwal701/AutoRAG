import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    remember_me: bool = True


class SignupRequest(Credentials):
    full_name: str | None = Field(default=None, max_length=200)


class GoogleSignInRequest(BaseModel):
    credential: str = Field(min_length=20, max_length=8192)
    remember_me: bool = True


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    created_at: datetime
    full_name: str | None = None
    avatar_url: str | None = None
    last_login_at: datetime | None = None
    auth_provider: str = "password"
    is_admin: bool = False


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=200)


class PasswordChange(BaseModel):
    current_password: str | None = Field(default=None, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class AuthResponse(TokenPair):
    user: UserRead


class RefreshRequest(BaseModel):
    refresh_token: str
    remember_me: bool = False
