"""Public ÜniRota catalogue queries over the site views."""
import re
from collections import defaultdict
from decimal import Decimal
from typing import Annotated, Literal
from unicodedata import normalize

from fastapi import APIRouter, HTTPException, Query
from psycopg import sql
from pydantic import BaseModel, Field, model_validator

from backend import db


router = APIRouter(tags=["ÜniRota kataloğu"])
MAX_PAGE_SIZE = 20_000
ScoreType = Literal["SAY", "EA", "SÖZ", "DİL", "TYT"]
UniversityType = Literal["Devlet", "Vakıf"]
ProvinceCode = Annotated[int, Field(ge=1, le=81)]
DepartmentName = Annotated[str, Field(min_length=1, max_length=200)]
Identifier = Annotated[int, Field(ge=1, le=9223372036854775807)]
DepartmentSlug = Annotated[str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=200)]
Sort = Literal["sira", "sira_artan", "sira_azalan", "taban_basari_sirasi", "kontenjan",
               "kontenjan_artan", "taban_puan", "program_adi", "program_adi_azalan",
               "universite_adi", "universite_adi_azalan", "ucret", "program_id"]
DEPARTMENT = sql.SQL("coalesce(nullif(p.bolum_adi, ''), p.program_adi)")
SEARCH_FROM = "IİıÂâÄäÎîÏïÛûÜüÖöÇçŞşĞğ"
SEARCH_TO = "iiiaaaaiiiiuuuuooccssgg"
SEARCH_TEXT = sql.SQL("lower(translate(concat_ws(' ', p.program_adi, p.universite_adi, p.il_adi, {}), {}, {}))").format(
    DEPARTMENT, sql.Literal(SEARCH_FROM), sql.Literal(SEARCH_TO),
)
ORDERS = {
    "sira": "taban_basari_sirasi ASC NULLS LAST, program_id",
    "sira_artan": "taban_basari_sirasi ASC NULLS LAST, program_id",
    "sira_azalan": "taban_basari_sirasi DESC NULLS LAST, program_id",
    "taban_basari_sirasi": "taban_basari_sirasi ASC NULLS LAST, program_id",
    "kontenjan": "kontenjan DESC NULLS LAST, program_id",
    "kontenjan_artan": "kontenjan ASC NULLS LAST, program_id",
    "taban_puan": "taban_puan DESC NULLS LAST, program_id",
    "program_adi": "program_adi ASC, program_id",
    "program_adi_azalan": "program_adi DESC, program_id",
    "universite_adi": "universite_adi ASC, program_id",
    "universite_adi_azalan": "universite_adi DESC, program_id",
    "ucret": "ucret ASC NULLS LAST, program_id",
    "program_id": "program_id",
}


class ProgramFilter(BaseModel):
    q: str | None = Field(default=None, max_length=100)
    pt: ScoreType | None = None
    tur: UniversityType | None = None
    il: ProvinceCode | None = None
    bolum: DepartmentName | None = None
    min: Identifier | None = None
    max: Identifier | None = None
    burs: Literal["Tam burslu", "%50 indirimli", "%25 indirimli", "Ücretli"] | None = None
    dil: str | None = Field(default=None, min_length=1, max_length=60)
    kmin: int | None = Field(default=None, ge=0, le=2147483647)

    @model_validator(mode="after")
    def rank_range(self):
        if self.min is not None and self.max is not None and self.min > self.max:
            raise ValueError("min, max değerinden büyük olamaz.")
        return self


class CatalogSearch(ProgramFilter):
    siralama: Sort = "sira"
    limit: int = Field(default=50, ge=1, le=MAX_PAGE_SIZE)
    offset: int = Field(default=0, ge=0, le=9223372036854775807)


class RankCandidates(BaseModel):
    pt: ScoreType
    taban_min: Decimal = Field(default=Decimal(1), ge=0, le=9223372036854775807)
    tur: UniversityType | None = None
    il: list[ProvinceCode] = Field(default_factory=list, max_length=81)
    bolum: list[DepartmentName] = Field(default_factory=list, max_length=100)


