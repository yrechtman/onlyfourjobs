-- Additive. The app only gets EXECUTE. Keep handles away from all existing
-- reporting grants, and keep old clients out of profile adoption denominators.
CREATE TABLE IF NOT EXISTS quiz.run_profiles (
  id uuid PRIMARY KEY REFERENCES quiz.runs(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  github_handle text CHECK (github_handle ~ '^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$' AND github_handle !~ '(-$|--)'),
  x_handle text CHECK (x_handle ~ '^[a-zA-Z0-9_]{1,15}$'),
  github_state text NOT NULL CHECK (github_state IN ('skipped','pending','read','counts','quiet','failed','removed','opt_out')),
  x_state text NOT NULL CHECK (x_state IN ('skipped','pending','read','counts','quiet','failed','removed','opt_out','full','closed')),
  entered smallint NOT NULL CHECK (entered BETWEEN 0 AND 3),
  used smallint NOT NULL CHECK (used BETWEEN 0 AND 3),
  shown text CHECK (shown IN ('hot','slop','sre','adult','smooth')),
  checking boolean NOT NULL,
  prompt text CHECK (prompt IN ('profile-v1')),
  caption text CHECK (caption IN ('quiz','profile')),
  poster text CHECK (poster IN ('quiz','profile')),
  channel text NOT NULL CHECK (channel IN ('direct','x','linkedin','newsletter','reddit','hn','internal','other','share','copy','agent','replay')),
  invite text NOT NULL CHECK (invite ~ '^[0-9a-f]{16}$'),
  parent text CHECK (parent ~ '^[0-9a-f]{16}$'),
  saved smallint NOT NULL CHECK (saved BETWEEN 0 AND 1023),
  shared smallint NOT NULL CHECK (shared BETWEEN 0 AND 1023),
  clicks smallint NOT NULL CHECK (clicks BETWEEN 0 AND 63)
);
CREATE INDEX IF NOT EXISTS run_profiles_parent ON quiz.run_profiles(parent) WHERE parent IS NOT NULL;
REVOKE ALL ON quiz.run_profiles FROM PUBLIC;

CREATE OR REPLACE FUNCTION quiz.record_play(uuid,integer,smallint,smallint,integer,jsonb,
  smallint,smallint,text,text,jsonb,boolean,smallint,smallint,boolean,boolean,text,jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
SELECT quiz.record_run_with_field($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17);
-- The first statement locks the run even on conflict. A late request cannot
-- restore an old identity after an edit, clear or replay.
INSERT INTO quiz.run_profiles AS p
  (id,revision,github_handle,x_handle,github_state,x_state,entered,used,shown,checking,prompt,caption,poster,channel,invite,parent,clicks,saved,shared)
SELECT $1,$2,$18->>'github',$18->>'x',$18->>'githubState',$18->>'xState',
  ($18->>'entered')::smallint,($18->>'used')::smallint,$18->>'job',($18->>'checking')::boolean,
  $18->>'prompt',$18->>'caption',$18->>'poster',$18->>'channel',$18->>'invite',$18->>'parent',($18->>'clicks')::smallint,
  ($18->>'saved')::smallint,($18->>'shared')::smallint
FROM quiz.runs WHERE $18 IS NOT NULL AND id=$1 AND revision=$2 AND version=$3
ON CONFLICT (id) DO UPDATE SET
  revision=excluded.revision, github_handle=excluded.github_handle, x_handle=excluded.x_handle,
  github_state=excluded.github_state, x_state=excluded.x_state, entered=excluded.entered,
  used=excluded.used, shown=excluded.shown, checking=excluded.checking,
  prompt=excluded.prompt, caption=excluded.caption, poster=excluded.poster, clicks=excluded.clicks,
  saved=excluded.saved, shared=excluded.shared
WHERE p.revision < excluded.revision;
$$;
REVOKE ALL ON FUNCTION quiz.record_play FROM PUBLIC;

-- Separate from human plays. One successful paste redirect or MCP submission.
CREATE TABLE IF NOT EXISTS quiz.agent_results (
  submitted_at timestamptz NOT NULL DEFAULT now(),
  via text NOT NULL CHECK (via IN ('paste','mcp')),
  agent text NOT NULL CHECK (agent IN ('claude','claude-code','chatgpt','codex','cursor','gemini','copilot','other')),
  job text NOT NULL CHECK (job IN ('hot','slop','sre','adult','smooth')),
  personal boolean NOT NULL
);
REVOKE ALL ON quiz.agent_results FROM PUBLIC;
CREATE OR REPLACE FUNCTION quiz.record_agent(text,text,text,boolean)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  INSERT INTO quiz.agent_results(via,agent,job,personal) VALUES ($1,$2,$3,$4);
$$;
REVOKE ALL ON FUNCTION quiz.record_agent FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='quiz_writer') THEN
    REVOKE ALL ON quiz.run_profiles, quiz.agent_results FROM quiz_writer;
    GRANT EXECUTE ON FUNCTION quiz.record_play, quiz.record_agent TO quiz_writer;
    IF has_table_privilege('quiz_writer','quiz.run_profiles','SELECT, INSERT, UPDATE, DELETE')
      OR has_table_privilege('quiz_writer','quiz.agent_results','SELECT, INSERT, UPDATE, DELETE') THEN
      RAISE EXCEPTION 'Unexpected direct app permissions';
    END IF;
  END IF;
END $$;
