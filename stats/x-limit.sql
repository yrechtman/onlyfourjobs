-- One lifetime allowance across redeploys and calendar boundaries.
CREATE TABLE IF NOT EXISTS quiz.x_pilot (
  singleton boolean PRIMARY KEY CHECK (singleton),
  attempts integer NOT NULL DEFAULT 0,
  paused_until timestamptz NOT NULL DEFAULT '-infinity'
);
-- Upgrade the original 100-attempt pilot in place, including its CHECK.
ALTER TABLE quiz.x_pilot
  DROP CONSTRAINT IF EXISTS x_pilot_attempts_check,
  ADD CONSTRAINT x_pilot_attempts_check CHECK (attempts BETWEEN 0 AND 1000);
INSERT INTO quiz.x_pilot (singleton) VALUES (true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS quiz.x_windows (
  bucket text PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz NOT NULL
);
REVOKE ALL ON quiz.x_pilot, quiz.x_windows FROM PUBLIC;

CREATE OR REPLACE FUNCTION quiz.reserve_x_read(network text, visit text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  pilot quiz.x_pilot%ROWTYPE;
BEGIN
  IF network IS NULL OR visit IS NULL OR network !~ '^[a-f0-9]{32}$' OR visit !~ '^[a-f0-9]{32}$' THEN RETURN 'limited'; END IF;
  SELECT * INTO pilot FROM quiz.x_pilot WHERE singleton FOR UPDATE;
  IF NOT FOUND OR pilot.paused_until > now() THEN RETURN 'paused'; END IF;
  IF pilot.attempts >= 1000 THEN RETURN 'full'; END IF;
  DELETE FROM quiz.x_windows WHERE expires_at <= now();
  IF EXISTS (SELECT FROM quiz.x_windows WHERE
      (bucket = 'n' || network AND attempts >= 4) OR
      (bucket = 'v' || visit AND attempts >= 2)) THEN RETURN 'limited'; END IF;
  INSERT INTO quiz.x_windows AS w VALUES
    ('n' || network, 1, now() + interval '10 minutes'),
    ('v' || visit, 1, now() + interval '10 minutes')
    ON CONFLICT (bucket) DO UPDATE SET attempts = w.attempts + 1;
  UPDATE quiz.x_pilot SET attempts = attempts + 1 WHERE singleton AND attempts < 1000;
  IF NOT FOUND THEN RETURN 'full'; END IF;
  IF pilot.attempts = 999 THEN DELETE FROM quiz.x_windows; END IF;
  RETURN 'ok';
END;
$$;
CREATE OR REPLACE FUNCTION quiz.pause_x_reads()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  UPDATE quiz.x_pilot SET paused_until = greatest(paused_until, now() + interval '15 minutes') WHERE singleton;
$$;
REVOKE ALL ON FUNCTION quiz.reserve_x_read(text,text), quiz.pause_x_reads() FROM PUBLIC;