def program_filter(params: ProgramFilter, university_id: int | None = None):
    conditions = [sql.SQL("true")]
    values = []
    for column, value in (("puan_turu", params.pt), ("universite_turu", params.tur),
                          ("il_plaka", params.il), ("universite_id", university_id),
                          ("burs_turu", params.burs), ("ogretim_dili", params.dil)):
        if value is not None:
            conditions.append(sql.SQL("p.{}=%s").format(sql.Identifier(column)))
            values.append(value)
    if params.bolum is not None:
        conditions.append(sql.SQL("{}=%s").format(DEPARTMENT))
        values.append(params.bolum)
    if params.q:
        for word in params.q.translate(str.maketrans(SEARCH_FROM, SEARCH_TO)).lower().split():
            conditions.append(sql.SQL("strpos({}, %s)>0").format(SEARCH_TEXT))
            values.append(word)
    if params.min is not None:
        conditions.append(sql.SQL("p.taban_basari_sirasi>=%s"))
        values.append(params.min)
    if params.max is not None:
        conditions.append(sql.SQL("p.taban_basari_sirasi<=%s"))
        values.append(params.max)
    if params.kmin is not None:
        conditions.append(sql.SQL("p.kontenjan>=%s"))
        values.append(params.kmin)
    return sql.SQL(" AND ").join(conditions), values


def with_years(conn, programs):
    if not programs:
        return []
    ids = [program["program_id"] for program in programs]
    rows = conn.execute(
        "SELECT * FROM analytics.site_program_yillari_v1 WHERE program_id=ANY(%s) ORDER BY yil",
        (ids,),
    ).fetchall()
    years = defaultdict(list)
    for row in rows:
        years[row["program_id"]].append(row)
    return [{**program, "yillar": years[program["program_id"]]} for program in programs]


def department_slug(name: str) -> str:
    ascii_name = normalize("NFKD", name.lower().replace("ı", "i")).encode("ascii", "ignore").decode("ascii")
    return "-".join(re.findall(r"[a-z0-9]+", ascii_name))


def find_department(conn, slug: str) -> str:
    names = conn.execute(sql.SQL(
        "SELECT DISTINCT {department} AS bolum_adi FROM analytics.site_programlar_v1 p ORDER BY 1"
    ).format(department=DEPARTMENT)).fetchall()
    for row in names:
        if department_slug(row["bolum_adi"]) == slug:
            return row["bolum_adi"]
    raise HTTPException(status_code=404, detail="Bölüm bulunamadı.")


@router.get("/api/programlar")
def search_programs(params: Annotated[CatalogSearch, Query()]):
    where, values = program_filter(params)
    order = sql.SQL(ORDERS[params.siralama])
    statement = sql.SQL("""
        WITH matched AS MATERIALIZED (SELECT p.* FROM analytics.site_programlar_v1 p WHERE {where})
        SELECT (SELECT count(*) FROM matched) AS toplam,
               (SELECT coalesce(jsonb_agg(to_jsonb(page) ORDER BY {order}), '[]'::jsonb)
                FROM (SELECT * FROM matched ORDER BY {order} LIMIT %s OFFSET %s) page) AS programlar
    """).format(where=where, order=order)
    with db.connection() as conn:
        return conn.execute(statement, [*values, params.limit, params.offset]).fetchone()


@router.get("/api/programlar/{program_id}")
def program_detail(program_id: Identifier):
    with db.connection() as conn:
        program = conn.execute("SELECT * FROM analytics.site_programlar_v1 WHERE program_id=%s",
                               (program_id,)).fetchone()
        if program is None:
            raise HTTPException(status_code=404, detail="Program bulunamadı.")
        program, = with_years(conn, [program])
        peers = conn.execute(sql.SQL("""
            SELECT p.* FROM analytics.site_programlar_v1 p
            WHERE {department}=%s AND p.puan_turu=%s AND p.program_id<>%s
            ORDER BY abs(p.taban_basari_sirasi::numeric-%s) NULLS LAST, p.program_id LIMIT 6
        """).format(department=DEPARTMENT), (
            program["bolum_adi"] or program["program_adi"], program["puan_turu"], program_id,
            program["taban_basari_sirasi"],
        )).fetchall()
    return {**program, "benzer_programlar": peers}


