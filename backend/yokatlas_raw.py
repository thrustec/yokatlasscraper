"""Authenticated page batches for the YÖK Atlas RAW publisher."""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.types.json import Jsonb

from backend import db

router = APIRouter(prefix="/api/db/yokatlas", tags=["Veri"])
MAX_BATCH_BYTES = 8 * 1024 * 1024


async def batch_body(request: Request) -> dict:
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > MAX_BATCH_BYTES:
            raise HTTPException(status_code=413, detail="YÖK Atlas sayfa paketi boyut sınırını aşıyor.")
        raw.extend(chunk)
    return db.parse_object(bytes(raw))


@router.post("/{action}", summary="YÖK Atlas RAW aktarımını yönet")
def publish(action: Literal["start", "page", "complete", "failed", "stopped"],
            data: Annotated[dict, Depends(batch_body)]) -> dict:
    with db.connection(write=True) as conn:
        result = conn.execute("SELECT raw.publish_yokatlas_v2(%s, %s) AS result",
                              (action, Jsonb(data, dumps=db.json_text))).fetchone()["result"]
    return result
