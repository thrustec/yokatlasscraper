"""Site hesabı formunun gerçek hesap API'sine bağlantısı; PostgreSQL gerekmez."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from adminpanel import config, site_users, web


@pytest.fixture
def upstream():
    state = SimpleNamespace(requests=[], status=201, body={
        "id": 42, "username": "test.kisi", "is_active": True,
        "created_at": "2026-12-01T00:00:00Z", "password_hash": "must-not-leak",
    })

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            state.requests.append({
                "path": self.path, "key": self.headers.get("X-API-Key"),
                "body": json.loads(self.rfile.read(int(self.headers["Content-Length"]))),
            })
            data = json.dumps(state.body).encode()
            self.send_response(state.status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
    thread.start()
    state.url = f"http://127.0.0.1:{server.server_port}"
    try:
        yield state
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


@pytest.fixture
def panel(monkeypatch, upstream):
    monkeypatch.setattr(config, "ATLAS_API_URL", upstream.url)
    monkeypatch.setattr(config, "AUTH_ADMIN_API_KEY", "server-only-test-key")
    audits = []
    monkeypatch.setattr(web.db, "audit", lambda *args: audits.append(args))
    web.app.dependency_overrides[web.current_user] = lambda: {"user_id": 7}
    client = TestClient(web.app, headers={"X-Requested-With": "unirota"})
    try:
        yield client, audits
    finally:
        web.app.dependency_overrides.pop(web.current_user, None)
        client.close()


def test_create_forwards_to_real_api_and_hides_secrets(panel, upstream):
    client, audits = panel
    response = client.post("/api/site-users", json={
        "username": "  Test.Kisi  ", "password": "  test-password  ",
    })
    assert response.status_code == 201
    assert response.json() == {k: v for k, v in upstream.body.items() if k != "password_hash"}
    assert upstream.requests == [{
        "path": "/api/admin/users", "key": "server-only-test-key",
        "body": {"username": "test.kisi", "password": "  test-password  "},
    }]
    assert audits == [(7, "Site kullanıcısı ekledi", None, {"id": 42, "username": "test.kisi"})]
    assert "test-password" not in response.text
    assert "server-only-test-key" not in response.text


@pytest.mark.parametrize("setting", ["ATLAS_API_URL", "AUTH_ADMIN_API_KEY"])
def test_unconfigured_service_cannot_create_fake_accounts(panel, upstream, monkeypatch, setting):
    client, audits = panel
    monkeypatch.setattr(config, setting, "")
    before = dict(site_users._demo)
    response = client.post("/api/site-users", json={"username": "test.kisi", "password": "test-password"})
    assert response.status_code == 503
    assert not upstream.requests
    assert not audits
    assert site_users._demo == before


@pytest.mark.parametrize("status, expected", [(409, 409), (401, 502), (503, 503)])
def test_api_errors_are_not_reported_as_success(panel, upstream, status, expected):
    client, audits = panel
    upstream.status = status
    upstream.body = {"detail": "upstream-error"}
    response = client.post("/api/site-users", json={"username": "test.kisi", "password": "test-password"})
    assert response.status_code == expected
    assert not audits


def test_creation_requires_admin_session_and_csrf_header(panel, upstream):
    client, _ = panel
    body = {"username": "test.kisi", "password": "test-password"}
    web.app.dependency_overrides.pop(web.current_user)
    assert client.post("/api/site-users", json=body).status_code == 401
    assert TestClient(web.app).post("/api/site-users", json=body).status_code == 403
    assert not upstream.requests


@pytest.mark.parametrize("body", [
    {"username": "bad user", "password": "test-password"},
    {"username": "test.kisi", "password": "short"},
    {"username": "test.kisi"},
])
def test_invalid_form_never_reaches_account_api(panel, upstream, body):
    client, audits = panel
    assert client.post("/api/site-users", json=body).status_code == 422
    assert not upstream.requests
    assert not audits
