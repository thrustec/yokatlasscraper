"""Credential verification and authorized account creation against auth.users."""
import logging
import secrets
from hashlib import pbkdf2_hmac
from contextlib import contextmanager
from datetime import datetime
from threading import BoundedSemaphore, Lock
from time import monotonic
from typing import Annotated

import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from fastapi.routing import APIRoute
from fastapi.security import APIKeyCookie, APIKeyHeader
from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend import db, sessions


LOG = logging.getLogger(__name__)
PASSWORD_HASHER = PasswordHasher()
HASH_SLOTS = BoundedSemaphore(4)
admin_key = APIKeyHeader(name="X-API-Key", scheme_name="AuthAdminKey", auto_error=False)
SESSION_COOKIE = "unirota_session"
SESSION_SECONDS = sessions.SESSION_SECONDS
session_cookie = APIKeyCookie(name=SESSION_COOKIE, scheme_name="SiteSession", auto_error=False)
LOGIN_ATTEMPTS: dict[str, tuple[float, int]] = {}
LOGIN_LOCK = Lock()


def hash_password(password: str) -> str:
    return PASSWORD_HASHER.hash(password)


def verify_password(password: str, stored: str) -> bool:
    if stored.startswith("$argon2id$"):
        try:
            return PASSWORD_HASHER.verify(stored, password)
        except (InvalidHashError, VerificationError, UnicodeError):
            return False
    try:
        scheme, rounds, salt_hex, digest_hex = stored.split("$")
        rounds = int(rounds)
        salt, expected = bytes.fromhex(salt_hex), bytes.fromhex(digest_hex)
        if scheme != "pbkdf2_sha256" or not 1 <= rounds <= 2_000_000 or len(salt) != 16 or len(expected) != 32:
            return False
        actual = pbkdf2_hmac("sha256", password.encode(), salt, rounds)
        return secrets.compare_digest(actual, expected)
    except (ValueError, OverflowError):
        return False


DUMMY_HASH = hash_password(secrets.token_urlsafe(32))


class CredentialsRoute(APIRoute):
    def get_route_handler(self):
        original = super().get_route_handler()

        async def handle(request: Request) -> Response:
            try:
                response = await original(request)
            except RequestValidationError:
                response = JSONResponse(status_code=422, content={"detail": "Geçerli kullanıcı adı ve parola gerekli."})
            response.headers["Cache-Control"] = "no-store"
            return response

        return handle


router = APIRouter(
    tags=["Kullanıcı erişimi"], route_class=CredentialsRoute,
    responses={422: {"description": "Geçersiz kullanıcı adı veya parola alanı"},
               503: {"description": "Kimlik servisi geçici olarak kullanılamıyor"}},
)


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    username: Annotated[str, Field(min_length=1)]
    password: Annotated[str, Field(min_length=1, repr=False, json_schema_extra={"format": "password", "writeOnly": True})]

    @field_validator("username")
    @classmethod
    def valid_username(cls, username: str) -> str:
        if not username.strip() or "\x00" in username:
            raise ValueError("Geçerli bir kullanıcı adı gerekli.")
        return username


class UserIdentity(BaseModel):
    id: int
    username: str


class CreatedUser(UserIdentity):
    is_active: bool
    created_at: datetime


