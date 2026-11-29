"""Session-protected ÜniRota calculations over the ETL-published analytics contract."""
import csv
import io
from collections import defaultdict
from statistics import median
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse, Response
from psycopg import sql
from pydantic import Field
from backend import db
from backend.auth import require_user
from backend.site_catalog import (
    DEPARTMENT, MAX_PAGE_SIZE, ORDERS, DepartmentSlug, Identifier, ProgramFilter, Sort,
    find_department, program_filter, with_years,
)


router = APIRouter(tags=["ÜniRota analizleri"], dependencies=[Depends(require_user)])


class ExportQuery(ProgramFilter):
    format: Literal["csv", "json"] = "csv"
    siralama: Sort = "program_id"


class TrendQuery(ProgramFilter):
    detay_limit: int | None = Field(default=None, ge=1, le=MAX_PAGE_SIZE)


class DemandQuery(ProgramFilter):
    donem: Literal["1", "4"] = "1"


@router.get("/api/programlar/disa-aktar")
def export_programs(params: Annotated[ExportQuery, Query()]):
    where, values = program_filter(params)
    with db.connection() as conn:
        rows = conn.execute(sql.SQL("SELECT p.* FROM analytics.site_programlar_v1 p WHERE {} ORDER BY {}").format(
            where, sql.SQL(ORDERS[params.siralama])), values).fetchall()
    headers = {"Content-Disposition": f'attachment; filename="programlar.{params.format}"'}
    if params.format == "json":
        return JSONResponse(jsonable_encoder(rows), headers=headers)
    output = io.StringIO(newline="")
    fields = list(rows[0]) if rows else ["program_id", "program_adi", "universite_adi"]
    writer = csv.DictWriter(output, fieldnames=fields)
    writer.writeheader()
    for row in rows:
        # Spreadsheet applications evaluate formula-looking CSV text.
        writer.writerow({key: "'" + value if isinstance(value, str) and value.startswith(("=", "+", "-", "@", "\t", "\r"))
                         else value for key, value in row.items()})
    return Response("\ufeff" + output.getvalue(), media_type="text/csv; charset=utf-8", headers=headers)


def yearly_trend(conn, params: ProgramFilter):
    where, values = program_filter(params)
    return {"yillar": conn.execute(sql.SQL("""
        WITH programs AS MATERIALIZED (
            SELECT p.program_id FROM analytics.site_programlar_v1 p WHERE {}
        ), years AS MATERIALIZED (
            SELECT * FROM analytics.site_program_yillari_v1
        )
        SELECT y.yil,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY nullif(y.taban_basari_sirasi,0)) AS ortanca_taban_sira,
        sum(y.kontenjan) AS toplam_kontenjan, sum(y.yerlesen) AS toplam_yerlesen,
        count(*) AS program_sayisi, count(y.yerlesen) AS yerleseni_bilinen
        FROM years y JOIN programs p USING (program_id)
        GROUP BY y.yil ORDER BY y.yil""").format(where), values).fetchall()}


@router.get("/api/panel/trend")
def trend(params: Annotated[TrendQuery, Query()]):
    with db.connection() as conn:
        result = yearly_trend(conn, params)
        if params.detay_limit is not None:
            where, values = program_filter(params)
            rows = conn.execute(sql.SQL("""
                SELECT p.* FROM analytics.site_programlar_v1 p WHERE {}
                ORDER BY taban_basari_sirasi NULLS LAST, program_id LIMIT %s
            """).format(where), [*values, params.detay_limit]).fetchall()
            result["programlar"] = with_years(conn, rows)
        return result


@router.get("/api/panel/bolum/{slug}/egilim")
def department_trend(slug: DepartmentSlug):
    with db.connection() as conn:
        return yearly_trend(conn, ProgramFilter(bolum=find_department(conn, slug)))


