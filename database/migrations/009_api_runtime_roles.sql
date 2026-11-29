-- Provision the API runtime roles on new databases and preserve existing role grants.
DO $$
DECLARE
    item record;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'atlas_scraper') THEN
        CREATE ROLE atlas_scraper LOGIN NOINHERIT;
        GRANT USAGE ON SCHEMA raw TO atlas_scraper;
        GRANT INSERT ON ALL TABLES IN SCHEMA raw TO atlas_scraper;
        GRANT USAGE ON ALL SEQUENCES IN SCHEMA raw TO atlas_scraper;

        FOR item IN
            SELECT c.relname, string_agg(quote_ident(a.attname), ', ' ORDER BY k.ordinality) AS keys
            FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            JOIN pg_index i ON i.indrelid = c.oid AND i.indisprimary
            CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(attnum, ordinality)
            JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.attnum
            WHERE n.nspname = 'raw' AND c.relkind IN ('r', 'p') AND k.ordinality <= i.indnkeyatts
            GROUP BY c.oid, c.relname
        LOOP
            EXECUTE format('GRANT SELECT (%s) ON raw.%I TO atlas_scraper', item.keys, item.relname);
        END LOOP;

        ALTER DEFAULT PRIVILEGES FOR ROLE atlas_owner IN SCHEMA raw
            GRANT INSERT ON TABLES TO atlas_scraper;
        ALTER DEFAULT PRIVILEGES FOR ROLE atlas_owner IN SCHEMA raw
            GRANT USAGE ON SEQUENCES TO atlas_scraper;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'atlas_publisher') THEN
        CREATE ROLE atlas_publisher LOGIN NOINHERIT;
    END IF;
    GRANT USAGE ON SCHEMA analytics TO atlas_publisher;

    -- Retain the analytics relations the existing frontend API already serves.
    FOR item IN
        SELECT c.relname
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'analytics' AND c.relkind IN ('r', 'p', 'v', 'm')
          AND has_table_privilege('atlas_analytics_reader', c.oid, 'SELECT')
          AND NOT has_table_privilege('atlas_publisher', c.oid, 'SELECT')
    LOOP
        EXECUTE format('GRANT SELECT ON analytics.%I TO atlas_publisher', item.relname);
    END LOOP;
    ALTER DEFAULT PRIVILEGES FOR ROLE atlas_owner, atlas_analytics IN SCHEMA analytics
        GRANT SELECT ON TABLES TO atlas_publisher;
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO atlas_scraper, atlas_publisher', current_database());
    EXECUTE format('ALTER ROLE atlas_publisher IN DATABASE %I SET default_transaction_read_only=on', current_database());
END $$;
