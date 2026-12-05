"""TÜİK SDMX-CSV -> verified archive -> RAW HTTP API (no direct SQL writes).

Uses the existing TÜİK authentication/catalog/download logic and the same
durable checkpoint as the other data_api publishers. RAW-only: the current
INSERT-only API cannot perform staging normalization or close ingestion runs.
"""
from __future__ import annotations

import csv
from datetime import datetime, timezone
import hashlib
import io
import json
import os
from pathlib import Path
import re
from urllib.parse import urlencode

from backend import tuik_jobs as jobs
from .client import RawWriteClient, encode_json
from .ledger import Ledger

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _check_target(dataflow: dict, year: int) -> tuple[str, str]:
    flow = dataflow.get("id")
    version = dataflow.get("version")
    if not isinstance(flow, str) or not re.fullmatch(r"[A-Z0-9_]{1,100}", flow):
        raise ValueError("Invalid TÜİK dataflow ID")
    if not isinstance(version, str) or not re.fullmatch(r"\d+(?:\.\d+){1,2}", version):
        raise ValueError("Invalid TÜİK dataflow version")
    if type(year) is not int or not 1900 <= year <= 2100:
        raise ValueError("Invalid TÜİK observation year")
    endpoint = f"{jobs.SDMX_URL}/data/TR,{flow},{version}?" + urlencode({
        "startPeriod": year, "endPeriod": year, "format": "SDMX-CSV"
    })
    return flow, endpoint


def _parse_csv(body: bytes, year: int) -> list[dict[str, str]]:
    try:
        text = body.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text))
        if not reader.fieldnames or not {"TIME_PERIOD", "OBS_VALUE"}.issubset(reader.fieldnames):
            raise ValueError("SDMX-CSV missing TIME_PERIOD or OBS_VALUE")
        rows = [
            {str(key).strip(): (value or "").strip() for key, value in row.items() if key}
            for row in reader
            if row and any(value for value in row.values())
        ]
    except (UnicodeDecodeError, csv.Error) as exc:
        raise ValueError("Invalid TÜİK SDMX-CSV response") from exc
    if not rows or len(rows) > 250000:
        raise ValueError("TÜİK observation count is empty or exceeds 250000")
    if any(row.get("TIME_PERIOD", "").split("-", 1)[0] != str(year) for row in rows):
        raise ValueError("TÜİK response contains observations outside requested year")
    return rows


def capture(dataflow: dict, year: int, *, root: Path, monitor=None) -> Path:
    """Fetch an authentic SDMX-CSV response; preserve exact bytes on disk."""
    flow, endpoint = _check_target(dataflow, year)
    if monitor and monitor.should_stop():
        raise KeyboardInterrupt
    body = jobs._read(endpoint, token=jobs._token(monitor), limit=jobs.MAX_DATA_BYTES,
                      monitor=monitor)
    rows = _parse_csv(body, year)
    digest = hashlib.sha256(body).hexdigest()
    # Dataset/year/response digest ensures a new source revision gets a new archive.
    archive = Path(root) / flow / str(dataflow["version"]) / str(year) / digest
    if archive.exists():
        if not (archive / "body.csv").is_file() or not (archive / "receipt.json").is_file():
            raise ValueError("Existing TÜİK archive is incomplete; operator review required")
        if hashlib.sha256((archive / "body.csv").read_bytes()).hexdigest() != digest:
            raise ValueError("Existing TÜİK archive checksum mismatch")
        return archive
    archive.mkdir(parents=True, exist_ok=False)
    (archive / "body.csv").write_bytes(body)
    receipt = {
        "source_system": "tuik_sdmx",
        "dataflow_id": flow,
        "dataflow_version": dataflow["version"],
        "year": year,
        "url": endpoint,
        "method": "GET",
        "http_status": 200,
        "captured_at": datetime.now(timezone.utc).isoformat(),
        "sha256": digest,
        "records": len(rows),
    }
    (archive / "receipt.json").write_text(encode_json(receipt), encoding="utf-8")
    return archive


