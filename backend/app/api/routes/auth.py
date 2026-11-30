from fastapi import APIRouter, HTTPException, status

from app.api.dependencies import CurrentUser, DatabaseSession
from app.core.config import get_settings
from app.core.security import InvalidTokenError, create_token_pair, decode_token
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    Credentials,
    GoogleSignInRequest,
    PasswordChange,
    RefreshRequest,
    SignupRequest,
    TokenPair,
    UserRead,
    UserUpdate,
)
from app.services.auth import (
    EmailAlreadyRegisteredError,
    authenticate_user,
    change_password,
    get_or_create_google_user,
    get_user_by_id,
    is_google_only_account,
    record_login,
    register_user,
    update_profile,
)
from app.services.google_auth import (
    GoogleAuthError,
    GoogleAuthNotConfiguredError,
    verify_google_credential,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def user_read(user: User) -> UserRead:
    payload = UserRead.model_validate(user)
    payload.is_admin = get_settings().is_admin_email(user.email)
    return payload


def auth_response(user: User, *, remember_me: bool) -> AuthResponse:
    access_token, refresh_token = create_token_pair(user.id, remember_me=remember_me)
    return AuthResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user_read(user),
    )


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup(payload: SignupRequest, session: DatabaseSession) -> AuthResponse:
    try:
        user = await register_user(session, payload.email, payload.password, payload.full_name)
    except EmailAlreadyRegisteredError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Sign in instead.",
        ) from exc
    return auth_response(user, remember_me=payload.remember_me)


@router.post("/login", response_model=AuthResponse)
async def login(payload: Credentials, session: DatabaseSession) -> AuthResponse:
    user = await authenticate_user(session, payload.email, payload.password)
    if user is None:
        detail = (
            "This account uses Google sign-in. Continue with Google instead."
            if await is_google_only_account(session, payload.email)
            else "Incorrect email or password"
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = await record_login(session, user)
    return auth_response(user, remember_me=payload.remember_me)


@router.post("/google", response_model=AuthResponse)
async def google_sign_in(payload: GoogleSignInRequest, session: DatabaseSession) -> AuthResponse:
    try:
        identity = await verify_google_credential(payload.credential)
    except GoogleAuthNotConfiguredError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    except GoogleAuthError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    user = await get_or_create_google_user(session, identity)
    return auth_response(user, remember_me=payload.remember_me)


@router.post("/refresh", response_model=TokenPair)
async def refresh_tokens(payload: RefreshRequest, session: DatabaseSession) -> TokenPair:
    try:
        user_id = decode_token(payload.refresh_token, "refresh")
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        ) from exc
    user = await get_user_by_id(session, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    access_token, refresh_token = create_token_pair(user.id, remember_me=payload.remember_me)
    return TokenPair(access_token=access_token, refresh_token=refresh_token)


@router.get("/me", response_model=UserRead)
async def read_me(current_user: CurrentUser) -> UserRead:
    return user_read(current_user)


@router.patch("/me", response_model=UserRead)
async def update_me(
    payload: UserUpdate, session: DatabaseSession, current_user: CurrentUser
) -> UserRead:
    user = await update_profile(session, current_user, payload.full_name)
    return user_read(user)


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
async def update_password(
    payload: PasswordChange, session: DatabaseSession, current_user: CurrentUser
) -> None:
    if not await change_password(
        session, current_user, payload.current_password, payload.new_password
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
