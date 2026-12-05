"""Admin panel entry point for the existing RAW API bot workflow.

Usage after API health and environment are configured:
    python -m scraper.data_api.panel yokatlas
    python -m scraper.data_api.panel sege
    python -m scraper.data_api.panel urap

No old direct-to-PostgreSQL importer is invoked.
"""
from __future__ import annotations

import argparse
import logging
import math
import os
from pathlib import Path
import sys
import time
from types import SimpleNamespace

import requests

from scraper import bot as collector
from scraper.freshness import SKIPPED_UNCHANGED

from .client import RawWriteClient, RejectedWrite, encode_json
from .cli import run_report_collector
from .ledger import Ledger
from .publish import publish_report, publish_yokatlas


class PanelSettingsError(ValueError):
    pass


def _check_api(base_url: str, key: str) -> None:
    """Fail before collecting anything if the configured API is not ready."""
    # Reuse the write client's URL validation, without sending a write.
    client = RawWriteClient(base_url=base_url, api_key=key)
    client.close()
    url = base_url.rstrip('/') + '/status'
    # No redirects: the key is not sent on this unauthenticated status request.
    response = requests.get(url, timeout=5, allow_redirects=False)
    response.raise_for_status()
    body = response.json()
    if not isinstance(body, dict) or body.get('status') != 'ok' or body.get('database') != 'connected':
        raise RuntimeError('RAW API is not ready (status/database).')


def _relative_root(raw: object, default: str) -> Path:
    value = raw if raw is not None else default
    if not isinstance(value, str) or not value:
        raise PanelSettingsError('Arşiv dizini boş olmayan bir göreli yol olmalı.')
    path = Path(value)
    if path.is_absolute() or '..' in path.parts:
        raise PanelSettingsError('Arşiv dizini proje içinde olmalı.')
    return path.resolve()


def _published_report_if_identical(archive: Path):
    """Read-only check for legacy RAW documents; never infer success from HTTP 409.

    This bridge runs inside the admin runner, which already has adminpanel.db.
    Only writes for genuinely new reports use the RAW HTTP client.
    """
    from adminpanel import db
    from scraper.report_bot import read_archive
    from scraper.report_parsers import REPORTS

    # read_archive checks the PDF, extraction, manifest, and SHA-256 receipts.
    import json
    receipt = json.loads((archive / 'manifest.json').read_text(encoding='utf-8'))
    report_id = receipt['report_id']
    if report_id not in REPORTS:
        raise ValueError('Unknown report')
    meta, extraction = read_archive(archive, report_id)
    spec = REPORTS[report_id]
    existing = db.all("""
        SELECT d.document_id, d.ingestion_run_id, d.payload,
               d.source_sha256, d.extracted_sha256, d.parser_version,
               d.source_url, d.edition
        FROM raw.report_documents d
        WHERE d.source_system = %s AND d.report_id = %s
          AND d.source_sha256 = %s
    """, (spec['bot'], report_id, meta['source_sha256']))
    if not existing:
        return None
    if len(existing) != 1:
        raise RuntimeError('Multiple matching RAW report documents; operator review required')
    row = existing[0]
    if (row['payload'] != extraction
            or row['extracted_sha256'] != meta['extracted_sha256']
            or row['parser_version'] != meta['parser_version']
            or row['source_url'] != meta['source_url']
            or row['edition'] != spec['edition']):
        raise RuntimeError('RAW report identity exists but content differs; operator review required')
    return {
        'source': spec['bot'], 'report_id': report_id,
        'run_id': row['ingestion_run_id'], 'document_id': row['document_id'],
        'local_publication': 'already_present_verified',
        'remote_run_status': 'existing',
    }


