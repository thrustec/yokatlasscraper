"""Pre-download decision shared by the scheduled panel bots."""
from __future__ import annotations

from email.utils import parsedate_to_datetime
import re

import psycopg


SKIPPED_UNCHANGED = 'skipped_unchanged'
UNCHANGED_MESSAGE = 'Veri değişmedi, indirme atlandı.'


def scheduled(monitor):
    run_id = getattr(monitor, 'run_id', None)
    if type(run_id) is not int or not monitor.connected or monitor.retry_requests:
        return False
    try:
        row = monitor._exec('SELECT trigger FROM ops.runs WHERE run_id=%s', (run_id,)).fetchone()
    except psycopg.Error:
        return False
    return bool(row and row['trigger'] == 'schedule')


def http_revision(headers, *, allow_last_modified=False):
    etag = headers.get('ETag', '')
    if re.fullmatch(r'"[\x21\x23-\x7e\x80-\xff]*"', etag):
        return {'etag': etag}
    if not allow_last_modified or headers.get('Content-Encoding', 'identity').lower() != 'identity':
        return None
    length = headers.get('Content-Length', '')
    if not length.isascii() or not length.isdecimal() or length.lstrip('0') == '':
        return None
    try:
        modified = parsedate_to_datetime(headers.get('Last-Modified', ''))
        date = parsedate_to_datetime(headers.get('Date', ''))
        if modified.utcoffset() is None or date.utcoffset() is None or (date - modified).total_seconds() < 60:
            return None
    except (ValueError, TypeError, OverflowError):
        return None
    return {'last_modified': modified.isoformat(), 'content_length': length}


def should_skip(monitor, scope, previous=None, probe=None, *, verify_database=None, reason=None,
                skip_message=UNCHANGED_MESSAGE):
    """Compare source metadata with a stored revision and require database evidence."""
    if monitor.should_stop():
        raise KeyboardInterrupt
    current = probe() if previous else None
    if monitor.should_stop():
        raise KeyboardInterrupt
    if current and previous == current:
        verified = verify_database is None or verify_database()
        if monitor.should_stop():
            raise KeyboardInterrupt
        if verified:
            monitor.summary(**{f'{scope} güncellik': SKIPPED_UNCHANGED})
            monitor.log(f'{scope}: {skip_message}')
            return True
        reason = 'Aynı sürümün tamamlanmış aktarımı DB’de doğrulanamadı'
    elif current:
        reason = 'Kaynak sürümü değişti'
    elif not reason:
        reason = 'Kaynak sürümü karşılaştırılamadı'
    monitor.log(f'{scope}: {reason}. Veri çekimine devam ediliyor.')
    return False
