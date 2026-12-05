-- Reversible with DROP FUNCTION raw.publish_yokatlas_v2(text, jsonb).
-- Keep the generic RAW writer insert-only. Only this function can change its own runs.
CREATE OR REPLACE FUNCTION raw.publish_yokatlas_v2(action text, data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    run raw.ingestion_runs%ROWTYPE;
    snapshot text := data->>'snapshot_id';
    attempt text := data->>'attempt';
    manifest jsonb := data->'manifest';
    pages jsonb;
    page_info jsonb;
    entity text := data->>'entity';
    score text := data->>'score_type';
    page integer := (data->>'page_number')::integer;
    source_endpoint text;
    verb text;
    coordinate text;
    body text := data->>'body';
    payload jsonb;
    rows jsonb;
    hashes jsonb := data->'record_hashes';
    digest text;
    response raw.api_responses%ROWTYPE;
    response_id bigint;
    written integer;
    inserted boolean;
    canonical_hash boolean;
    result jsonb;
BEGIN
    IF snapshot IS NULL OR snapshot !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$'
        OR attempt IS NULL OR attempt !~ '^[0-9a-f]{32}$' THEN
        RAISE EXCEPTION 'Invalid YÖK snapshot or attempt' USING ERRCODE = '22023';
    END IF;

    -- Serialize same-snapshot starts (including the first INSERT) and page state changes.
    PERFORM pg_advisory_xact_lock(hashtext('raw.publish_yokatlas_v2'), hashtext(snapshot));
    SELECT * INTO run FROM raw.ingestion_runs
    WHERE source_system = 'yokatlas' AND scraper_version LIKE '%-api-v2'
        AND details ? 'manifest' AND details ? 'pages'
        AND details->>'snapshot_id' = snapshot
    FOR UPDATE;

    IF action = 'start' THEN
        IF jsonb_typeof(manifest) IS DISTINCT FROM 'object' OR manifest = '{}'::jsonb
            OR (data->>'requested_year' IS NOT NULL AND data->>'requested_year' !~ '^[1-9][0-9]{3}$') THEN
            RAISE EXCEPTION 'Invalid YÖK snapshot manifest' USING ERRCODE = '22023';
        END IF;
        IF run.ingestion_run_id IS NULL THEN
            INSERT INTO raw.ingestion_runs (source_system, scraper_version, details)
            VALUES ('yokatlas', 'yokatlas-api-v2', jsonb_build_object(
                'snapshot_id', snapshot, 'requested_year', data->'requested_year',
                'admin_run_id', data->'admin_run_id', 'manifest', manifest,
                'pages', '{}'::jsonb, 'observed_response_ids', '[]'::jsonb,
                'attempt', attempt, 'last_progress_at', clock_timestamp()
            ))
            RETURNING * INTO run;
        ELSIF run.details->'manifest' IS DISTINCT FROM manifest
            OR run.details->>'requested_year' IS DISTINCT FROM data->>'requested_year' THEN
            RAISE EXCEPTION 'YÖK snapshot differs from its recorded manifest' USING ERRCODE = '23505';
        ELSIF run.status <> 'completed' AND run.details->>'attempt' IS DISTINCT FROM attempt THEN
            IF run.status = 'running'
                AND (run.details->>'last_progress_at')::timestamptz > clock_timestamp() - interval '2 minutes' THEN
                RAISE EXCEPTION 'YÖK snapshot is already being published' USING ERRCODE = '23505';
            END IF;
            UPDATE raw.ingestion_runs SET status = 'running', completed_at = NULL,
                details = details || jsonb_build_object(
                    'attempt', attempt, 'admin_run_id', data->'admin_run_id',
                    'last_progress_at', clock_timestamp()
                )
            WHERE ingestion_run_id = run.ingestion_run_id RETURNING * INTO run;
        END IF;
        RETURN jsonb_build_object('run_id', run.ingestion_run_id, 'status', run.status,
                                  'pages', run.details->'pages');
    END IF;

    IF run.ingestion_run_id IS NULL OR run.details->>'attempt' IS DISTINCT FROM attempt THEN
        RAISE EXCEPTION 'YÖK publication attempt does not own the run' USING ERRCODE = '23505';
    END IF;

    pages := run.details->'pages';
    IF action = 'page' THEN
        source_endpoint := CASE entity
            WHEN 'universities' THEN '/api/tercih-kilavuz/universiteler'
            WHEN 'program_groups' THEN '/api/tercih-kilavuz/universite-programlar'
            WHEN 'cities' THEN '/api/tercih-kilavuz/universite-iller'
            WHEN 'programs' THEN '/api/tercih-kilavuz/search'
            WHEN 'net_results' THEN '/api/netler/search'
        END;
        verb := CASE WHEN entity IN ('programs', 'net_results') THEN 'POST' ELSE 'GET' END;
        IF source_endpoint IS NULL OR body IS NULL OR data->>'captured_at' IS NULL
            OR (verb = 'POST' AND (score IS NULL OR score NOT IN ('SAY', 'EA', 'SÖZ', 'DİL', 'TYT')
                                   OR page IS NULL OR page < 0))
            OR (verb = 'GET' AND (score IS NOT NULL OR page IS NOT NULL)) THEN
            RAISE EXCEPTION 'Invalid YÖK archive page coordinate' USING ERRCODE = '22023';
        END IF;
        coordinate := entity || coalesce('/' || score || '/' || page, '');
        payload := body::jsonb;
        rows := CASE WHEN verb = 'GET' THEN payload ELSE payload->'content' END;
        IF jsonb_typeof(rows) IS DISTINCT FROM 'array' OR jsonb_typeof(hashes) IS DISTINCT FROM 'array' THEN
            RAISE EXCEPTION 'Invalid YÖK archive page rows' USING ERRCODE = '22023';
        END IF;
        digest := encode(sha256(convert_to(body, 'UTF8')), 'hex');
        IF (run.details->'manifest'->coordinate) IS DISTINCT FROM jsonb_build_array(digest, jsonb_array_length(rows))
            OR jsonb_array_length(rows) <> jsonb_array_length(hashes)
            OR EXISTS (SELECT 1 FROM jsonb_array_elements(rows) AS item WHERE jsonb_typeof(item) <> 'object')
            OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(hashes) AS item WHERE item IS NULL OR item !~ '^[0-9a-f]{64}$')
            OR (verb = 'POST' AND run.details->>'requested_year' IS NOT NULL
                AND EXISTS (SELECT 1 FROM jsonb_array_elements(rows) AS item
                            WHERE (item->>'yil')::numeric IS DISTINCT FROM (run.details->>'requested_year')::numeric)) THEN
            RAISE EXCEPTION 'YÖK page differs from its manifest' USING ERRCODE = '22023';
        END IF;
        page_info := pages->coordinate;
        IF page_info IS NOT NULL THEN
            RETURN page_info;
        END IF;
        IF run.status <> 'running' THEN
            RAISE EXCEPTION 'YÖK publication is closed' USING ERRCODE = '23505';
        END IF;

        INSERT INTO raw.api_responses (ingestion_run_id, endpoint, method, score_type,
            page_number, captured_at, source_hash_sha256, http_status, payload, source_path)
        VALUES (run.ingestion_run_id, source_endpoint, verb, score, page, (data->>'captured_at')::timestamptz,
                digest, 200, payload, data->>'source_path')
        ON CONFLICT DO NOTHING RETURNING api_response_id INTO response_id;
        inserted := response_id IS NOT NULL;
        IF NOT inserted THEN
            SELECT * INTO response FROM raw.api_responses AS existing
            WHERE existing.endpoint = source_endpoint AND coalesce(existing.score_type, '') = coalesce(score, '')
                AND coalesce(existing.page_number, -1) = coalesce(page, -1)
                AND existing.source_hash_sha256 = digest
            FOR UPDATE;
            response_id := response.api_response_id;
            SELECT source_system = 'yokatlas' AND scraper_version LIKE '%-api-v2'
                AND details ? 'manifest' AND details ? 'pages' INTO canonical_hash
            FROM raw.ingestion_runs WHERE ingestion_run_id = response.ingestion_run_id;
            IF response_id IS NULL OR response.payload IS DISTINCT FROM payload
                OR response.method IS DISTINCT FROM verb OR response.http_status IS DISTINCT FROM 200
                OR EXISTS (SELECT 1 FROM raw.source_records AS existing
                           WHERE existing.api_response_id = response_id AND
                           (existing.source_entity <> entity OR
                            existing.record IS DISTINCT FROM rows->existing.source_array_index OR
                            existing.record_hash_sha256 !~* '^[0-9a-f]{64}$' OR
                            (canonical_hash AND existing.record_hash_sha256 IS DISTINCT FROM
                             hashes->>existing.source_array_index))) THEN
                RAISE EXCEPTION 'Existing RAW page content differs from YÖK archive' USING ERRCODE = '23505';
            END IF;
        END IF;

        INSERT INTO raw.source_records (api_response_id, source_entity, source_array_index, record, record_hash_sha256)
        SELECT response_id, entity, position - 1, record, hashes->>((position - 1)::integer)
        FROM jsonb_array_elements(rows) WITH ORDINALITY AS items(record, position)
        ON CONFLICT (api_response_id, source_entity, source_array_index) DO NOTHING;
        GET DIAGNOSTICS written = ROW_COUNT;

        page_info := jsonb_build_object('response_id', response_id, 'records', jsonb_array_length(rows),
                                       'records_written', written, 'response_reused', NOT inserted);
        UPDATE raw.ingestion_runs SET details = details || jsonb_build_object(
            'pages', pages || jsonb_build_object(coordinate, page_info),
            'observed_response_ids', (details->'observed_response_ids') || to_jsonb(response_id),
            'last_progress_at', clock_timestamp()
        ) WHERE ingestion_run_id = run.ingestion_run_id;
        RETURN page_info;
    END IF;

    IF action NOT IN ('complete', 'failed', 'stopped') THEN
        RAISE EXCEPTION 'Unknown YÖK publication action' USING ERRCODE = '22023';
    END IF;
    IF action = 'complete' AND EXISTS (
        SELECT 1 FROM jsonb_object_keys(run.details->'manifest') AS expected(key)
        WHERE NOT pages ? expected.key
    ) THEN
        RAISE EXCEPTION 'YÖK snapshot has unpublished pages' USING ERRCODE = '23505';
    END IF;

    SELECT jsonb_build_object(
        'responses', count(*),
        'records', coalesce(sum((value->>'records')::bigint), 0),
        'records_written', coalesce(sum((value->>'records_written')::bigint), 0),
        'responses_reused', count(*) FILTER (WHERE (value->>'response_reused')::boolean)
    ) INTO result FROM jsonb_each(pages);
    IF run.status = 'running' THEN
        UPDATE raw.ingestion_runs SET
            status = CASE WHEN action = 'complete' THEN 'completed' ELSE action END,
            completed_at = clock_timestamp(), details = details || result
        WHERE ingestion_run_id = run.ingestion_run_id RETURNING * INTO run;
    END IF;
    RETURN result || jsonb_build_object('run_id', run.ingestion_run_id, 'status', run.status);
END;
$$;

REVOKE ALL ON FUNCTION raw.publish_yokatlas_v2(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION raw.publish_yokatlas_v2(text, jsonb) TO atlas_scraper;
