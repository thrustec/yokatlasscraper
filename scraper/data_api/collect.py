"""Optional HTTPS JSON acquisition for OpenAlex and TÜİK JSON endpoints.

No guessed endpoint URLs, transformations, credentials, or SDMX metadata.
"""
from __future__ import annotations

from collections import defaultdict
import csv
from datetime import date, datetime, timezone
import hashlib
from io import StringIO
import os
from pathlib import Path
import re
import secrets
import tempfile
import time
from urllib.parse import parse_qsl, urlencode, urlsplit

import requests

from .client import decode_json, encode_json


def atomic_bytes(path: Path, data: bytes):
    path.parent.mkdir(parents=True, exist_ok=True)
    name = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
            name = stream.name
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        if name and os.path.exists(name):
            os.unlink(name)


def collect_json(source, url, root, *, timeout=40, session=None, auth_token=None, validate=None):
    if source not in ('openalex', 'tuik'):
        raise ValueError('Source must be openalex or tuik')
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
        raise ValueError('A real source HTTPS URL is required')
    if source == 'openalex' and parsed.hostname != 'api.openalex.org':
        raise ValueError('OpenAlex source URL must be on api.openalex.org')
    if source == 'tuik' and not (parsed.hostname == 'tuik.gov.tr' or parsed.hostname.endswith('.tuik.gov.tr')):
        raise ValueError('TÜİK source URL must be on an official tuik.gov.tr host')
    if any(re.search(r'(token|secret|password|api.?key|auth)', k, flags=re.I)
           for k, _ in parse_qsl(parsed.query, keep_blank_values=True)):
        raise ValueError('Do not put source secrets in URL query parameters')
    if auth_token is not None and (not isinstance(auth_token, str) or not auth_token):
        raise ValueError('Bearer source token must be a nonempty string')
    if not isinstance(timeout, (int, float)) or not 0 < timeout <= 300:
        raise ValueError('Timeout must be in (0, 300] seconds')
    client = session or requests.Session()
    try:
        headers = {'Accept': 'application/json', 'User-Agent': 'YOKAtlasIntelligence/RAW-archiver'}
        if auth_token:
            headers['Authorization'] = 'Bearer ' + auth_token
        with client.get(url, headers=headers, timeout=timeout,
                        allow_redirects=False, stream=True) as response:
            if response.status_code != 200:
                raise RuntimeError(f'Source returned HTTP {response.status_code}; not archived')
            chunks, size = [], 0
            for chunk in response.iter_content(65536):
                size += len(chunk)
                if size > 32 * 1024 * 1024:
                    raise ValueError('JSON exceeds 32 MiB; use source-specific chunking')
                chunks.append(chunk)
            raw = b''.join(chunks)
            payload = decode_json(raw)
            if validate is not None:
                validate(payload)
    finally:
        if session is None:
            client.close()
    identifier = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S') + '-' + secrets.token_hex(5)
    folder = Path(root) / source / identifier
    atomic_bytes(folder / 'body.json', raw)
    receipt = {'source_system': source, 'url': url, 'method': 'GET',
               'captured_at': datetime.now(timezone.utc).isoformat(),
               'http_status': 200, 'sha256': hashlib.sha256(raw).hexdigest()}
    atomic_bytes(folder / 'receipt.json', encode_json(receipt).encode('utf-8'))
    return folder


OPENALEX_TYPES = ('works', 'authors', 'institutions', 'sources', 'topics', 'funders')


