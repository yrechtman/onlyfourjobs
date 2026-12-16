-- Combined profile scoring. No link to quiz runs. Each network bucket expires after ten minutes.
CREATE TABLE IF NOT EXISTS quiz.profile_budget (
  bucket text PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz NOT NULL
);
REVOKE ALL ON quiz.profile_budget FROM PUBLIC;
CREATE OR REPLACE FUNCTION quiz.reserve_profile_read(network text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  slot timestamptz := date_bin('10 minutes', now(), '2000-01-01 UTC'::timestamptz);
  month_start timestamptz := date_trunc('month', now(), 'UTC');
BEGIN
  IF network IS NULL OR network !~ '^[a-f0-9]{32}$' THEN RETURN false; END IF;
  DELETE FROM quiz.profile_budget WHERE expires_at <= now();
  INSERT INTO quiz.profile_budget AS b VALUES (network, 1, slot + interval '10 minutes')
    ON CONFLICT (bucket) DO UPDATE SET attempts = b.attempts + 1 WHERE b.attempts < 12;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO quiz.profile_budget AS b VALUES ('month', 1, month_start + interval '1 month')
    ON CONFLICT (bucket) DO UPDATE SET attempts = b.attempts + 1 WHERE b.attempts < 30000;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION quiz.reserve_profile_read(text) FROM PUBLIC;
