"""University image responses and the dedicated analytics reader contract."""
import base64
import hashlib
import shutil
import struct
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import psycopg
from fastapi.testclient import TestClient

from backend import db
from backend.main import app


PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV9sAAAAASUVORK5CYII=")
SVG = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10"><rect width="20" height="10"/></svg>'
BASE = "/api/universities/122571"


class UniversityMediaTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        connect = patch.object(db, "connect")
        self.addCleanup(connect.stop)
        self.connect = connect.start()
        self.query = self.connect.return_value.__enter__.return_value.execute

    def image(self, content, mime_type):
        self.query.return_value.fetchall.return_value = [{"content": content, "mime_type": mime_type}]

    def test_photo_is_binary_and_supports_conditional_requests(self):
        self.image(memoryview(PNG), "image/png")
        response = self.client.get(f"{BASE}/photo")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, PNG)
        self.assertEqual(response.headers["content-type"], "image/png")
        self.assertEqual(response.headers["x-content-type-options"], "nosniff")
        self.assertEqual(response.headers["cache-control"], "public, max-age=3600")
        self.assertEqual(response.headers["etag"], f'"{hashlib.sha256(PNG).hexdigest()}"')
        self.connect.assert_called_once_with("atlas_analytics_reader", read_only=True)
        statement, parameters = self.query.call_args.args
        self.assertIn("analytics.university_media_content_v1", statement)
        self.assertEqual(parameters, ("122571", "fotograf"))

        etag = response.headers["etag"]
        same = self.client.get(f"{BASE}/photo", headers={"If-None-Match": f'"another", W/{etag}'})
        self.assertEqual((same.status_code, same.content, same.headers["etag"]), (304, b"", etag))
        different = self.client.get(f"{BASE}/photo", headers={"If-None-Match": '"another"'})
        self.assertEqual(different.status_code, 200)

    @unittest.skipUnless(shutil.which("rsvg-convert"), "Install librsvg to test SVG rendering")
    def test_svg_logo_is_rendered_and_hashed_as_png(self):
        self.image(SVG, "image/svg+xml")
        response = self.client.get(f"{BASE}/logo")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.query.call_args.args[1], ("122571", "logo"))
        self.assertEqual(response.headers["content-type"], "image/png")
        self.assertTrue(response.content.startswith(b"\x89PNG\r\n\x1a\n"))
        self.assertEqual(struct.unpack(">II", response.content[16:24]), (512, 256))
        self.assertEqual(response.headers["etag"], f'"{hashlib.sha256(response.content).hexdigest()}"')

        with TemporaryDirectory() as directory:
            external = Path(directory) / "external.png"
            external.write_bytes(response.content)
            image = f'<image href="{external.as_uri()}" x="10" width="10" height="10"/>'.encode()
            blank = SVG.replace(b'<rect width="20" height="10"/>', b"")
            self.image(blank, "image/svg+xml")
            baseline = self.client.get(f"{BASE}/logo")
            self.image(blank.replace(b"</svg>", image + b"</svg>"), "image/svg+xml")
            rendered = self.client.get(f"{BASE}/logo")
            self.assertEqual((baseline.status_code, rendered.status_code), (200, 200))
            self.assertEqual(rendered.content, baseline.content)

    def test_invalid_paths_stop_before_the_database(self):
        for path in ("/api/universities/abc/photo", "/api/universities/0/logo",
                     "/api/universities/9223372036854775808/logo", f"{BASE}/media"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 400)
        self.connect.assert_not_called()

    def test_missing_duplicate_mislabeled_and_unavailable_media(self):
        rows = self.query.return_value.fetchall
        rows.return_value = []
        missing = self.client.get(f"{BASE}/logo")
        self.assertEqual(missing.status_code, 404)
        self.assertEqual(missing.headers["cache-control"], "no-store")
        rows.return_value = [{"content": PNG, "mime_type": "image/png"}] * 2
        self.assertEqual(self.client.get(f"{BASE}/logo").status_code, 500)
        self.image(SVG, "image/png")
        self.assertEqual(self.client.get(f"{BASE}/logo").status_code, 500)
        self.query.side_effect = psycopg.OperationalError("private connection details")
        unavailable = self.client.get(f"{BASE}/logo")
        self.assertEqual(unavailable.status_code, 503)
        self.assertNotIn("private connection details", unavailable.text)