def crawl_openalex(entity_type, filter_expression, root, *, per_page=100, max_pages=5,
                   api_key=None, delay=1.0, publish=None):
    """Bounded, source-first OpenAlex cursor collector.

    ``publish`` is called for each fully verified archived page; if provided it
    may write via the durable ledger. Does not hide download or HTTP errors.
    Cursor paging after the first page requires a registered OpenAlex API key.
    """
    if entity_type not in OPENALEX_TYPES:
        raise ValueError('Unsupported OpenAlex collection')
    if not isinstance(filter_expression, str) or not filter_expression or len(filter_expression) > 1000:
        raise ValueError('Require an explicit bounded OpenAlex filter')
    if (type(per_page) is not int or not 1 <= per_page <= 100 or
            type(max_pages) is not int or not 1 <= max_pages <= 50 or
            not isinstance(delay, (float, int)) or not 0 <= delay <= 3600):
        raise ValueError('OpenAlex per-page/pages/delay out of range')
    if max_pages > 1 and not api_key:
        raise ValueError('OpenAlex cursor pagination requires OPENALEX_API_KEY')
    cursor = '*'
    output = []
    seen_cursors = set()
    for index in range(max_pages):
        if cursor in seen_cursors:
            raise ValueError('OpenAlex returned a repeated cursor; stopping')
        seen_cursors.add(cursor)
        url = 'https://api.openalex.org/' + entity_type + '?' + urlencode({
            'filter': filter_expression, 'per_page': per_page, 'cursor': cursor})
        archived = collect_json('openalex', url, root, auth_token=api_key)
        payload = decode_json((archived / 'body.json').read_bytes())
        if not (isinstance(payload, dict) and isinstance(payload.get('results'), list)
                and isinstance(payload.get('meta'), dict)
                and all(isinstance(v, dict) for v in payload['results'])):
            raise ValueError('Invalid OpenAlex paginated response')
        results = payload['results']
        if publish is not None:
            publish(archived, entity_type)
        output.append({'page': index+1, 'archive': str(archived), 'objects': len(results)})
        cursor = payload['meta'].get('next_cursor')
        if not results or cursor is None:
            break
        if not isinstance(cursor, str) or not cursor or len(cursor) > 8000:
            raise ValueError('OpenAlex returned an invalid next_cursor')
        if index + 1 < max_pages and delay:
            time.sleep(delay)
    return output


def _openalex_count_scope(raw):
    reader = csv.DictReader(StringIO(raw.decode('utf-8-sig'), newline=''))
    columns = {'university_id', 'il_plaka', 'openalex_id'}
    if not columns <= set(reader.fieldnames or ()):
        raise ValueError('Count scope requires university_id, il_plaka and openalex_id')

    universities = {}
    openalex_owners = {}
    for row in reader:
        if None in row or any(row[c] is None for c in columns):
            raise ValueError('Incomplete count scope row')
        university_id, province = (int(row[c]) for c in ('university_id', 'il_plaka'))
        identifier = row['openalex_id'].strip().removeprefix('https://openalex.org/')
        if university_id < 1 or not 1 <= province <= 81:
            raise ValueError('Invalid university ID or province')
        existing_province, identifiers = universities.setdefault(university_id, (province, set()))
        if province != existing_province or identifier in identifiers:
            raise ValueError('Conflicting province or duplicate university mapping')
        if identifier and (not re.fullmatch(r'I[1-9][0-9]*', identifier)
                           or openalex_owners.setdefault(identifier, university_id) != university_id):
            raise ValueError('Invalid OpenAlex institution ID or shared mapping across universities')
        identifiers.add(identifier)

    if not universities or any('' in ids and len(ids) > 1 for _, ids in universities.values()):
        raise ValueError('Count scope is empty or mixes missing and approved IDs for a university')
    return {key: (province, ids - {''}) for key, (province, ids) in universities.items()}


def _openalex_year_groups(payload, years):
    if not isinstance(payload, dict) or payload.get('results', []) != []:
        raise ValueError('Expected grouped OpenAlex counts without publication records')
    meta = payload.get('meta')
    groups = payload.get('group_by')
    if not isinstance(meta, dict) or not isinstance(groups, list):
        raise ValueError('Missing OpenAlex count groups or metadata')
    counts = {}
    for group in groups:
        if not isinstance(group, dict):
            raise ValueError('Invalid OpenAlex count group')
        year, count = str(group.get('key')), group.get('count')
        if year not in years or year in counts or type(count) is not int or count < 0:
            raise ValueError('Unexpected year, duplicate bucket or invalid OpenAlex count')
        counts[year] = count
    group_count = meta.get('groups_count')
    if (not ((type(group_count) is int and group_count == len(groups))
             or ('groups_count' in meta and group_count is None and not groups))
            or type(meta.get('count')) is not int or meta['count'] != sum(counts.values())):
        raise ValueError('Incomplete OpenAlex grouping or inconsistent count totals')
    return {year: counts.get(year, 0) for year in years}