def program_metrics(program, years_window=1):
    years = program["yillar"]
    latest = years[-1] if years else {}
    first_year = latest.get("yil", 0) - (3 if years_window == 4 else 1)
    previous = next((row for row in years[:-1] if row["yil"] >= first_year and row["taban_basari_sirasi"]), {})
    quota = latest.get("kontenjan")
    placed = latest.get("yerlesen")
    rank = latest.get("taban_basari_sirasi")
    previous_rank = previous.get("taban_basari_sirasi")
    has_fill = quota is not None and placed is not None
    return {
        **{key: value for key, value in program.items() if key != "yillar"},
        "yil_yerleseni": placed, "yil_kontenjani": quota,
        "baslangic_taban_sirasi": previous_rank, "son_taban_sirasi": rank,
        "doluluk": 100 * placed / quota if has_fill and quota else None,
        "bos_kontenjan": max(quota - placed, 0) if has_fill else None,
        "talep_degisim": 100 * (previous_rank - rank) / previous_rank if previous_rank and rank else None,
    }


def nullable_sum(rows, field):
    values = [row[field] for row in rows if row[field] is not None]
    return sum(values) if values else None


def demand(conn, params: ProgramFilter, university_id: int | None = None, *, years_window=1):
    where, values = program_filter(params, university_id)
    programs = conn.execute(sql.SQL("SELECT p.* FROM analytics.site_programlar_v1 p WHERE {} ORDER BY program_id")
                            .format(where), values).fetchall()
    metrics = [program_metrics(row, years_window) for row in with_years(conn, programs)]
    scores = defaultdict(list)
    for row in metrics:
        scores[row["puan_turu"]].append(row)
    fill = [row["doluluk"] for row in metrics if row["doluluk"] is not None]
    threshold = 3 if years_window == 4 else 0
    increasing = [row for row in metrics if (row["talep_degisim"] or 0) > threshold]
    decreasing = [row for row in metrics if (row["talep_degisim"] or 0) < -threshold]
    vacancies = [row for row in metrics if row["bos_kontenjan"]]
    return {
        "artanlar": sorted(increasing, key=lambda row: -row["talep_degisim"])[:20],
        "azalanlar": sorted(decreasing, key=lambda row: row["talep_degisim"])[:20],
        "en_cok_bos_kalanlar": sorted(vacancies, key=lambda row: -row["bos_kontenjan"])[:20],
        "ozet": {
            "program_sayisi": len(metrics), "artan_sayisi": len(increasing), "azalan_sayisi": len(decreasing),
            "bos_program_sayisi": len(vacancies), "bos_kontenjan": sum(row["bos_kontenjan"] for row in vacancies),
        },
        "doluluk_dilimleri": {
            "tam": sum(value >= 100 for value in fill),
            "yuzde_90_100": sum(90 <= value < 100 for value in fill),
            "yuzde_50_90": sum(50 <= value < 90 for value in fill),
            "yuzde_75_90": sum(75 <= value < 90 for value in fill),
            "yuzde_50_75": sum(50 <= value < 75 for value in fill),
            "yuzde_50_alti": sum(value < 50 for value in fill),
            "bilinmeyen": len(metrics) - len(fill),
        },
        "puan_turleri": [
            {"puan_turu": score, "kontenjan": nullable_sum(rows, "yil_kontenjani"),
             "yerlesen": nullable_sum(rows, "yil_yerleseni")}
            for score, rows in sorted(scores.items())
        ],
    }


@router.get("/api/panel/talep")
def demand_analysis(params: Annotated[DemandQuery, Query()]):
    with db.connection() as conn:
        return demand(conn, params, years_window=int(params.donem))


@router.get("/api/panel/universite/{university_id}/talep")
def university_demand(university_id: Identifier, donem: Literal["1", "4"] = "1"):
    with db.connection() as conn:
        if conn.execute("SELECT 1 FROM analytics.site_universiteler_v1 WHERE universite_id=%s", (university_id,)).fetchone() is None:
            raise HTTPException(status_code=404, detail="Üniversite bulunamadı.")
        return demand(conn, ProgramFilter(), university_id, years_window=int(donem))


