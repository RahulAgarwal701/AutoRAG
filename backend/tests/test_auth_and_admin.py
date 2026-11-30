from collections.abc import AsyncIterator

import httpx
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.api.routes import auth as auth_routes
from app.core.config import get_settings
from app.db.base import Base
from app.db.session import get_db_session
from app.main import app
from app.services.google_auth import GoogleAuthError, GoogleIdentity, verify_google_credential

PASSWORD = "correct-horse-battery-staple"


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async def override_db_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db_session] = override_db_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as test_client:
        yield test_client
    app.dependency_overrides.clear()
    await engine.dispose()


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_wrong_password_returns_clear_message(client: AsyncClient) -> None:
    signup = await client.post(
        "/api/v1/auth/signup",
        json={"email": "ana@example.com", "password": PASSWORD, "full_name": "Ana"},
    )
    assert signup.status_code == 201
    assert signup.json()["user"]["full_name"] == "Ana"

    response = await client.post(
        "/api/v1/auth/login", json={"email": "ana@example.com", "password": "wrong-password"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect email or password"


@pytest.mark.asyncio
async def test_login_records_last_login_and_me_returns_profile(client: AsyncClient) -> None:
    await client.post(
        "/api/v1/auth/signup", json={"email": "ben@example.com", "password": PASSWORD}
    )
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "BEN@example.com", "password": PASSWORD, "remember_me": True},
    )
    assert login.status_code == 200
    me = await client.get("/api/v1/auth/me", headers=bearer(login.json()["access_token"]))
    assert me.status_code == 200
    assert me.json()["email"] == "ben@example.com"
    assert me.json()["last_login_at"] is not None
    assert me.json()["is_admin"] is False


@pytest.mark.asyncio
async def test_admin_overview_requires_admin_email(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "admin_emails", ["boss@example.com"])
    regular = await client.post(
        "/api/v1/auth/signup", json={"email": "user@example.com", "password": PASSWORD}
    )
    admin = await client.post(
        "/api/v1/auth/signup", json={"email": "boss@example.com", "password": PASSWORD}
    )

    forbidden = await client.get(
        "/api/v1/admin/overview", headers=bearer(regular.json()["access_token"])
    )
    assert forbidden.status_code == 403

    assert admin.json()["user"]["is_admin"] is True
    overview = await client.get(
        "/api/v1/admin/overview", headers=bearer(admin.json()["access_token"])
    )
    assert overview.status_code == 200
    payload = overview.json()
    assert payload["totals"]["users"] == 2
    assert len(payload["daily"]) == 30
    assert sum(point["signups"] for point in payload["daily"]) == 2
    assert {row["email"] for row in payload["users"]} == {"user@example.com", "boss@example.com"}


@pytest.mark.asyncio
async def test_google_sign_in_creates_then_reuses_account(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_verify(credential: str) -> GoogleIdentity:
        assert credential == "x" * 40
        return GoogleIdentity(
            subject="google-123", email="gia@example.com", name="Gia", picture=None
        )

    monkeypatch.setattr(auth_routes, "verify_google_credential", fake_verify)
    first = await client.post("/api/v1/auth/google", json={"credential": "x" * 40})
    second = await client.post("/api/v1/auth/google", json={"credential": "x" * 40})

    assert first.status_code == 200
    assert second.json()["user"]["id"] == first.json()["user"]["id"]
    assert first.json()["user"]["auth_provider"] == "google"

    password_login = await client.post(
        "/api/v1/auth/login", json={"email": "gia@example.com", "password": PASSWORD}
    )
    assert password_login.status_code == 401
    assert "Google" in password_login.json()["detail"]


@pytest.mark.asyncio
async def test_google_credential_must_match_client_id(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "google_client_id", "ours.apps.googleusercontent.com")

    def handler(request: httpx.Request) -> httpx.Response:
        del request
        return httpx.Response(
            200,
            json={
                "aud": "someone-else.apps.googleusercontent.com",
                "iss": "https://accounts.google.com",
                "email_verified": "true",
                "sub": "1",
                "email": "x@example.com",
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http_client:
        with pytest.raises(GoogleAuthError):
            await verify_google_credential("token", http_client=http_client)