@router.get("/api/universiteler/{university_id}")
def university_detail(university_id: Identifier):
    with db.connection() as conn:
        university = conn.execute("SELECT * FROM analytics.site_universiteler_v1 WHERE universite_id=%s",
                                  (university_id,)).fetchone()
        if university is None:
            raise HTTPException(status_code=404, detail="Üniversite bulunamadı.")
        programs = conn.execute("""
            SELECT * FROM analytics.site_programlar_v1 WHERE universite_id=%s
            ORDER BY taban_basari_sirasi NULLS LAST, program_id
        """, (university_id,)).fetchall()
        introduction = conn.execute(
            "SELECT * FROM analytics.site_universite_tanitim_v1 WHERE universite_id=%s", (university_id,),
        ).fetchone()
    return {**university, "programlar": programs, "tanitim": introduction}


@router.get("/api/sira-adaylari")
def rank_candidates(params: Annotated[RankCandidates, Query()]):
    where, values = program_filter(ProgramFilter(pt=params.pt, tur=params.tur))
    with db.connection() as conn:
        candidates = conn.execute(sql.SQL("""
            SELECT p.* FROM analytics.site_programlar_v1 p
            WHERE {where} AND p.taban_basari_sirasi>=%s
              AND (cardinality(%s::integer[])=0 OR p.il_plaka=ANY(%s))
              AND (cardinality(%s::text[])=0 OR {department}=ANY(%s))
            ORDER BY p.taban_basari_sirasi, p.program_id
        """).format(where=where, department=DEPARTMENT),
            [*values, params.taban_min, params.il, params.il, params.bolum, params.bolum]).fetchall()
        return with_years(conn, candidates)


@router.get("/api/bolumler")
def departments():
    with db.connection() as conn:
        rows = conn.execute(sql.SQL("""
            SELECT {department} AS bolum_adi, count(DISTINCT p.universite_id) AS universite_sayisi,
                   count(DISTINCT p.il_plaka) AS sehir_sayisi, count(*) AS program_sayisi,
                   sum(p.kontenjan) AS kontenjan, array_agg(DISTINCT p.puan_turu ORDER BY p.puan_turu) AS puan_turleri,
                   min(p.taban_basari_sirasi) AS en_kucuk_taban_sira,
                   max(p.taban_basari_sirasi) AS en_buyuk_taban_sira,
                   count(*) FILTER (WHERE p.universite_turu='Devlet') AS devlet,
                   count(*) FILTER (WHERE p.universite_turu='Vakıf') AS vakif,
                   array_agg(DISTINCT p.il_plaka ORDER BY p.il_plaka) AS iller
            FROM analytics.site_programlar_v1 p GROUP BY 1 ORDER BY 1
        """).format(department=DEPARTMENT)).fetchall()
    return [{**row, "slug": department_slug(row["bolum_adi"])} for row in rows]


@router.get("/api/bolumler/{slug}")
def department_detail(slug: DepartmentSlug):
    with db.connection() as conn:
        name = find_department(conn, slug)
        rows = conn.execute(sql.SQL("""
            SELECT p.* FROM analytics.site_programlar_v1 p WHERE {department}=%s
            ORDER BY p.taban_basari_sirasi NULLS LAST, p.program_id
        """).format(department=DEPARTMENT), (name,)).fetchall()
        employment = conn.execute(
            "SELECT * FROM analytics.site_bolum_istihdam_v1 WHERE bolum_adi=%s ORDER BY yil",
            (name,),
        ).fetchall()
    return {"bolum_adi": name, "slug": slug, "programlar": rows, "istihdam": employment}