def collect_openalex_counts(scope, root, *, from_year, to_year, as_of, api_key=None, session=None,
                            reuse_from=()):
    """Collect annual university and province work counts from a reviewed scope CSV.

    Use an empty openalex_id for an unresolved university or one row per approved ID.
    Count a province with one OR query so a shared work contributes only once.
    Reuse exact saved queries with their original response bytes and receipts.
    """
    if (type(as_of) is not date or type(from_year) is not int or type(to_year) is not int
            or not 1 <= from_year <= to_year <= as_of.year or to_year - from_year >= 100):
        raise ValueError('Require up to 100 reference years ending by the as-of year')
    years = {str(year): year for year in range(from_year, to_year + 1)}
    raw_scope = Path(scope).read_bytes()
    universities = _openalex_count_scope(raw_scope)
    provinces = defaultdict(list)
    for university_id, (province, identifiers) in sorted(universities.items()):
        provinces[province].append((university_id, identifiers))
    province_ids = {p: set().union(*(ids for _, ids in group)) for p, group in provinces.items()}
    if any(len(ids) > 100 for ids in province_ids.values()):
        raise ValueError('OpenAlex supports at most 100 institution IDs in a single province union')

    saved_queries = {}
    for previous_root in reuse_from:
        for receipt_path in sorted(Path(previous_root).glob('openalex/*/receipt.json')):
            receipt = decode_json(receipt_path.read_bytes())
            saved_queries.setdefault(receipt['url'], receipt_path)

    root = Path(root)
    root.mkdir(mode=0o700, parents=True)
    archive_by_ids = {}
    university_rows = []
    province_rows = []
    client = session or requests.Session()
    next_request_at = 0.0

    def query(ids):
        nonlocal next_request_at
        if not ids:
            return {}, None
        key = tuple(sorted(ids))
        if key not in archive_by_ids:
            institution_filter = '|'.join(key)
            year_filter = '|'.join(years)
            params = {
                'filter': f'institutions.id:{institution_filter},publication_year:{year_filter},'
                          f'to_publication_date:{as_of.isoformat()}',
                'group_by': 'publication_year', 'corpus': 'all', 'per_page': len(years),
            }
            url = 'https://api.openalex.org/works?' + urlencode(params)
            saved = saved_queries.get(url)
            if saved is None:
                time.sleep(max(next_request_at - time.monotonic(), 0))
                next_request_at = time.monotonic() + 0.2
                folder = collect_json('openalex', url, root, auth_token=api_key, session=client,
                                      validate=lambda payload: _openalex_year_groups(payload, years))
                body = folder / 'body.json'
                count = _openalex_year_groups(decode_json(body.read_bytes()), years)
            else:
                raw = saved.with_name('body.json').read_bytes()
                receipt_raw = saved.read_bytes()
                receipt = decode_json(receipt_raw)
                if (receipt['url'] != url or receipt['source_system'] != 'openalex'
                        or receipt['method'] != 'GET' or receipt['http_status'] != 200
                        or receipt['sha256'] != hashlib.sha256(raw).hexdigest()
                        or datetime.fromisoformat(receipt['captured_at']).utcoffset() is None):
                    raise ValueError('Invalid saved OpenAlex query receipt')
                count = _openalex_year_groups(decode_json(raw), years)
                body = root / 'openalex' / saved.parent.name / 'body.json'
                atomic_bytes(body, raw)
                atomic_bytes(body.with_name('receipt.json'), receipt_raw)
            archive_by_ids[key] = count, body.relative_to(root).as_posix()
        return archive_by_ids[key]

    def period(year):
        return 'YEAR_TO_DATE' if year == as_of.year and as_of != date(year, 12, 31) else 'FULL_YEAR'

    try:
        for university_id, (province, identifiers) in sorted(universities.items()):
            counts, source = query(identifiers)
            university_rows.extend({
                'university_id': university_id, 'il_plaka': province, 'year': year,
                'value': counts.get(label), 'coverage_status': 'COMPLETE' if source else 'NO_MATCH',
                'period_status': period(year), 'source_reference': source,
            } for label, year in years.items())
        for province, group in sorted(provinces.items()):
            counts, source = query(province_ids[province])
            covered = sum(bool(ids) for _, ids in group)
            complete = covered == len(group)
            status = 'COMPLETE' if complete else 'PARTIAL_COVERAGE'
            province_rows.extend({
                'il_plaka': province, 'year': year, 'value': counts.get(label) if complete else None,
                'observed_lower_bound': counts.get(label) if not complete else None,
                'target_institutions': len(group), 'covered_institutions': covered,
                'coverage_status': status, 'period_status': period(year), 'source_reference': source,
            } for label, year in years.items())
    finally:
        if session is None:
            client.close()

    result = {
        'metric_key': 'openalex_indexed_works_distinct', 'as_of': as_of.isoformat(), 'corpus': 'all',
        'province_method': 'INSTITUTION_HOME_PROVINCE',
        'input_scope_sha256': hashlib.sha256(raw_scope).hexdigest(),
        'query_count': len(archive_by_ids), 'university_year_counts': university_rows,
        'province_year_counts': province_rows,
    }
    atomic_bytes(root / 'counts.json', (encode_json(result) + '\n').encode('utf-8'))
    return result
