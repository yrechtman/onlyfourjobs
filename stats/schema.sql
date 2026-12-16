-- One anonymous snapshot per play. These reports are private to database users.
CREATE SCHEMA IF NOT EXISTS quiz;
REVOKE ALL ON SCHEMA quiz FROM PUBLIC;
CREATE TABLE IF NOT EXISTS quiz.runs (
  id uuid PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL,
  version smallint NOT NULL,
  depth smallint NOT NULL,
  seconds integer NOT NULL,
  answers jsonb NOT NULL,
  undos smallint NOT NULL,
  nudges smallint NOT NULL,
  verdict text,
  runner text,
  scores jsonb,
  revealed boolean NOT NULL,
  saved smallint NOT NULL,
  shared smallint NOT NULL,
  replayed boolean NOT NULL,
  fault boolean NOT NULL
);
REVOKE ALL ON quiz.runs FROM PUBLIC;
-- Nullable for older clients, unavailable reads and visits before the work question.
ALTER TABLE quiz.runs ADD COLUMN IF NOT EXISTS field text CHECK (field IN
  ('engineering','product','design','data','sales','marketing','operations','finance',
   'legal','people','support','founder','investor','student','other','declined'));

-- The new writer accepts only the closed category. No free text or generated copy.
CREATE OR REPLACE FUNCTION quiz.record_run_with_field(uuid,integer,smallint,smallint,integer,jsonb,
  smallint,smallint,text,text,jsonb,boolean,smallint,smallint,boolean,boolean,text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
INSERT INTO quiz.runs AS r
(id,revision,version,depth,seconds,answers,undos,nudges,verdict,runner,scores,revealed,saved,shared,replayed,fault,field)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
ON CONFLICT (id) DO UPDATE SET
revision=excluded.revision, depth=excluded.depth, seconds=excluded.seconds,
answers=excluded.answers, undos=excluded.undos, nudges=excluded.nudges,
verdict=excluded.verdict, runner=excluded.runner, scores=excluded.scores,
revealed=excluded.revealed, saved=excluded.saved, shared=excluded.shared,
replayed=excluded.replayed, fault=excluded.fault, field=coalesce(excluded.field,r.field)
WHERE r.revision<excluded.revision AND r.version=excluded.version;
$$;
REVOKE ALL ON FUNCTION quiz.record_run_with_field FROM PUBLIC;

-- Preserve the original function and its grants for outstanding requests and rollback.
CREATE OR REPLACE FUNCTION quiz.record_run(uuid,integer,smallint,smallint,integer,jsonb,
  smallint,smallint,text,text,jsonb,boolean,smallint,smallint,boolean,boolean)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
SELECT quiz.record_run_with_field($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NULL);
$$;
REVOKE ALL ON FUNCTION quiz.record_run FROM PUBLIC;

CREATE OR REPLACE VIEW quiz.daily AS
SELECT (started_at AT TIME ZONE 'UTC')::date AS day, version,
  count(*) AS visits,
  count(*) FILTER (WHERE depth>0) AS starts,
  count(verdict) AS finishes,
  count(*) FILTER (WHERE revealed) AS results_seen,
  round(100.0*count(verdict)/nullif(count(*) FILTER (WHERE depth>0),0),1) AS finish_pct,
  round(avg(seconds) FILTER (WHERE verdict IS NOT NULL)) AS avg_seconds,
  count(*) FILTER (WHERE saved>0) AS saved,
  count(*) FILTER (WHERE shared>0) AS shared,
  count(*) FILTER (WHERE replayed) AS replays,
  count(*) FILTER (WHERE fault) AS errors
FROM quiz.runs GROUP BY 1,2;
CREATE OR REPLACE VIEW quiz.results AS
SELECT version, verdict, runner, count(*) AS plays,
  count(*) FILTER (WHERE saved>0 OR shared>0) AS saved_or_shared
FROM quiz.runs WHERE verdict IS NOT NULL GROUP BY 1,2,3;
CREATE OR REPLACE VIEW quiz.choices AS
SELECT version, n AS round, choice, count(*) AS picks
FROM quiz.runs CROSS JOIN LATERAL jsonb_array_elements(answers) WITH ORDINALITY AS a(choice,n)
WHERE jsonb_typeof(choice) IN ('string','boolean') GROUP BY 1,2,3;
CREATE OR REPLACE VIEW quiz.speed AS
SELECT version, n AS pair, coalesce(pick,'pass') AS choice, count(*) AS picks
FROM quiz.runs CROSS JOIN LATERAL jsonb_array_elements_text(answers->7) WITH ORDINALITY AS a(pick,n)
GROUP BY 1,2,3;
CREATE OR REPLACE VIEW quiz.launch AS
SELECT version, role, sum(shown::int) AS shown,
  sum(coalesce((answers->13->'handled'->>role)::int,0)) AS handled,
  count(*) FILTER (WHERE answers->13->>'first'=role) AS first_pick
FROM quiz.runs CROSS JOIN LATERAL jsonb_each_text(answers->13->'shown') AS a(role,shown)
GROUP BY 1,2;
CREATE OR REPLACE VIEW quiz.cards AS
SELECT version, n+1 AS card, count(*) FILTER (WHERE (saved & (1<<n))>0) AS saves,
  count(*) FILTER (WHERE (shared & (1<<n))>0) AS shares
FROM quiz.runs
CROSS JOIN generate_series(0, CASE WHEN version >= 3 THEN 4 ELSE 3 END) AS n
WHERE revealed GROUP BY 1,2;
CREATE OR REPLACE VIEW quiz.progress AS
SELECT version, depth AS last_round_completed, count(*) AS plays
FROM quiz.runs GROUP BY 1,2;

CREATE OR REPLACE VIEW quiz.work_results AS
SELECT version, field, verdict, count(*) AS plays
FROM quiz.runs WHERE verdict IS NOT NULL AND field IS NOT NULL
GROUP BY 1,2,3;
