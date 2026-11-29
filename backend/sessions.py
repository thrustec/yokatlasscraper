"""Revocable site sessions in a private, persistent server directory."""
import os
import secrets
import time
from hashlib import sha256
from pathlib import Path

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from backend import db


SESSION_SECONDS = 8 * 60 * 60


class StoredSession(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)
    user_id: int = Field(ge=1)
    expires_at: float


def directory() -> Path:
    return Path(db.CONFIG.get("AUTH_SESSION_DIR") or "/var/lib/yokatlas-api/sessions")


def session_path(token: str) -> Path:
    return directory() / (sha256(token.encode()).hexdigest() + ".json")


def delete(token: str | None) -> None:
    if not token or len(token) > 128:
        return
    try:
        session_path(token).unlink(missing_ok=True)
    except OSError:
        raise HTTPException(status_code=503, detail="Oturum deposuna erişilemiyor.") from None


def create(user_id: int, previous: str | None) -> str:
    token = secrets.token_urlsafe(32)
    now = time.time()
    record = StoredSession(user_id=user_id, expires_at=now + SESSION_SECONDS)
    try:
        root = directory()
        root.mkdir(parents=True, exist_ok=True, mode=0o700)
        for path in root.glob("*.json"):
            try:
                if path.stat().st_mtime <= now - SESSION_SECONDS:
                    path.unlink(missing_ok=True)
            except FileNotFoundError:
                continue
        # A fresh token is returned only after its complete record has been written.
        descriptor = os.open(session_path(token), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w") as file:
            file.write(record.model_dump_json())
    except OSError:
        raise HTTPException(status_code=503, detail="Oturum oluşturulamadı.") from None
    delete(previous)
    return token


def user_id(token: str | None) -> int:
    if not token or len(token) > 128:
        raise HTTPException(status_code=401, detail="Giriş yapmanız gerekiyor.")
    try:
        record = StoredSession.model_validate_json(session_path(token).read_bytes())
    except (FileNotFoundError, ValidationError):
        raise HTTPException(status_code=401, detail="Oturum geçersiz. Tekrar giriş yapın.") from None
    except OSError:
        raise HTTPException(status_code=503, detail="Oturum deposuna erişilemiyor.") from None
    if record.expires_at <= time.time():
        delete(token)
        raise HTTPException(status_code=401, detail="Oturum sona erdi. Tekrar giriş yapın.")
    return record.user_id
