# Quiz analytics

## Who played?

Run `npm run roundup` to refresh `outputs/Only-Four-Jobs-Roundup.html`. For a date range, use `npm run roundup -- 2026-12-17 2026-12-24`. Dates are New York midnights, including the start and excluding the end. The report runs locally with a read-only transaction. Both the HTML and filtered CSV contain account names. Keep them private. Use the separate aggregate dashboard for screenshots.

- **Players** links each submitted X or GitHub handle to a play. Search by handle, field or job, sort by attributed starts or result views, and export the filtered rows. Anyone can enter any public handle. Earlier plays without profile tracking cannot be identified. Each new play gets a fresh ID.
- **Roundup** compares the quiz verdict with the latest displayed result after scoring settles. It separates profile submission from successful use. An explicit removal clears that handle on the next recorded snapshot. The submission count remains. Regenerate local files to see changes. Quiz captions for version 6 are reconstructed from answers using the current copy. Generated profile captions are counted by source.
- **Reach & shares** groups traffic by channel. A tagged copy or native share link carries a random key for the originating play. Referred starts and result views require both plays in the date window. Screenshots, untagged links and apps that strip referral data can lose credit. Clicks measure attempts. They cannot confirm a follow, subscription or public post.

The new fields live in `quiz.run_profiles`. The `entered` and `used` masks use 1 for GitHub and 2 for X. The ten card bits in order are portrait, read, split, match, blind spot, GitHub, X, party, cofounder and references. The six click bits are agent entry, successful prompt copy, quiz link copy, author, subscription and article. Agent entry formerly counted visits to setup from the intro. It now counts opening the handoff anywhere in the quiz, including when clipboard access fails. At the X pilot limit, `closed` means no lookup was available and `full` means a handle was submitted without a successful lookup. The handle-only option costs no lookup and does not affect scoring.

Agent submissions go to `quiz.agent_results` separately. A successful prompt redirect or MCP submission counts once each time it runs. Reopening a redirect can duplicate a submission. These counts use the agent’s quiz-only result before the player opens the link and the profile readers run. The submission record excludes handles. Viewing the combined deck or its images adds no submission.

## Production dashboard

Run `npm run pulse` from the repository root to refresh the private `outputs/Only-Four-Jobs.html` report. Pass another output path with `npm run pulse -- /path/to/report.html`. Open the file directly. It reloads the saved snapshot every five minutes and marks it stale after 45 minutes. Refreshing the file in your browser does not query the database. The local report reads only aggregate counts over the past seven days and the three monthly AI budgets plus the lifetime X pilot. The job chart shows the quiz before profile adjustments. Profiles & reach shows submission, usage, changes and referrals. Save and share totals here cover the five core cards. Keep the file private and outside the hosted build.

The buttons select rolling one-hour, 24-hour and seven-day cohorts by play start time. The chart always shows the last 24 hours. Reloads and replays create new plays. The report covers web quiz usage. The roundup includes agent submissions separately. A quiet hour alone is fine.

Investigate three or more browser faults affecting at least 5% of plays in an hour, zero finishes among at least 15 starts aged 10–60 minutes, or a monthly counter at 80% or more. A traffic spike means at least 100 plays in an hour and three times the preceding 23-hour average. Check Vercel production logs for server errors, rejected analytics writes and provider failures. The database read and the API route check alone cannot prove writes are succeeding.

The browser fault flag applies at any point in a play, including before the first answer. Search production logs for `quiz_browser_fault` to see the first fault's kind, quiz build, depth and whether a result had been revealed. Line and column are included when the browser identifies a frame from the quiz page. These logs exclude error messages, stacks, URLs, play IDs and answers.

Run `npm run smoke` to check production without a database connection. It verifies the quiz bundle parses, the recorder and one content-hashed preview are present, the preview downloads intact, the quiz endpoint rejects GET as expected and the agent endpoint lists both tools. It generates no plays or AI requests. A failed probe returns a nonzero exit status.

Run `npm run stats` for private aggregate tables. The command uses the local reporting connection in the ignored `.env.local` file. You can also read the views in the Neon SQL editor.

| View | What it answers |
| --- | --- |
| `quiz.daily` | How many plays loaded, started, finished, saw results, saved, shared, replayed or hit a script error each UTC day? |
| `quiz.results` | Which verdicts and runners-up are common? How often did each group save or share? |
| `quiz.progress` | What's the last completed round we heard about for each play? |
| `quiz.choices` | Which answer keys did people pick in each untimed round? Match keys to the branching questions in the game source. |
| `quiz.speed` | Which pairs time out? |
| `quiz.launch` | How many messages of each type appeared, got handled or were the first tap? |
| `quiz.cards` | Which cards do people save and share? |