def require_auth_admin_key(key: Annotated[str | None, Depends(admin_key)]) -> None:
    expected = db.CONFIG.get("AUTH_ADMIN_API_KEY")
    if not expected or expected.startswith("REPLACE_"):
        raise HTTPException(status_code=503, detail="AUTH_ADMIN_API_KEY yapılandırılmamış.")
    if not key or not secrets.compare_digest(key.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Geçerli yönetim anahtarı gerekli.")


@contextmanager
def auth_connection(role: str, *, read_only: bool):
    try:
        with db.connect(role, read_only=read_only) as conn:
            yield conn
    except psycopg.Error as error:
        LOG.warning("Auth database operation failed: %s (%s)", type(error).__name__, error.sqlstate)
        raise HTTPException(status_code=503, detail="Hesap veritabanı işlemi tamamlanamadı.") from None


@contextmanager
def hash_slot():
    # Bound concurrent password checks to protect CPU capacity.
    if not HASH_SLOTS.acquire(blocking=False):
        raise HTTPException(status_code=503, detail="Kimlik servisi meşgul.", headers={"Retry-After": "1"})
    try:
        yield
    finally:
        HASH_SLOTS.release()


def require_user(token: Annotated[str | None, Depends(session_cookie)]) -> UserIdentity:
    user_id = sessions.user_id(token)
    with auth_connection("atlas_auth_login", read_only=True) as conn:
        user = conn.execute(
            "SELECT id, username FROM auth.users WHERE id=%s AND is_active=true",
            (user_id,),
        ).fetchone()
    if user is None:
        raise HTTPException(status_code=401, detail="Oturum sona erdi. Tekrar giriş yapın.")
    return UserIdentity(**user)


def cookie_secure() -> bool:
    return db.CONFIG.get("AUTH_COOKIE_SECURE", "1") != "0"


def allowed_origins() -> list[str]:
    return [value.strip().rstrip("/") for value in db.CONFIG.get("SITE_ALLOWED_ORIGINS", "").split(",") if value.strip()]


def check_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin and origin not in [str(request.base_url).rstrip("/"), *allowed_origins()]:
        raise HTTPException(status_code=403, detail="Bu kaynaktan oturum isteğine izin verilmiyor.")


def limit_login(request: Request) -> None:
    # shortcut: limits are per worker, use a shared limiter when deploying multiple workers.
    host = request.client.host if request.client else "unknown"
    now = monotonic()
    with LOGIN_LOCK:
        for key in [key for key, (end, _) in LOGIN_ATTEMPTS.items() if end <= now]:
            del LOGIN_ATTEMPTS[key]
        end, count = LOGIN_ATTEMPTS.get(host, (now + 60, 0))
        if count >= 10 or (host not in LOGIN_ATTEMPTS and len(LOGIN_ATTEMPTS) >= 10000):
            raise HTTPException(status_code=429, detail="Çok fazla giriş denemesi. Bir dakika bekleyin.",
                                headers={"Retry-After": str(max(1, int(end - now) + 1))})
        LOGIN_ATTEMPTS[host] = (end, count + 1)


@router.post("/api/auth/login", summary="Kullanıcı adı ve parolayı doğrula",
             dependencies=[Depends(check_origin), Depends(limit_login)],
             responses={401: {"description": "Geçersiz giriş bilgileri"}})
def login(body: Credentials, request: Request, response: Response) -> UserIdentity:
    with auth_connection("atlas_auth_login", read_only=True) as conn:
        user = conn.execute(
            """SELECT id, username, password_hash FROM auth.users
               WHERE lower(username) = lower(btrim(%s)) AND is_active = true""",
            (body.username,),
        ).fetchone()

    digest = user["password_hash"] if user else DUMMY_HASH
    with hash_slot():
        verified = verify_password(body.password, digest)
    if not user or not verified:
        raise HTTPException(status_code=401, detail="Kullanıcı adı veya parola hatalı.")
    token = sessions.create(user["id"], request.cookies.get(SESSION_COOKIE))
    response.set_cookie(SESSION_COOKIE, token, max_age=SESSION_SECONDS, path="/",
                        httponly=True, secure=cookie_secure(), samesite="lax")
    return UserIdentity(id=user["id"], username=user["username"])


@router.get("/api/auth/me", summary="Geçerli site oturumunu getir")
def me(user: Annotated[UserIdentity, Depends(require_user)]) -> UserIdentity:
    return user


@router.post("/api/auth/logout", status_code=204, dependencies=[Depends(check_origin)],
             summary="Site oturumunu sonlandır")
def logout(request: Request) -> Response:
    sessions.delete(request.cookies.get(SESSION_COOKIE))
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, secure=cookie_secure(), samesite="lax")
    return response


@router.get("/api/admin/users", response_model=list[CreatedUser],
            dependencies=[Depends(require_auth_admin_key)],
            summary="Site hesaplarını listele")
def list_users() -> list[CreatedUser]:
    with auth_connection("atlas_auth_admin", read_only=True) as conn:
        users = conn.execute(
            """SELECT id, username, is_active, created_at
               FROM auth.users ORDER BY id"""
        ).fetchall()
    return [CreatedUser(**user) for user in users]


@router.post("/api/admin/users", status_code=201, dependencies=[Depends(require_auth_admin_key)],
             summary="Yetkili yönetim işlemiyle hesap oluştur",
             responses={401: {"description": "Geçersiz yönetim anahtarı"},
                        409: {"description": "Kullanıcı adı kullanımda"}})
def create_user(body: Credentials) -> CreatedUser:
    with hash_slot():
        digest = hash_password(body.password)

    with auth_connection("atlas_auth_admin", read_only=False) as conn:
        user = conn.execute(
            """INSERT INTO auth.users (username, password_hash)
               VALUES (lower(btrim(%s)), %s)
               ON CONFLICT (lower(username)) DO NOTHING
               RETURNING id, username, is_active, created_at""",
            (body.username, digest),
        ).fetchone()
    if user is None:
        raise HTTPException(status_code=409, detail="Kullanıcı adı zaten kullanımda.")
    return CreatedUser(**user)