@router.get("/api/panel/program/{program_id}/yorum")
def program_commentary(program_id: Identifier):
    with db.connection() as conn:
        program = conn.execute("SELECT * FROM analytics.site_programlar_v1 WHERE program_id=%s",
                               (program_id,)).fetchone()
        if program is None:
            raise HTTPException(status_code=404, detail="Program bulunamadı.")
        peers = conn.execute(sql.SQL("""SELECT p.* FROM analytics.site_programlar_v1 p
            WHERE {}=%s AND puan_turu=%s ORDER BY taban_basari_sirasi NULLS LAST, program_id""").format(DEPARTMENT),
            (program["bolum_adi"] or program["program_adi"], program["puan_turu"])).fetchall()
        with_history = with_years(conn, peers)
    metrics = [program_metrics(row, 4) for row in with_history]
    item = next((row for row in metrics if row["program_id"] == program_id), None)
    if item is None:
        raise HTTPException(status_code=404, detail="Program bulunamadı.")
    history = next(row for row in with_history if row["program_id"] == program_id)
    detail = {**program_metrics(history), "dort_yil_talep_degisim": item["talep_degisim"]}
    ranks = [row["taban_basari_sirasi"] for row in metrics if row["taban_basari_sirasi"]]
    demand_values = [row["talep_degisim"] for row in metrics if row["talep_degisim"] is not None]
    fill_values = [row["doluluk"] for row in metrics if row["doluluk"] is not None]
    middle = median(ranks) if ranks else None
    rank = item["taban_basari_sirasi"]
    return {
        "program": detail, "turkiye_ortancasi": middle, "program_sayisi": len(metrics),
        "okul_sayisi": len({row["universite_id"] for row in metrics}),
        "zorluk_sirasi": 1 + sum(value < rank for value in ranks) if rank else None,
        "ortanca_talep_degisim": median(demand_values) if demand_values else None,
        "ortanca_doluluk": median(fill_values) if fill_values else None,
        "ortancaya_gore_fark_pct": 100 * (middle - rank) / middle if middle and rank else None,
    }


@router.get("/api/panel/karsilastir")
def compare(ids: Annotated[list[Identifier], Query(min_length=1, max_length=5)]):
    if len(set(ids)) != len(ids):
        raise HTTPException(status_code=422, detail="Program kimlikleri farklı olmalı.")
    with db.connection() as conn:
        programs = conn.execute("""SELECT * FROM analytics.site_programlar_v1
            WHERE program_id=ANY(%s) ORDER BY array_position(%s::bigint[], program_id)""", (ids, ids)).fetchall()
        if len(programs) != len(ids):
            raise HTTPException(status_code=404, detail="Program bulunamadı.")
        return {"programlar": with_years(conn, programs)}


@router.get("/api/panel/iller")
def provinces():
    with db.connection() as conn:
        rows = conn.execute("""SELECT *,
            CASE WHEN nufus IS NOT NULL THEN rank() OVER (ORDER BY nufus DESC NULLS LAST) END AS nufus_sira,
            CASE WHEN nufus_18_24 IS NOT NULL THEN rank() OVER (ORDER BY nufus_18_24 DESC NULLS LAST) END AS nufus_18_24_sira,
            CASE WHEN kisi_basi_gsyh IS NOT NULL THEN rank() OVER (ORDER BY kisi_basi_gsyh DESC NULLS LAST) END AS gsyh_sira,
            CASE WHEN kira_yillik_degisim IS NOT NULL THEN rank() OVER (ORDER BY kira_yillik_degisim NULLS LAST) END AS kira_sira,
            CASE WHEN yayin IS NOT NULL THEN rank() OVER (ORDER BY yayin DESC NULLS LAST) END AS yayin_sira
            FROM analytics.site_il_profili_v1 ORDER BY il_plaka""").fetchall()
    return {"iller": rows}