```sql
SELECT * FROM quiz.daily ORDER BY day DESC LIMIT 30;
SELECT verdict, sum(plays) AS finishes, sum(saved_or_shared) AS exports
FROM quiz.results GROUP BY verdict ORDER BY finishes DESC;
SELECT role, first_pick, handled, shown, round(100.0*handled/nullif(shown,0),1) AS handled_pct
FROM quiz.launch WHERE version = 2 ORDER BY handled_pct DESC;
```

A visit is a fresh page load or replay. A start is the first committed choice. A finish is the last answer, even when the player leaves before the reveal. Duration ends at that answer and includes time in background tabs. A save counts a download click. A share counts a resolved native share request. Neither proves another person saw the card. Each card counts once per play per action.

In versions 1 and 2, card 4 is the blind spot. From version 3 onward, card 4 is the match and card 5 is the blind spot. The legacy cards view excludes the GitHub comparison. The roundup includes all tracked cards. Run `npm run db:init` with the owner connection to update the view after upgrading from version 2. The view reads existing snapshots, so previously recorded fifth-card actions appear without a backfill.

## Did more visits turn into finished quizzes?

Bind `$1` to the production rollout time with its UTC offset. Run this read-only query at least two hours and ten minutes later so both two-hour windows have had time to finish. Compare starts and finishes per visit, then finishes per start. A change in referral traffic can move these rates too.

```sql
SELECT CASE WHEN r.started_at < $1::timestamptz THEN 'before' ELSE 'after' END AS cohort,
       count(*) AS visits,
       count(*) FILTER (WHERE r.depth >= 1) AS starts,
       count(*) FILTER (WHERE r.depth >= 3) AS third_answer,
       count(*) FILTER (WHERE r.depth >= 4) AS fourth_answer,
       count(r.verdict) AS finishes,
       count(*) FILTER (WHERE r.depth = 0 AND (p.clicks & 2) > 0) AS prompt_copies_without_answer
FROM quiz.runs r LEFT JOIN quiz.run_profiles p USING (id)
WHERE r.started_at >= $1::timestamptz - interval '2 hours'
  AND r.started_at <  $1::timestamptz + interval '2 hours'
GROUP BY 1 ORDER BY 1 DESC;
```

The optional work question now falls between answers three and four. Depth reflects the last saved answers, so Back can reduce it. Older clients had fewer checkpoints and may undercount partial plays. A successful agent prompt copy with no web answer can indicate a handoff. Agent submissions are counted separately and cannot be linked to a play.

## Friday choices

Version 7 narrows the quiz-only Smooth range from seven points to four and limits the lead to two points. Historical rows keep their original verdicts. Versions 6 and 7 store all three launch party choices as one three-letter answer in round 14 of `quiz.choices`. Each letter selects the upper (`a`) or lower (`b`) button in the scene reached so far. The server accepts only complete paths from `party.choices`. The database schema is unchanged.

Version 5 stores the live demo ending as a single choice in round 14. In `quiz.choices`, `hot` and `adult` mean the player took the mic and offered lifetime access or a trial, respectively. `slop` and `sre` mean the player shared their screen and ran the new build or played the recording. Only the final choice is recorded. The first speed pair always has an answer. The next five can time out.

### Historical launch email choices

Version 4 records the ordered choice keys for the fictional launch email and whether the player tapped Send. The server checks each key against the available lines and role taps, including Send as the last tap. It stores only the fixed choices. Neither email text nor per-edit timing enters the database. Version 3 tabs still replay under their original weights and adaptive choices. The existing JSON answer column and writer support both versions without a schema migration.

The launch edits report groups choices by verdict. It counts how often each edit came first and how often the player sent the message after making that edit.

```sql
SELECT version, verdict, edit, count(*) AS picks,
  count(*) FILTER (WHERE pos = 1) AS first_pick,
  count(*) FILTER (WHERE answers->13->>'sent' = 'true') AS player_sent
FROM quiz.runs
CROSS JOIN LATERAL jsonb_array_elements_text(answers->13->'edits') WITH ORDINALITY AS e(edit, pos)
WHERE version = 4 AND verdict IS NOT NULL
GROUP BY version, verdict, edit
ORDER BY version, verdict, edit;
```