def _run_yokatlas(settings, archive_only, base, key, monitor):
    root = _relative_root(settings.get('arsiv_dizini'), 'outputs/yokatlas_bot')
    try:
        max_requests = int(settings.get('azami_istek', 5000))
        page_size = int(settings.get('sayfa_boyutu', 100))
        delay = float(settings.get('bekleme_saniye', 2))
        year = settings.get('yil')
        year = None if year == '' else year
        selected_root = collector.archive_root(root, year)
    except (TypeError, ValueError, OverflowError):
        raise PanelSettingsError('Yıl ve istek ayarları sayısal olmalı. Yılı dört basamaklı girin.') from None
    if not 1 <= page_size <= 100 or not math.isfinite(delay) or delay < 1 or max_requests < 1:
        raise PanelSettingsError('Sayfa boyutu 1–100, bekleme en az 1 saniye ve istek sınırı pozitif olmalı.')

    if monitor:
        monitor.log(f'YÖK Atlas: yıl {year if year is not None else "tümü"}, '
                    f'sayfa boyutu {page_size}, bekleme {delay:g} sn.')
        monitor.progress(0, None, 'YÖK Atlas arşivi hazırlanıyor')
    if not archive_only:
        _check_api(base, key)

    state_path = selected_root / 'state.json'
    with collector.process_lock(root):
        started = time.monotonic()
        state = collector.read_json(state_path) if state_path.exists() else {}
        pending = None if archive_only else state.get('pending_publication')
        if pending is None:
            manifest = collector.cycle(selected_root, SimpleNamespace(bot=monitor, archive_only=True,
                count_archived_records=False, pending_publication=not archive_only, year=year,
                page_size=page_size, delay=delay, max_requests=max_requests, timeout=30, retries=3,
                interval=86400))
            if manifest.get('status') == SKIPPED_UNCHANGED:
                return {'source': 'yokatlas', **manifest}
            snapshot = selected_root / 'snapshots' / manifest['snapshot_id']
        else:
            if not isinstance(pending, str) or not pending or Path(pending).name != pending or pending in ('.', '..'):
                raise ValueError('Invalid pending snapshot name in state.json')
            snapshot = selected_root / 'snapshots' / pending
            manifest = collector.read_json(snapshot / 'manifest.json')
            if manifest.get('snapshot_id') != pending or manifest.get('requested_year') != year:
                raise ValueError('Pending snapshot does not match the archive state')
            if monitor:
                monitor.log(f'Bekleyen RAW aktarımı sürdürülüyor. Arşiv {pending}.')

        partitions = manifest['partitions']
        archived = sum(part['rows'] for part in partitions.values())
        if monitor:
            catalog_year = manifest.get('parameters', {}).get('catalog_year', {}).get('value')
            monitor.summary(**{'Seçilen yıl': year if year is not None else 'Tümü',
                'Katalog yılı': catalog_year,
                'Program kaydı': sum(part['rows'] for name, part in partitions.items() if name.startswith('programs/')),
                'Net kaydı': sum(part['rows'] for name, part in partitions.items() if name.startswith('net_results/')),
                'Arşivlenen kayıt': archived})
            monitor.log(f'Arşiv {snapshot.name} hazır. {archived} kayıt, {time.monotonic() - started:.1f} sn.')
        if archive_only:
            if monitor:
                monitor.summary(**{'RAW durumu': 'Sadece arşiv'})
                monitor.progress(1, 1, 'Arşivleme tamamlandı')
            return {'source': 'yokatlas', 'status': 'archived_only', 'archives': [str(snapshot)]}

        if monitor and monitor.should_stop():
            raise KeyboardInterrupt
        started = time.monotonic()
        client = RawWriteClient(base_url=base, api_key=key)
        try:
            if monitor:
                monitor.log(f'RAW aktarımı başladı. Arşiv {snapshot.name}.')
                monitor.progress(0, None, 'RAW aktarımı hazırlanıyor')
            result = publish_yokatlas(snapshot, client, monitor=monitor)
        finally:
            client.close()
        if result['remote_run_status'] != 'completed':
            raise RuntimeError('RAW ingestion run did not complete')
        state = collector.read_json(state_path)
        del state['pending_publication']
        state['last_published_snapshot'] = snapshot.name
        collector.dump(state_path, state)
        if monitor:
            monitor.summary(**{'RAW durumu': 'Tamamlandı', 'Doğrulanan kayıt': result['records']})
            monitor.log(f"RAW çalışması #{result['run_id']} tamamlandı. {result['responses']} yanıt, "
                        f"{result['records']} doğrulanan kayıt, {time.monotonic() - started:.1f} sn.")
        return result


