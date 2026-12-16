-- This table has no link to quiz runs. Each network bucket expires after ten minutes.
CREATE TABLE IF NOT EXISTS quiz.work_budget (
  bucket text PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz NOT NULL
);
REVOKE ALL ON quiz.work_budget FROM PUBLIC;
CREATE OR REPLACE FUNCTION quiz.reserve_work_read(network text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  slot timestamptz := date_bin('10 minutes', now(), '2000-01-01 UTC'::timestamptz);
  month_start timestamptz := date_trunc('month', now(), 'UTC');
BEGIN
  IF network IS NULL OR network !~ '^[a-f0-9]{32}$' THEN RETURN false; END IF;
  DELETE FROM quiz.work_budget WHERE expires_at <= now();
  INSERT INTO quiz.work_budget AS b VALUES (network, 1, slot + interval '10 minutes')
    ON CONFLICT (bucket) DO UPDATE SET attempts = b.attempts + 1 WHERE b.attempts < 6;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO quiz.work_budget AS b VALUES ('month', 1, month_start + interval '1 month')
    ON CONFLICT (bucket) DO UPDATE SET attempts = b.attempts + 1 WHERE b.attempts < 15000;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION quiz.reserve_work_read(text) FROM PUBLIC;
