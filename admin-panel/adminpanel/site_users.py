"""Site kullanıcıları (auth.users): ekip API'sine aracı.

Panel, sitenin giriş yapan kullanıcılarını doğrudan veritabanından değil,
Emre'nin API'si üzerinden yönetir. Yönetim anahtarı (AUTH_ADMIN_API_KEY)
yalnızca bu sunucuda durur; tarayıcıya hiç gönderilmez.

ATLAS_API_URL tanımlı değilse liste örnek kullanıcıları gösterir. Yeni hesap
yalnız gerçek API adresi ve yönetim anahtarı tanımlıyken açılır.

Beklenen API uçları (ayrıntı: EMRE_DEVIR_NOTU.md):
    GET   /api/admin/users                    -> [{id, username, is_active, created_at}, ...]
    POST  /api/admin/users                    {username, password}  -> 201 kullanıcı   (hazır)
    PATCH /api/admin/users/{id}               {is_active}           -> 200 kullanıcı
    POST  /api/admin/users/{id}/password      {password}            -> 204
"""
from __future__ import annotations

import json
import threading
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException

from . import config


def live() -> bool:
    return bool(config.ATLAS_API_URL)


# ---------------------------------------------------------------- canlı mod
_MESSAGES = {
    401: "Panelin API anahtarı geçersiz ya da tanımlı değil. Sunucudaki AUTH_ADMIN_API_KEY ayarını kontrol edin.",
    403: "Panelin API anahtarı geçersiz ya da tanımlı değil. Sunucudaki AUTH_ADMIN_API_KEY ayarını kontrol edin.",
    409: "Bu kullanıcı adı kullanımda. Başka bir ad seçin.",
    422: "Kullanıcı adı ve parola dolu olmalı.",
    503: "Kullanıcı servisi şu an meşgul ya da veritabanına ulaşamıyor. Biraz sonra tekrar deneyin.",
}


def _call(method: str, path: str, body: dict | None = None):
    url = config.ATLAS_API_URL.rstrip("/") + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Accept", "application/json")
    req.add_header("X-API-Key", config.AUTH_ADMIN_API_KEY)
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=config.ATLAS_API_TIMEOUT) as r:
            raw = r.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        try:
            detail = json.loads(e.read() or b"{}").get("detail")
        except Exception:
            detail = None
        # FastAPI, var olmayan bir rota için {"detail": "Not Found"} ya da 405 döner: uç henüz yazılmamış.
        if e.code == 405 or (e.code == 404 and detail in (None, "Not Found")):
            raise HTTPException(501, "Bu işlemin API ucu henüz hazır değil (backend tarafında eklenecek).")
        if e.code == 404:
            raise HTTPException(404, "Kullanıcı bulunamadı.")
        msg = _MESSAGES.get(e.code, f"Kullanıcı servisi hata verdi ({e.code}).")
        status = e.code if e.code in (409, 422, 503) else 502
        raise HTTPException(status, msg)
    except (urllib.error.URLError, TimeoutError, OSError):
        raise HTTPException(503, "Kullanıcı servisine ulaşılamadı. ATLAS_API_URL adresini ve API'nin çalıştığını kontrol edin.")


def _clean(u: dict) -> dict:
    # API ne dönerse dönsün, tarayıcıya sadece bu dört alan gider (parola/hash asla).
    return {"id": u.get("id"), "username": u.get("username"), "is_active": bool(u.get("is_active")),
            "created_at": u.get("created_at")}


# ---------------------------------------------------------------- deneme modu
_lock = threading.Lock()
_now = datetime.now(timezone.utc)
_demo: dict[int, dict] = {
    i: {"id": i, "username": n, "is_active": a, "created_at": (_now - timedelta(days=d, hours=h)).isoformat()}
    for i, (n, a, d, h) in enumerate([
        ("hoca.degerlendirme", True, 6, 3),
        ("arastirmaci.ayse", True, 4, 7),
        ("rehber.ogretmen", True, 3, 1),
        ("deneme.hesap", False, 2, 5),
        ("yonetici.mehmet", True, 0, 2),
    ], start=1)
}


# ---------------------------------------------------------------- işlemler
def list_users() -> list[dict]:
    if live():
        data = _call("GET", "/api/admin/users")
        if isinstance(data, dict):  # {"users": [...]} ya da {"items": [...]} biçimine de dayanıklı
            data = data.get("users") or data.get("items") or []
        return [_clean(u) for u in data or []]
    with _lock:
        return [dict(u) for u in sorted(_demo.values(), key=lambda u: u["id"])]


def create_user(username: str, password: str) -> dict:
    if not live() or not config.AUTH_ADMIN_API_KEY.strip():
        raise HTTPException(503, "Site hesabı servisi yapılandırılmamış. Yönetici API bağlantısını kontrol etmeli.")
    return _clean(_call("POST", "/api/admin/users", {"username": username, "password": password}) or {})


def set_active(user_id: int, is_active: bool) -> dict:
    if live():
        return _clean(_call("PATCH", f"/api/admin/users/{user_id}", {"is_active": is_active}) or {})
    with _lock:
        if user_id not in _demo:
            raise HTTPException(404, "Kullanıcı bulunamadı.")
        _demo[user_id]["is_active"] = is_active
        return dict(_demo[user_id])


def reset_password(user_id: int, password: str) -> None:
    if live():
        _call("POST", f"/api/admin/users/{user_id}/password", {"password": password})
        return
    with _lock:
        if user_id not in _demo:
            raise HTTPException(404, "Kullanıcı bulunamadı.")
