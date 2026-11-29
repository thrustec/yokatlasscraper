"""Serve approved university images from the analytics media view."""
import hashlib
import logging
import re
import shutil
import subprocess
import sys
from threading import BoundedSemaphore

import psycopg
from fastapi import APIRouter, HTTPException, Request, Response

from backend import db


router = APIRouter(tags=["Üniversite görselleri"])
LOG = logging.getLogger(__name__)
MEDIA_KINDS = {"logo": "logo", "photo": "fotograf"}
RASTER_SIGNATURES = {
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/gif": (b"GIF87a", b"GIF89a"),
    "image/webp": (b"RIFF",),
}
SVG_SLOTS = BoundedSemaphore(2)
SVG_MAX_BYTES = 8 * 1024 * 1024
# Set limits in the child before exec, without a preexec_fn in the threaded server.
SVG_WORKER = """\
import os
import resource
import sys

resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
if sys.platform == "linux":
    resource.setrlimit(resource.RLIMIT_AS, (256 * 1024 * 1024,) * 2)
os.execv(sys.argv[1], sys.argv[1:])
"""


def svg_to_png(content: bytes) -> bytes:
    renderer = shutil.which("rsvg-convert")
    if renderer is None:
        LOG.error("University SVG renderer is not installed")
        raise HTTPException(status_code=503, detail="Görsel dönüştürücü kullanılamıyor.")
    try:
        # stdin supplies no base URL, so librsvg rejects external file and network references.
        with SVG_SLOTS:
            return subprocess.run(
                [sys.executable, "-I", "-c", SVG_WORKER, renderer,
                 "--format=png", "--width=512", "--height=512", "--keep-aspect-ratio"],
                input=content, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                env={"GIO_USE_VFS": "local"}, timeout=4, check=True,
            ).stdout
    except (OSError, subprocess.SubprocessError) as error:
        LOG.warning("University SVG conversion failed: %s", type(error).__name__)
        raise HTTPException(status_code=500, detail="Görsel dönüştürülemedi.") from None


@router.get("/api/universities/{university_id}/{kind}", response_class=Response)
def university_image(request: Request, university_id: str, kind: str) -> Response:
    media_kind = MEDIA_KINDS.get(kind)
    if (media_kind is None or not re.fullmatch(r"[0-9]{1,19}", university_id)
            or not 0 < int(university_id) <= 9223372036854775807):
        raise HTTPException(status_code=400, detail="Geçersiz üniversite kimliği veya görsel türü.")

    try:
        with db.connect("atlas_analytics_reader", read_only=True) as conn:
            rows = conn.execute("""
                SELECT content, mime_type
                FROM analytics.university_media_content_v1
                WHERE university_id=%s AND media_kind=%s
                LIMIT 2
            """, (university_id, media_kind)).fetchall()
    except psycopg.Error as error:
        LOG.warning("University media query failed: %s (%s)", type(error).__name__, error.sqlstate)
        raise HTTPException(status_code=503, detail="Görsel verisine erişilemiyor.") from None

    if not rows:
        raise HTTPException(status_code=404, detail="Üniversite görseli bulunamadı.",
                            headers={"Cache-Control": "no-store"})
    if len(rows) != 1:
        LOG.error("Duplicate university media for university_id=%s kind=%s", university_id, media_kind)
        raise HTTPException(status_code=500, detail="Görsel verisi geçersiz.")

    row = rows[0]
    content, mime_type = row["content"], row["mime_type"]
    if not isinstance(content, (bytes, bytearray, memoryview)):
        raise HTTPException(status_code=500, detail="Görsel verisi geçersiz.")
    content = bytes(content)
    if mime_type == "image/svg+xml":
        if len(content) > SVG_MAX_BYTES:
            raise HTTPException(status_code=500, detail="Görsel dönüştürülemedi.")
        content, mime_type = svg_to_png(content), "image/png"
    if (mime_type not in RASTER_SIGNATURES or not content.startswith(RASTER_SIGNATURES[mime_type])
            or (mime_type == "image/webp" and content[8:12] != b"WEBP")):
        raise HTTPException(status_code=500, detail="Görsel biçimi geçersiz.")

    etag = f'"{hashlib.sha256(content).hexdigest()}"'
    headers = {"ETag": etag, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff"}
    for field_value in request.headers.getlist("if-none-match"):
        if field_value.strip() == "*" or any(tag.strip().removeprefix("W/") == etag
                                             for tag in field_value.split(",")):
            return Response(status_code=304, headers=headers)
    return Response(content, media_type=mime_type, headers=headers)