Run this query with a reporting connection that can read `quiz.runs`. The production writer needs no new permissions.

## How it works

The hosted build includes the recorder only when DATABASE_URL is set and the build runs in production or outside Vercel. Preview deployments and the standalone HTML file omit it. The browser sends a snapshot on load, after answers 1, 3, 4 and 8 (speed), at finish, reveal, export, replay, script failure and when the page is hidden with changes. No request blocks a round. The server verifies choices against the branching quiz, computes the outcome again and accepts only newer revisions for the same play.

A random UUID lasts one play. The owner can see submitted handles alongside that play’s answers. The recorder stores a traffic category and referral key. It omits raw referrer URLs, work descriptions, post text, IP addresses, user agents and exception messages. The host may keep its own request logs. A fault is a boolean for an uncaught browser error or unhandled promise rejection. Check the Vercel function logs for `quiz_write_failed` and `quiz_pool_error` if reports go quiet.

Reports are best effort. Offline players, blockers, throttled background tabs and lost final requests can undercount or leave a partial play. This public endpoint accepts anonymous submissions. Counts can include bots. For a traffic spike, check request rates, Neon storage and compute usage before increasing any limits. If storage is down, players can still finish and share. The database keeps snapshots until the operator removes them.

The launch view separates versions. Version 1 counts incoming alerts. Version 2 counts available and selected actions in the launch email, including Send. Keep their totals separate.

## Launch allowances

The X pilot allows 1,000 attempts over its lifetime. GitHub allows 10,000 per UTC month, work allows 30,000 and the shared profile and copy budget allows 60,000. Attempts include failed calls. Provider billing and balances are separate. Apply the four quota functions together with `node --env-file=.env.local stats/install-limits.cjs`. This preserves existing counters and throttles.

## Optional GitHub analysis

The production POST endpoint uses the deployment's Vercel OIDC token with AI Gateway. Each comparison reserves one of 10,000 attempts per UTC month before calling the models, plus a limit of eight per network address per ten-minute window. The server HMACs the IP with the time window and a server secret. Only that rotating bucket, a counter and an expiry go to quiz.github_budget. Expired buckets are removed on the next request. No run ID, GitHub handle, title, score or model output is written to this table. Aggregate usage is available from the month bucket. An attempt uses at most two model calls, so the count limits are not dollar budgets. Provider limits can apply earlier.

Apply github-limit.sql with db:init and grant the function below. A missing grant, absent token or exhausted limit leaves the quiz usable with counts only. The app does not log payloads. The gateway and model providers process the filtered sample according to their own policies.

## Optional work roast

Players can type what they do at work in Monday's chat. The production endpoint `/api/work` sends that text, and nothing else from the quiz, to one AI Gateway call to Claude Sonnet 5.5 with reasoning off. It returns a short label, a closed-set field, a roast per job, one chat line and one headline. Each call reserves one of 30,000 attempts per UTC month plus six per network address per ten minutes in quiz.work_budget, the same way as the GitHub limit. The server strips common contact details before inference. Quiz analytics store only the allowed job category or `declined` for a skip, never the answer or generated jokes. Missing reads stay null. The `work_results` view counts completed plays by version, category and verdict. Gateway and model provider policies apply to the processed line. Apply work-limit.sql with db:init and grant the function below. Without it, players who type a job just get the regular cards.

## Configuration

Use a direct owner URL for DATABASE_URL_UNPOOLED and a pooled reporting URL for DATABASE_URL locally. Run `npm run db:init` once to apply the idempotent schema. For an existing installation, `node --env-file=.env.local stats/install-tracking.cjs` applies just the tracking migration and checks writer access. Run tests with `npm test`. They use local embedded Postgres and never write to the hosted database.

The production app uses a separate pooled login with just the following grants. Create it with a unique secret in your database first. Keep the owner login out of the hosting project.

```sql
GRANT USAGE ON SCHEMA quiz TO quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.record_play, quiz.record_agent TO quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.record_run TO quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.record_run_with_field TO quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.reserve_github_read(text) TO quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.reserve_work_read(text) TO quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.reserve_profile_read(text) TO quiz_writer;
```

Set the writer's pooled DATABASE_URL as a sensitive Production variable on Vercel. Use the repository root and the checked-in build configuration. Redeploy to pick up configuration changes. The browser receives only the same-origin POST path. No read endpoint is published.

When changing the order or shape of rounds, update the version in the recorder and validator, check the indexed SQL views and replay tests, and keep historical versions separate.
