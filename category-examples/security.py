"""Bearer authentication and authenticated encryption for synthetic leave reasons."""

import secrets
from typing import Annotated

from cryptography.fernet import Fernet
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer = HTTPBearer(auto_error=False)


def require_reviewer(expected_token: str | None):
    def authenticate(
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    ):
        if not expected_token:
            raise HTTPException(503, "Reviewer access is disabled")
        if not credentials or not secrets.compare_digest(
            credentials.credentials.encode(), expected_token.encode()
        ):
            raise HTTPException(401, "Invalid token", headers={"WWW-Authenticate": "Bearer"})

    return authenticate


def reason_cipher() -> Fernet:
    # The key and the in-memory database share the same lifetime.
    return Fernet(Fernet.generate_key())
