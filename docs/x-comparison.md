# Does X agree?

## The pilot

The optional comparison starts on the results screen. Players submit their own handle or profile URL using **Compare my posts**. No automatic lookup, sign-in, follow or posting. A handle does not verify ownership. The five quiz cards and the optional GitHub card work independently. Both bonus cards stay out of quiz analytics.

The server [looks up the public account](https://docs.x.com/x-api/users/get-user-by-username), then reads [up to ten recent posts](https://docs.x.com/x-api/users/get-posts) in a single request, excluding reposts and skipping protected accounts. No retries, expansions or pagination. English phrase matching and reply metadata give each post at most one point per style. Replies to the author’s own thread do not count as outreach. The call requires five usable posts, three matches for the winner and a lead of two. Otherwise players see counts. This is a playful read of posting patterns. It can miss context, jokes, other languages and work never posted publicly.

Only counts and a style label return to the browser. No model calls. Keep handles, post text and IDs out of logs, storage and quiz snapshots. The image contains the site credit, never the player's handle or quotes. Review [X’s restricted uses](https://docs.x.com/developer-terms/more-on-restricted-use-cases) before enabling. Keep the comparison voluntary and separate from employment decisions.

## Cost and controls

At [X’s published rates](https://docs.x.com/x-api/getting-started/pricing), one user read at $0.01 plus ten post reads at $0.005 each comes to about $0.06 per full lookup or $6 for 100, excluding any taxes and hosting. Actual credit purchase minimums and prices may differ. The cap counts attempts, including missing and protected accounts and provider failures. It does not guarantee a dollar amount.

The database locks one pilot row and reserves the attempt before either X request. No reset on a new month, deployment or schema update. The same page can use two attempts per ten minutes and a network can use four. These temporary counters use keyed hashes, separate from quiz IDs. Expired entries are removed on the next reservation. The last reservation clears all windows. A provider failure pauses new lookups for 15 minutes. Loss of database access blocks calls. Only an operator can change the cap.

## Activation

1. Apply the schema with the owner connection using `npm run db:init`. On a fresh database grant the runtime role only the additional function access below.
2. Before enabling paid traffic, confirm the use case, prices and prepaid balance in the [X developer console](https://developer.x.com/). Set a provider spending limit, keep auto-recharge off and use a dedicated [app-only bearer token](https://docs.x.com/fundamentals/authentication/oauth-2-0/application-only).
3. In Vercel Production, set sensitive `X_BEARER_TOKEN` and `X_PILOT=1`, then deploy main. Both the build and the API require these settings, Production and the existing database connection. The only allowed browser origin is https://onlyfourjobs.com. Neither the token nor the database connection is embedded in the page.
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
