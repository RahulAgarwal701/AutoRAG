"""Verify Google Identity Services ID tokens for "Sign in with Google"."""

from dataclasses import dataclass

import httpx

from app.core.config import get_settings

GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class GoogleAuthError(ValueError):
    pass


class GoogleAuthNotConfiguredError(GoogleAuthError):
    pass


@dataclass(frozen=True)
class GoogleIdentity:
    subject: str
    email: str
    name: str | None
    picture: str | None


async def verify_google_credential(
    credential: str,
    *,
    http_client: httpx.AsyncClient | None = None,
) -> GoogleIdentity:
    """Validate a Google ID token with Google's tokeninfo endpoint.

    Google checks the signature and expiry; this function checks that the token was
    issued for this application's client ID and that the email address is verified.
    """
    client_id = get_settings().google_client_id
    if not client_id:
        raise GoogleAuthNotConfiguredError("Google sign-in is not configured")

    owns_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=10)
    try:
        response = await client.get(GOOGLE_TOKENINFO_URL, params={"id_token": credential})
    except httpx.HTTPError as exc:
        raise GoogleAuthError("Could not reach Google to verify the sign-in") from exc
    finally:
        if owns_client:
            await client.aclose()

    if response.status_code != 200:
        raise GoogleAuthError("Google sign-in token is invalid or expired")
    claims = response.json()
    if claims.get("aud") != client_id:
        raise GoogleAuthError("Google sign-in token was issued for a different application")
    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise GoogleAuthError("Google sign-in token has an unexpected issuer")
    if str(claims.get("email_verified")).lower() != "true":
        raise GoogleAuthError("Google account email address is not verified")
    subject = claims.get("sub")
    email = claims.get("email")
    if not isinstance(subject, str) or not isinstance(email, str):
        raise GoogleAuthError("Google sign-in token is missing account details")
    name = claims.get("name")
    picture = claims.get("picture")
    return GoogleIdentity(
        subject=subject,
        email=email.strip().lower(),
        name=name if isinstance(name, str) else None,
        picture=picture if isinstance(picture, str) else None,
    )