def run(source: str, settings: dict, *, monitor=None):
    if not isinstance(settings, dict):
        raise PanelSettingsError('Bot ayarları bir JSON nesnesi olmalı.')
    base = os.getenv('DATA_API_BASE_URL', '').strip()
    key = os.getenv('DB_WRITE_API_KEY', '').strip()
    archive_only = settings.get('sadece_arsiv', False)
    if type(archive_only) is not bool:
        raise PanelSettingsError('Sadece arşiv ayarı true veya false olmalı.')

    if source == 'yokatlas':
        return _run_yokatlas(settings, archive_only, base, key, monitor)
    _check_api(base, key)
    if source not in ('sege', 'urap'):
        raise ValueError('Unsupported source')
    # The current API report collector does not implement custom directories,
    # local-PDF overrides or staging/core publication.
    if settings.get('arsiv_dizini') or settings.get('pdf_dosyasi') or settings.get('universite_eslemeleri'):
        raise ValueError('These report settings are not supported by the RAW API panel adapter')
    offline = settings.get('cevrimdisi', False)
    if type(offline) is not bool:
        raise ValueError('cevrimdisi must be a boolean')
    archives = run_report_collector(source, settings.get('rapor', 'tum'), offline, monitor=monitor,
                                    existing_report=None if archive_only else _published_report_if_identical)

    if archive_only:
        return {'source': source, 'status': 'archived_only',
                'archives': [str(path) for path in archives]}

    # Verify existing legacy documents before any API write. New documents
    # are still published exclusively through the RAW API.
    existing = [_published_report_if_identical(path) for path in archives]
    if all(item is not None for item in existing):
        return {'source': source, 'reports': existing,
                'status': 'already_present_verified'}

    ledger = Ledger(Path('outputs/data_api/checkpoint.sqlite3'))
    client = RawWriteClient(base_url=base, api_key=key)
    try:
        results = [
            item if item is not None else publish_report(path, ledger, client)
            for path, item in zip(archives, existing)
        ]
        return {'source': source, 'reports': results, 'checkpoint': ledger.stats()}
    finally:
        client.close()
        ledger.close()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', choices=['yokatlas', 'sege', 'urap'])
    args = parser.parse_args(argv)
    from botkit import Bot

    class YOKAtlasMonitor(Bot):
        # The RAW API owns the ingestion lifecycle. Botkit still owns panel telemetry.
        def _open_ingestion_run(self):
            pass

        def _close_ingestion_run(self, status):
            pass

        def link_ingestion_run(self, ingestion_run_id):
            if self.connected:
                self._exec('UPDATE ops.runs SET ingestion_run_id=%s WHERE run_id=%s',
                           (ingestion_run_id, self.run_id))
            self.ingestion_run_id = ingestion_run_id

    monitor_type = YOKAtlasMonitor if args.source == 'yokatlas' else Bot
    if args.source == 'yokatlas':
        logging.basicConfig(level=logging.INFO, format='%(levelname)s: %(message)s', stream=sys.stdout)
    try:
        with monitor_type.from_env() as monitor:
            if args.source == 'yokatlas':
                try:
                    run(args.source, monitor.settings, monitor=monitor)
                except RejectedWrite as exc:
                    monitor.error(f'RAW API yazımı reddetti (HTTP {exc.status}). Arşiv saklandı.')
                    raise SystemExit(3) from None
                except (PanelSettingsError, collector.AccessBlocked, collector.Paused, collector.SnapshotChanged) as exc:
                    monitor.error(str(exc))
                    raise SystemExit(3) from None
                except Exception as exc:
                    monitor.error(f'YÖK Atlas işlemi durdu ({type(exc).__name__}). '
                                  'Son aşamayı ve arşiv durumunu kontrol edin.')
                    raise SystemExit(3) from None
            else:
                result = run(args.source, monitor.settings, monitor=monitor)
                monitor.summary(**result)
                monitor.progress(1, 1, 'RAW API işlemi tamamlandı')
            print(encode_json({'source': args.source, 'status': 'ok'}), flush=True)
        return 0
    except SystemExit as exc:
        return exc.code
    except KeyboardInterrupt:
        print('WARNING: İşlem durduruldu. Arşiv ve ilerleme kaydı saklandı.', file=sys.stderr)
        return 130
    except Exception as exc:
        # Never include connection details or secrets in panel logs.
        print(f'ERROR: RAW API bot stopped ({type(exc).__name__}); check API status, settings and checkpoints.',
              file=sys.stderr)
        return 3


if __name__ == '__main__':
    raise SystemExit(main())
