"""RAW insert and public analytics read API; bot administration stays unchanged."""
import secrets
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.security import APIKeyHeader
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from backend import db
from backend.auth import SESSION_COOKIE, allowed_origins, require_user, router as auth_router
from backend.site_analysis import router as analysis_router
from backend.site_catalog import MAX_PAGE_SIZE, router as catalog_router
from backend.site_media import router as media_router
from backend.tuik_admin import router as tuik_admin_router
from backend.yokatlas_raw import router as yokatlas_raw_router


Name = Annotated[str, Field(pattern=r"^[A-Za-z_][A-Za-z0-9_]*$", max_length=63)]
SITE_CATALOG_TABLES = frozenset({
    "site_programlar_v1", "site_universiteler_v1", "site_program_yillari_v1",
    "site_bolum_istihdam_v1", "site_universite_tanitim_v1",
})
PUBLIC_ANALYTICS_TABLES = SITE_CATALOG_TABLES | {
    "programlar", "universiteler", "program_yillari", "universite_tanitim", "program_catalog",
}
SITE_READ_TABLES = SITE_CATALOG_TABLES | {"site_il_profili_v1"}

app = FastAPI(
    title="YÖK Atlas — Veri API",
    version="1.0.0",
    description=(
        "POST /api/db/write yalnız RAW'a tek satır ekler ve X-API-Key ister. "
        "GET /api/db/read analytics'i okur. Katalog tabloları herkese açık, diğer tablolar oturum gerektirir. "
        "Dönüşüm ve yayınlama ETL'nin sorumluluğundadır."
    ),
    swagger_ui_parameters={"defaultModelsExpandDepth": -1},
)

origins = allowed_origins()
if "*" in origins:
    raise ValueError("SITE_ALLOWED_ORIGINS açık frontend adreslerini içermeli.")
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True,
                       allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

app.mount(
    "/admin/tuik/assets",
    StaticFiles(directory=Path(__file__).resolve().parents[1] / "frontend" / "tuik" / "assets"),
    name="tuik-admin-assets",
)
app.include_router(tuik_admin_router)
app.include_router(auth_router)
app.include_router(analysis_router)
app.include_router(catalog_router)
app.include_router(media_router)


@app.middleware("http")
async def private_cache(request: Request, call_next):
    response = await call_next(request)
    private_path = request.url.path.startswith(("/api/auth/", "/api/admin/users", "/api/panel/"))
    private_table = request.url.path == "/api/db/read" and request.query_params.get("table") not in PUBLIC_ANALYTICS_TABLES
    if private_path or private_table or request.url.path == "/api/programlar/disa-aktar":
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, error: RequestValidationError):
    if request.url.path not in {"/api/db/read", "/api/db/write"}:
        return await request_validation_exception_handler(request, error)
    return JSONResponse(status_code=422, content={"detail": [
        {key: item[key] for key in ("loc", "msg", "type")} for item in error.errors()
    ]})


class WriteRequest(BaseModel):
    model_config = ConfigDict(
        extra="forbid", strict=True,
        json_schema_extra={"examples": [{"table": "ingestion_runs", "data": {
            "source_system": "yokatlas", "scraper_version": "hasan-v1",
        }}]},
    )
    table: Name
    data: dict[str, Any]


class WriteResponse(BaseModel):
    table: str
    key: dict[str, Any]


class ReadResponse(BaseModel):
    table: str
    data: list[dict[str, Any]]
    limit: int
    offset: int


write_key = APIKeyHeader(name="X-API-Key", scheme_name="RawWriteKey", auto_error=False)


def require_write_key(key: Annotated[str | None, Depends(write_key)]) -> None:
    expected = db.CONFIG.get("DB_WRITE_API_KEY")
    if not expected or expected.startswith("REPLACE_"):
        raise HTTPException(status_code=503, detail="DB_WRITE_API_KEY yapılandırılmamış.")
    if not key or not secrets.compare_digest(key.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Geçerli X-API-Key gerekli.")


app.include_router(yokatlas_raw_router, dependencies=[Depends(require_write_key)])


async def exact_write_body(request: Request, body: WriteRequest) -> WriteRequest:
    # Keep decimal JSON tokens exact before checking PostgreSQL numeric precision.
    try:
        return WriteRequest.model_validate(db.parse_object(await request.body()))
    except ValidationError:
        raise HTTPException(status_code=422, detail="Geçerli table ve data objesi gerekli.") from None


@app.get("/", include_in_schema=False)
def home():
    return RedirectResponse("/docs")


@app.get("/status", tags=["Bağlantı"], summary="API ve veritabanı bağlantısı")
def health() -> dict[str, str]:
    with db.connection() as conn:
        conn.execute("SELECT 1")
    return {"status": "ok", "database": "connected"}


@app.post(
    "/api/db/write", status_code=201, tags=["Veri"],
    dependencies=[Depends(require_write_key)],
    summary="RAW tablosuna tek satır ekle",
    responses={code: {"description": description} for code, description in {
        401: "Geçersiz API anahtarı", 404: "Tablo yok veya erişilemiyor",
        409: "UNIQUE/FK çakışması", 422: "Doğrulama hatası", 503: "Veritabanı erişilemiyor",
    }.items()},
)
def write(body: Annotated[WriteRequest, Depends(exact_write_body)]) -> WriteResponse:
    return WriteResponse(table=body.table, key=db.insert_row(body.table, body.data))


@app.get(
    "/api/db/read", tags=["Veri"], summary="Analytics tablosu veya görünümünü oku",
    responses={401: {"description": "Bu tablo için site oturumu gerekli"},
               404: {"description": "Tablo yok veya erişilemiyor"},
               503: {"description": "Veritabanı erişilemiyor"}},
)
def read(
    request: Request,
    table: Annotated[Name, Query()],
    order_by: Annotated[list[Name], Query(min_length=1, description="Birden çok kolon için tekrarlayın")],
    filters: Annotated[str, Query(description='JSON obje; ör. {"yil":2026}')] = "{}",
    search_column: Annotated[Name | None, Query()] = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    direction: Literal["asc", "desc"] = "asc",
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = 50,
    offset: Annotated[int, Query(ge=0, le=9223372036854775807)] = 0,
) -> ReadResponse:
    if request.headers.get("X-Unirota-Edge") == "1" and table not in SITE_READ_TABLES:
        raise HTTPException(status_code=404, detail="Tablo yok veya erişilemiyor.")
    if table not in PUBLIC_ANALYTICS_TABLES:
        require_user(request.cookies.get(SESSION_COOKIE))
    if (search_column is None) != (q is None):
        raise HTTPException(status_code=422, detail="search_column ve q birlikte verilmeli.")
    rows = db.read_rows(table, db.parse_object(filters), order_by, direction,
                        search_column, q, limit, offset)
    data = jsonable_encoder(rows, custom_encoder={bytes: bytes.hex, bytearray: bytearray.hex, memoryview: memoryview.hex})
    return ReadResponse(table=table, data=data, limit=limit, offset=offset)