def publish(archive: Path, *, ledger: Ledger, client: RawWriteClient, monitor=None) -> dict:
    """Verify full archive first, then send single-row API INSERTs with checkpoints."""
    archive = Path(archive).resolve()
    receipt = json.loads((archive / "receipt.json").read_text(encoding="utf-8"))
    body = (archive / "body.csv").read_bytes()
    digest = hashlib.sha256(body).hexdigest()
    flow = receipt.get("dataflow_id")
    version = receipt.get("dataflow_version")
    year = receipt.get("year")
    _, expected_url = _check_target({"id": flow, "version": version}, year)
    if (receipt.get("source_system") != "tuik_sdmx"
            or receipt.get("url") != expected_url
            or receipt.get("method") != "GET"
            or receipt.get("http_status") != 200
            or receipt.get("sha256") != digest):
        raise ValueError("Invalid or modified TÜİK archive receipt")
    captured = receipt.get("captured_at")
    if not isinstance(captured, str) or datetime.fromisoformat(
            captured.replace("Z", "+00:00")).tzinfo is None:
        raise ValueError("Missing timezone-aware capture timestamp")
    rows = _parse_csv(body, year)
    if receipt.get("records") != len(rows):
        raise ValueError("Archived TÜİK row count mismatch")

    # Stable across repeated publication attempts of the same archive.
    identity = f"tuik_sdmx/{flow}/{version}/{year}/{digest}"
    run = ledger.execute(identity + "/run", "ingestion_runs", {
        "source_system": "tuik_sdmx",
        "scraper_version": "tuik-sdmx-raw-api-v1",
        "details": {"dataflow_id": flow, "dataflow_version": version, "year": year,
                    "source_sha256": digest, "normalization": "raw_only"},
    }, client)
    run_id = run["ingestion_run_id"]
    # The API accepts JSONB, not CSV bytes. Preserve the verbatim CSV text,
    # alongside format metadata, exactly as the former direct-DB writer did.
    response = ledger.execute(identity + "/response", "api_responses", {
        "ingestion_run_id": run_id,
        "endpoint": expected_url,
        "method": "GET",
        "captured_at": captured,
        "http_status": 200,
        "source_hash_sha256": digest,
        "source_path": str(archive / "body.csv"),
        "payload": {"format": "SDMX-CSV", "dataflow": flow,
                    "version": version, "year": year,
                    "body": body.decode("utf-8-sig")},
    }, client)
    response_id = response["api_response_id"]
    for index, record in enumerate(rows):
        if monitor and index % 100 == 0:
            if monitor.should_stop():
                raise KeyboardInterrupt
            monitor.progress(index, len(rows), "TÜİK: RAW API aktarımı")
        record_hash = hashlib.sha256(encode_json(record).encode("utf-8")).hexdigest()
        ledger.execute(f"{identity}/record/{index}", "source_records", {
            "api_response_id": response_id,
            "source_entity": f"tuik_{flow.lower()}",
            "source_array_index": index,
            "record": record,
            "record_hash_sha256": record_hash,
        }, client)
        if monitor and index % 100 == 0:
            monitor.records(100 if index + 100 <= len(rows) else len(rows) - index)
    if monitor:
        monitor.progress(len(rows), len(rows), "TÜİK: RAW API tamamlandı")
    return {
        "source": "tuik_sdmx", "dataflow_id": flow, "year": year,
        "run_id": run_id, "response_id": response_id,
        "records": len(rows), "normalization": "raw_only",
        "remote_run_status": "running", "local_publication": "complete",
    }


def run(dataflow: dict, year: int, *, archive_only=False,
        root: Path | str | None = None, monitor=None) -> dict:
    """Do not start source downloads if RAW API configuration is absent."""
    if not archive_only:
        base = os.environ.get("DATA_API_BASE_URL")
        key = os.environ.get("DB_WRITE_API_KEY")
        client = RawWriteClient(base_url=base, api_key=key)
        client.close()
    archive = capture(dataflow, year, root=Path(root) if root is not None else PROJECT_ROOT / "outputs/tuik_sdmx_raw_api", monitor=monitor)
    if archive_only:
        return {"source": "tuik_sdmx", "archive": str(archive),
                "status": "archived_only"}
    ledger = Ledger(PROJECT_ROOT / "outputs/data_api/checkpoint.sqlite3")
    client = RawWriteClient()
    try:
        result = publish(archive, ledger=ledger, client=client, monitor=monitor)
        return {**result, "checkpoint": ledger.stats()}
    finally:
        client.close()
        ledger.close()
