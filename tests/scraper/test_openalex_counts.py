"""Synthetic OpenAlex grouped responses exercised through the existing collector."""
from contextlib import redirect_stdout
from datetime import date
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from scraper.data_api import cli, collect


class Response:
    status_code = 200

    def __init__(self, payload):
        self.payload = payload

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def iter_content(self, size):
        yield json.dumps(self.payload).encode()


class OpenAlexSession:
    def __init__(self, counts):
        self.counts = counts
        self.requests = []

    def get(self, url, *, headers, timeout, allow_redirects, stream):
        parts = urlsplit(url)
        query = parse_qs(parts.query)
        assert (parts.scheme, parts.netloc, parts.path) == ('https', 'api.openalex.org', '/works')
        assert query['group_by'] == ['publication_year']
        assert query['corpus'] == ['all'] and 'cursor' not in query and 'api_key' not in query
        parts = query['filter'][0].split(',')
        assert parts[1:] == ['publication_year:2023|2024', 'to_publication_date:2024-11-30']
        ids = parts[0].removeprefix('institutions.id:')
        self.requests.append((ids, headers))
        return Response(self.counts[ids])

    def close(self):
        pass


def grouped(**years):
    groups = [{'key': year.removeprefix('y'), 'count': count} for year, count in years.items()]
    return {'meta': {'count': sum(years.values()), 'groups_count': len(groups)},
            'group_by': groups}


class OpenAlexCountTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.scope = self.root / 'scope.csv'
        self.out = self.root / 'new-run'
        self.scope.write_text('university_id,il_plaka,openalex_id\n'
                              '101,6,I10\n102,6,https://openalex.org/I20\n'
                              '103,6,\n104,75,I30\n', encoding='utf-8')
        self.opts = {'from_year': 2023, 'to_year': 2024, 'as_of': date(2024, 11, 30)}
        self.session = OpenAlexSession({'I10': grouped(y2024=3),
                                        'I20': grouped(y2023=1, y2024=2),
                                        'I30': grouped(),
                                        'I10|I20': grouped(y2023=1, y2024=4)})

    def test_collects_union_once_and_distinguishes_zero_from_missing(self):
        result = collect.collect_openalex_counts(self.scope, self.out, api_key='fixture-key',
                                                session=self.session, **self.opts)
        names = [ids for ids, _ in self.session.requests]
        self.assertCountEqual(names, ['I10', 'I20', 'I30', 'I10|I20'])
        self.assertTrue(all(h['Authorization'] == 'Bearer fixture-key' for _, h in self.session.requests))
        universities = {(r['university_id'], r['year']): r for r in result['university_year_counts']}
        provinces = {(r['il_plaka'], r['year']): r for r in result['province_year_counts']}
        self.assertEqual(universities[101, 2023]['value'], 0)
        self.assertIsNone(universities[103, 2024]['value'])
        self.assertEqual(universities[101, 2024]['period_status'], 'YEAR_TO_DATE')
        self.assertIsNone(provinces[6, 2024]['value'])
        self.assertEqual(provinces[6, 2024]['observed_lower_bound'], 4)
        self.assertEqual(provinces[6, 2024]['coverage_status'], 'PARTIAL_COVERAGE')
        self.assertEqual(provinces[75, 2024]['value'], 0)
        self.assertEqual(universities[104, 2024]['source_reference'], provinces[75, 2024]['source_reference'])
        self.assertEqual(json.loads((self.out / 'counts.json').read_bytes()), result)
        for receipt in self.out.glob('openalex/*/receipt.json'):
            self.assertNotIn('fixture-key', receipt.read_text())
        with self.assertRaises(FileExistsError):
            collect.collect_openalex_counts(self.scope, self.out, session=self.session, **self.opts)
        self.assertEqual(len(self.session.requests), 4)

    def test_rejects_a_publication_list_before_archiving(self):
        self.session.counts['I10'] = {**grouped(y2024=3), 'results': [{'id': 'W1'}]}
        with self.assertRaises(ValueError):
            collect.collect_openalex_counts(self.scope, self.out, session=self.session, **self.opts)
        self.assertEqual(list(self.out.rglob('body.json')), [])
        self.assertFalse((self.out / 'counts.json').exists())

    def test_reuses_verified_query_bytes_and_accepts_an_empty_grouping(self):
        previous_scope = self.root / 'pilot.csv'
        previous_scope.write_text('university_id,il_plaka,openalex_id\n104,75,I30\n', encoding='utf-8')
        previous = self.root / 'pilot'
        self.session.counts['I30']['meta']['groups_count'] = None
        collect.collect_openalex_counts(previous_scope, previous, session=self.session, **self.opts)
        self.session.requests.clear()
        result = collect.collect_openalex_counts(self.scope, self.out, session=self.session,
                                                 reuse_from=(previous,), **self.opts)
        self.assertCountEqual([ids for ids, _ in self.session.requests], ['I10', 'I20', 'I10|I20'])
        row = next(row for row in result['university_year_counts'] if row['university_id'] == 104)
        reference = Path(row['source_reference'])
        self.assertEqual(row['value'], 0)
        for name in ('body.json', 'receipt.json'):
            self.assertEqual((self.out / reference.with_name(name)).read_bytes(),
                             (previous / reference.with_name(name)).read_bytes())

    def test_rejects_inconsistent_group_totals_without_returning_zero(self):
        response = grouped(y2024=3)
        response['meta']['count'] = 5
        self.session.counts['I10'] = response
        with self.assertRaises(ValueError):
            collect.collect_openalex_counts(self.scope, self.out, session=self.session, **self.opts)
        self.assertFalse((self.out / 'counts.json').exists())

    def test_rejects_duplicate_openalex_mapping_before_any_request(self):
        with self.scope.open('a', encoding='utf-8') as handle:
            handle.write('105,75,I10\n')
        with self.assertRaises(ValueError):
            collect.collect_openalex_counts(self.scope, self.out, session=self.session, **self.opts)
        self.assertEqual(self.session.requests, [])
        self.assertFalse(self.out.exists())

    def test_existing_cli_runs_count_mode_without_durable_write_client(self):
        output = io.StringIO()
        with patch.object(collect.requests, 'Session', return_value=self.session), \
                patch.object(cli, 'Ledger', side_effect=AssertionError('Unexpected RAW ledger')), \
                patch.object(cli, 'RawWriteClient', side_effect=AssertionError('Unexpected DB client')), \
                redirect_stdout(output):
            code = cli.main(['openalex-counts', '--scope', str(self.scope), '--output-dir', str(self.out),
                             '--from-year', '2023', '--to-year', '2024', '--as-of', '2024-11-30'])
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(output.getvalue())['query_count'], 4)
        self.assertTrue((self.out / 'counts.json').is_file())
