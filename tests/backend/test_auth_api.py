"""Account API regressions for verification, authorization, and credential redaction."""
import json
import tempfile
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import auth, db
from backend.main import app


class AuthAPITests(unittest.TestCase):
    def setUp(self):
        auth.LOGIN_ATTEMPTS.clear()
        session_dir = tempfile.TemporaryDirectory()
        self.addCleanup(session_dir.cleanup)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        config = patch.dict(db.CONFIG, {"AUTH_ADMIN_API_KEY": "auth-admin-test-key", "AUTH_SESSION_DIR": session_dir.name})
        config.start()
        self.addCleanup(config.stop)
        self.admin_headers = {"X-API-Key": "auth-admin-test-key"}
        self.body = {"username": "  USER  ", "password": "  deneme parolası  "}

    def test_login_uses_read_only_role_and_returns_only_identity(self):
        digest = auth.hash_password(self.body["password"])
        with patch.object(db, "connect") as connect:
            query = connect.return_value.__enter__.return_value.execute
            query.return_value.fetchone.return_value = {"id": 7, "username": "user", "password_hash": digest}
            response = self.client.post("/api/auth/login", json=self.body)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {"id": 7, "username": "user"})
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            connect.assert_called_once_with("atlas_auth_login", read_only=True)
            self.assertEqual(query.call_args_list[0].args[1], (self.body["username"],))
            self.assertIn("HttpOnly", response.headers["Set-Cookie"])
            self.assertIn("Secure", response.headers["Set-Cookie"])
            self.assertIn("SameSite=lax", response.headers["Set-Cookie"])

            wrong = self.client.post("/api/auth/login", json={**self.body, "password": "wrong"})
            query.return_value.fetchone.return_value["password_hash"] = "$argon2id$invalid"
            corrupt = self.client.post("/api/auth/login", json=self.body)
            query.return_value.fetchone.return_value = None
            missing = self.client.post("/api/auth/login", json=self.body)
            for failed in (wrong, corrupt, missing):
                self.assertEqual(failed.status_code, 401)
                self.assertEqual(failed.json(), wrong.json())

    def test_create_requires_admin_key_before_database_access(self):
        with patch.object(db, "connect") as connect:
            for headers in ({}, {"X-API-Key": "raw-write-test-key"}):
                response = self.client.post("/api/admin/users", json=self.body, headers=headers)
                self.assertEqual(response.status_code, 401)
            with patch.dict(db.CONFIG, {"AUTH_ADMIN_API_KEY": "REPLACE_WITH_RANDOM_SECRET"}):
                response = self.client.post("/api/admin/users", json=self.body, headers=self.admin_headers)
                self.assertEqual(response.status_code, 503)
            connect.assert_not_called()

    def test_create_writes_pbkdf2_and_handles_duplicate(self):
        with patch.object(db, "connect") as connect:
            query = connect.return_value.__enter__.return_value.execute
            query.return_value.fetchone.return_value = {
                "id": 7, "username": "user", "is_active": True, "created_at": datetime.now(timezone.utc),
            }
            response = self.client.post("/api/admin/users", json=self.body, headers=self.admin_headers)
            self.assertEqual(response.status_code, 201)
            self.assertEqual(set(response.json()), {"id", "username", "is_active", "created_at"})
            connect.assert_called_once_with("atlas_auth_admin", read_only=False)
            username, digest = query.call_args.args[1]
            self.assertEqual(username, self.body["username"])
            self.assertTrue(digest.startswith("$argon2id$"))
            self.assertTrue(auth.verify_password(self.body["password"], digest))

            query.return_value.fetchone.return_value = None
            duplicate = self.client.post("/api/admin/users", json=self.body, headers=self.admin_headers)
            self.assertEqual(duplicate.status_code, 409)

    def test_validation_never_echoes_credentials(self):
        invalid_bodies = (
            {"password": "do-not-echo"},
            {"username": "  \t  ", "password": "do-not-echo"},
            {"username": "test\x00", "password": "do-not-echo"},
            {"username": "test", "password": {"value": "do-not-echo"}},
            {"username": "test", "password": "password", "do-not-echo": True},
            {"username": "test", "password": "\ud800"},
        )
        headers = {**self.admin_headers, "Content-Type": "application/json"}
        with patch.object(db, "connect") as connect:
            for path in ("/api/auth/login", "/api/admin/users"):
                for body in invalid_bodies:
                    response = self.client.post(path, content=json.dumps(body), headers=headers)
                    self.assertEqual(response.status_code, 422)
                    self.assertNotIn("do-not-echo", response.text)
            connect.assert_not_called()


class PasswordTests(unittest.TestCase):
    def test_pbkdf2_uses_unique_salts_and_rejects_wrong_password(self):
        first = auth.hash_password("  örnek parola  ")
        second = auth.hash_password("  örnek parola  ")
        self.assertNotEqual(first, second)
        self.assertTrue(auth.verify_password("  örnek parola  ", first))
        self.assertFalse(auth.verify_password("örnek parola", first))

    def test_unsupported_password_formats_are_rejected(self):
        self.assertFalse(auth.verify_password("password", "$argon2id$v=19$m=65536,t=3,p=4$salt$hash"))

    def test_corrupt_hashes_are_rejected_without_unbounded_work(self):
        for stored in ("", "$argon2id$invalid", "pbkdf2_sha256$0$aa$bb",
                       "pbkdf2_sha256$999999999$" + "aa" * 16 + "$" + "bb" * 32,
                       "pbkdf2_sha256$600000$bad-hex$bad-hex", "sha256$plain"):
            self.assertFalse(auth.verify_password("password", stored), stored)
