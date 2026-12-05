"""YÖK Atlas RAW panel integration with the real collector and a fake source."""
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from scraper import bot, freshness, report_bot
from scraper.data_api import panel
from test_bot import FakeAPI, options


class RawPanelTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.state = self.root / '2026/state.json'
        self.source = FakeAPI(options())
        self.monitor = Mock(should_stop=Mock(return_value=False), retry_requests=[])
        self.enterContext(patch.object(panel, '_relative_root', return_value=self.root))
        self.health = self.enterContext(patch.object(panel, '_check_api'))
        self.writer = self.enterContext(patch.object(panel, 'RawWriteClient'))
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.enterContext(patch.object(bot.requests.Session, 'request', side_effect=self.source_request))

    def source_request(self, method, url, *, json, **kwargs):
        body = self.source.fetch(method, url.removeprefix(bot.BASE_URL), json)
        return SimpleNamespace(status_code=200, headers={'Content-Type': 'application/json'}, content=body)

    def test_archive_only_reports_source_requests_without_writing_database_rows(self):
        result = panel.run('yokatlas', {'yil': 2026, 'sadece_arsiv': True}, monitor=self.monitor)
        self.assertEqual(result['status'], 'archived_only')
        self.assertTrue(Path(result['archives'][0]).is_dir())
        self.assertEqual(self.monitor.request_ok.call_count, len(self.source.calls))
        self.assertGreater(self.monitor.request_ok.call_count, 0)
        self.monitor.request_failed.assert_not_called()
        self.monitor.records.assert_not_called()
        self.monitor.summary.assert_called_with(**{'RAW durumu': 'Sadece arşiv'})
        self.assertNotIn('pending_publication', bot.read_json(self.state))
        self.health.assert_not_called()
        self.writer.assert_not_called()

    def test_interrupted_raw_publication_resumes_same_snapshot_without_new_download(self):
        settings = {'yil': 2026}
        completed = {'run_id': 42, 'remote_run_status': 'completed', 'responses': 8, 'records': 123}
        with patch.object(panel, 'publish_yokatlas', side_effect=[KeyboardInterrupt, completed]) as publish:
            with self.assertRaises(KeyboardInterrupt):
                panel.run('yokatlas', settings, monitor=self.monitor)
            pending = bot.read_json(self.state)['pending_publication']
            self.source.calls.clear()
            result = panel.run('yokatlas', settings, monitor=self.monitor)
        self.assertEqual(result, completed)
        self.assertEqual(self.source.calls, [])
        snapshot = self.root / '2026/snapshots' / pending
        self.assertEqual([call.args[0] for call in publish.call_args_list], [snapshot, snapshot])
        publish.assert_called_with(snapshot, self.writer.return_value, monitor=self.monitor)
        self.writer.return_value.close.assert_called()
        self.monitor.summary.assert_called_with(**{'RAW durumu': 'Tamamlandı', 'Doğrulanan kayıt': 123})
        self.assertNotIn('pending_publication', bot.read_json(self.state))

    def test_running_raw_run_cannot_be_reported_as_complete(self):
        with patch.object(panel, 'publish_yokatlas', return_value={'remote_run_status': 'running'}):
            with self.assertRaisesRegex(RuntimeError, 'did not complete'):
                panel.run('yokatlas', {'yil': 2026}, monitor=self.monitor)
        self.assertIn('pending_publication', bot.read_json(self.state))
        self.assertFalse(any('RAW durumu' in call.kwargs for call in self.monitor.summary.call_args_list))

    def test_scheduled_yokatlas_skips_after_matching_catalog_year_and_verified_db(self):
        settings = {'yil': 2026}
        self.monitor.run_id = 22
        self.monitor._exec.side_effect = lambda sql, params: Mock(
            fetchone=Mock(return_value={'trigger': 'schedule'} if 'ops.runs' in sql else {'exists': 1}))
        completed = {'run_id': 42, 'remote_run_status': 'completed', 'responses': 4, 'records': 6}
        with patch.object(panel, 'publish_yokatlas', return_value=completed) as publish:
            panel.run('yokatlas', settings, monitor=self.monitor)
            # A previously deployed runner saved the last archive under this older key.
            state = bot.read_json(self.state)
            state.pop('last_published_snapshot')
            bot.dump(self.state, state)
            self.source.calls.clear()
            result = panel.run('yokatlas', settings, monitor=self.monitor)
        self.assertEqual(result['status'], freshness.SKIPPED_UNCHANGED)
        self.assertEqual(result['snapshot_id'], state['last_snapshot'])
        self.assertEqual(self.source.calls, [(bot.CATALOG_YEAR_ENDPOINT, None, None)])
        self.assertEqual(self.monitor._exec.call_args.args[1],
                         ('%-api-v2', 'snapshot_id', state['last_snapshot'], True, 2026, 4, 6))
        self.assertEqual(bot.read_json(self.state), state)
        publish.assert_called_once()

    def test_scheduled_yokatlas_collects_once_when_catalog_year_changes(self):
        self.monitor.run_id = 22
        self.monitor._exec.return_value.fetchone.return_value = {'trigger': 'schedule'}
        completed = {'run_id': 42, 'remote_run_status': 'completed', 'responses': 13, 'records': 9}
        with patch.object(panel, 'publish_yokatlas', return_value=completed) as publish:
            panel.run('yokatlas', {}, monitor=self.monitor)
            self.source.calls.clear()
            self.monitor._exec.reset_mock()
            for program in self.source.programs:
                program['yil'] = 2027
            panel.run('yokatlas', {}, monitor=self.monitor)
        self.assertEqual(self.source.calls.count((bot.CATALOG_YEAR_ENDPOINT, None, None)), 1)
        self.assertGreater(len(self.source.calls), 1)
        self.monitor._exec.assert_called_once_with('SELECT trigger FROM ops.runs WHERE run_id=%s', (22,))
        self.assertEqual(publish.call_count, 2)

    def test_raw_report_panel_skips_source_when_existing_document_is_verified(self):
        report_id = 'urap-tr-2025-2026'
        report_root = self.root / 'outputs/urap_bot' / report_id
        revision = {'etag': '"report-v1"'}
        bot.dump(report_root / 'latest.json', {'source_sha256': 'a' * 64, 'source_revision': revision,
                                             'source_url': report_bot.REPORTS[report_id]['url']})
        self.monitor.run_id = 22
        self.monitor._exec.return_value.fetchone.return_value = {'trigger': 'schedule'}
        existing = {'report_id': report_id, 'document_id': 7}
        with patch.object(report_bot, 'ROOT', self.root.resolve()), \
                patch.object(report_bot, '_probe_report_revision', return_value=revision), \
                patch.object(panel, '_published_report_if_identical', return_value=existing), \
                patch.object(report_bot, 'download_pdf') as download:
            result = panel.run('urap', {'rapor': report_id}, monitor=self.monitor)
        self.assertEqual(result['reports'], [existing])
        download.assert_not_called()
        self.writer.assert_not_called()

    def test_yokatlas_main_links_only_the_publisher_ingestion_run(self):
        ops_write = Mock()

        class FakeBot:
            settings = {'yil': 2026}
            connected = True
            run_id = 28
            _exec = ops_write

            @classmethod
            def from_env(cls):
                return cls()

            def __enter__(self):
                self._open_ingestion_run()
                return self

            def __exit__(self, *args):
                self._close_ingestion_run('completed')

        def link(source, settings, *, monitor):
            self.assertEqual(source, 'yokatlas')
            monitor.link_ingestion_run(42)
            self.assertEqual(monitor.ingestion_run_id, 42)

        with patch.dict(sys.modules, {'botkit': SimpleNamespace(Bot=FakeBot)}), \
                patch.object(panel.logging, 'basicConfig'), patch.object(panel, 'run', side_effect=link):
            self.assertEqual(panel.main(['yokatlas']), 0)
        ops_write.assert_called_once_with('UPDATE ops.runs SET ingestion_run_id=%s WHERE run_id=%s', (42, 28))
