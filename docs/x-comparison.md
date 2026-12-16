# Does X agree?

## The pilot

The optional comparison starts on the results screen. Players submit their own handle or profile URL using **Compare my posts**. No automatic lookup, sign-in, follow or posting. A handle does not verify ownership. The five quiz cards and the optional GitHub card work independently. Both bonus cards stay out of quiz analytics.

The server [looks up the public account](https://docs.x.com/x-api/users/get-user-by-username), then reads [up to ten recent posts](https://docs.x.com/x-api/users/get-posts) in a single request, excluding reposts and skipping protected accounts. No retries, expansions or pagination. The app counts replies, thread continuations and quotes for context only. Five usable posts trigger one GPT-4.1 request through Vercel AI Gateway with [per-request zero data retention](https://vercel.com/docs/ai-gateway/capabilities/zdr). The input includes up to 650 characters per post, the post’s position in the sample and its format. We strip links, handles and common contact patterns first. Mentions in plain text and context can still identify someone. The request excludes the account profile, post IDs, underlying quoted posts, quiz answers and GitHub data. The dialog discloses AI processing and old clients cannot opt into it silently.

The model looks for what the author contributes, such as testing a claim or bringing people together. It rates each style independently from zero to ten and provides a caption, habit and two numbered paraphrases. The server checks scores, evidence references, copy length and overlap with the source. These checks cannot guarantee that the interpretation is right. Scores are strengths on each axis. Ties, thin evidence, failed checks or unavailable inference yield a counts-only card. No keyword or reply-count scoring runs as a fallback.

Only aggregate counts, validated scores and generated copy return to the browser. The evidence panel includes paraphrases. The card includes the site credit and a generated observation, without source links. Keep handles, post text and IDs out of logs, storage and quiz snapshots. Review [X’s restricted uses](https://docs.x.com/developer-terms/more-on-restricted-use-cases) and [developer agreement](https://docs.x.com/developer-terms/agreement) for the approved app use case. Keep the comparison voluntary and separate from employment decisions.

## Cost and controls

At [X’s published rates](https://docs.x.com/x-api/getting-started/pricing), one user read at $0.01 plus ten post reads at $0.005 each comes to about $0.06 per full lookup or $6 for 100, excluding model usage, taxes and hosting. Actual credit purchase minimums and prices may differ. The cap counts attempts, including missing and protected accounts and provider failures. It does not guarantee a dollar amount.

The database locks one pilot row and reserves the attempt before either X request. No reset on a new month, deployment or schema update. The same page can use two attempts per ten minutes and a network can use four. These temporary counters use keyed hashes, separate from quiz IDs. Expired entries are removed on the next reservation. The last reservation clears all windows. A provider failure pauses new lookups for 15 minutes. Loss of database access blocks calls. Only an operator can change the cap.

## Activation

1. Apply the schema with the owner connection using `npm run db:init`. On a fresh database grant the runtime role only the additional function access below.
2. Before enabling paid traffic, confirm the use case, prices and prepaid balance in the [X developer console](https://developer.x.com/). Set a provider spending limit, keep auto-recharge off and use a dedicated [app-only bearer token](https://docs.x.com/fundamentals/authentication/oauth-2-0/application-only).
3. The Vercel project needs OIDC access to AI Gateway with zero data retention available. In Vercel Production, set sensitive `X_BEARER_TOKEN` and `X_PILOT=1`, then deploy main. Both the build and the API require these settings, Production and the existing database connection. The only allowed browser origin is https://onlyfourjobs.com. Neither the token nor the database connection is embedded in the page.
4. Verify the first consenting tester’s card and the counter. This consumes one of the 100 slots. Use the pause statement for an immediate stop across all deployments. To hide the button, remove the flag and redeploy.

```sql
GRANT EXECUTE ON FUNCTION quiz.reserve_x_read(text,text), quiz.pause_x_reads() TO quiz_writer;
SELECT attempts, 100 - attempts AS remaining, paused_until FROM quiz.x_pilot;
```

Emergency stop, owner only

```sql
UPDATE quiz.x_pilot SET paused_until = 'infinity' WHERE singleton;
```

Resume only after resolving the issue by setting paused_until to now(). This leaves attempts intact. Run `npm test` for synthetic data, API checks, mobile deck behavior and the embedded Postgres limit test. No X credentials or live requests are needed for the suite.
