# Does X agree?

For the planned combined scorer and five cards, see the [integration handoff](x-integration.md) and [experimental results](../stats/x-prompt-log.md). The pilot below still runs independently.

## Web pilot · version 2

The form checks `GET /api/x` in the background. This reads a cached availability flag without reserving an attempt or sending a handle. The first 410 after the lifetime cap sets a one-day regional flag. The public status has a 30-second cache. A cache miss, another region, or an older open tab can still display the field. Every POST checks the database and a 410 removes retry actions for the rest of that page. If extending the pilot, change the versioned capacity key as well as the database limit. The private dashboard tracks the lifetime allowance separately from monthly budgets.

Players can enter their own X handle or profile link on the intro. Start submits a nonempty, valid field once in the background. Leaving it blank skips X. Players can also add, edit or remove X on results. No sign-in, follow or posting. A handle does not verify ownership. Combined scoring can change the displayed result. The [private player report](../stats/README.md) connects submitted handles to answers and results. Once capacity is exhausted, the tracked intro explains that X handles are optional and no longer affect scoring. Leaving a handle then costs no lookup.

The `x-ai-v2` request fetches up to 25 recent public posts including replies and excluding reposts. Protected or missing accounts return 404. Fewer than five usable posts produce a counts-only result. The server removes links, handles and common contact patterns and limits each post to 650 characters. Text can still identify someone. One GPT-6 Luna request with zero data retention receives numbered text only. The [production prompt](../stats/x-timeline.cjs) uses the whole-timeline rubric from `025b62a` with shorter second-person copy. The grading experiments stay separate from the live card.

A named result requires at least two distinct source texts and validated paraphrases. The share image shows two examples and the quiz verdict. Sample positions are internal references for checking distinct posts. Players see the observations without those numbers. The evidence panel can show a third example and a caveat. No numerical profile is inferred from a single winner. An unclear reading, failed validation and an unavailable model have separate fallback copy. X has seven seconds, the model has 32 seconds and the browser allows 45 seconds total. Canceling a read or replaying discards late responses. A reserved attempt still counts.

## Older tabs · version 1

Existing `x-ai-v1` requests from the results dialog retain the original limit and scoring behavior.

The server [looks up the public account](https://docs.x.com/x-api/users/get-user-by-username), then reads [up to ten recent posts](https://docs.x.com/x-api/users/get-posts) in a single request, excluding reposts and skipping protected accounts. No retries, expansions or pagination. The app counts replies, thread continuations and quotes for context only. With five usable posts and at least two distinct texts, we normally send one or two GPT-6 Luna requests through Vercel AI Gateway with [per-request zero data retention](https://vercel.com/docs/ai-gateway/capabilities/zdr). The first input includes up to 650 characters per post and its position in the sample. We skip duplicate text and omit post format. We strip links, handles and common contact patterns first. Mentions in plain text and context can still identify someone. The request excludes the account profile, post IDs, underlying quoted posts, quiz answers and GitHub data. Old clients cannot opt into it silently. The dialog carries no disclaimer copy.

The first pass identifies the author’s contribution in each post. For example, proposing a quick experiment signals Slop Cannon. Cutting scope to keep a promise signals Adult. The same topic could equally show an SRE tracing a failure or a Hot Person winning someone over. The model can skip a post. It treats multiple descriptions of the same action as one example.

For each style, the two strongest examples earn four points apiece for clear evidence or two for suggestive evidence. A third contributes half as much. Scores range from zero to ten and show how strongly each style comes through in this sample. A verdict requires an outright lead, two different posts and at least one clear example. There are no points for keywords, format or popularity.

For a winner, the second pass sees only the two selected posts and the proposed habit definition. It can reject the match if the examples are thin, unrelated or describe a single event. It writes a paraphrase and candidate caption per example, describes the recurring habit and chooses the better caption. If that line fails validation, the other caption can still qualify. The writer cannot change the scores. The server checks references, copy length and overlap with the source. These checks cannot guarantee that the interpretation or caption is right. If the model supports the evidence but the copy fails validation, we allow one rewrite of the same two posts. This can bring the total to three model requests. Every call shares a 14.5 second deadline. An evidence rejection ends the read.

Without a winner, the second pass can verify one clear example per leading style and paraphrase it. A split decision shows the tied styles. A single example earns a clue without a verdict. Neither changes the quiz score. No usable evidence, failed copy checks and an unavailable model each have their own explanation on a counts-only card.

Only aggregate counts, validated scores and generated copy return to the browser. The evidence panel includes paraphrases. The card includes the site credit and a generated observation, without source links. Keep post text and IDs out of logs and quiz snapshots. Submitted handles go to the private report. Review [X’s restricted uses](https://docs.x.com/developer-terms/more-on-restricted-use-cases) and [developer agreement](https://docs.x.com/developer-terms/agreement) for the approved app use case. Keep the comparison voluntary and separate from employment decisions.

## Cost and controls

At [X’s published rates](https://docs.x.com/x-api/getting-started/pricing), one user read at $0.01 plus 25 post reads at $0.005 each would cost about $0.135 per full lookup or $135 for 1,000, excluding model usage, taxes and hosting. Actual credit purchase minimums and prices may differ. The cap counts attempts, including missing and protected accounts and provider failures. It does not guarantee a dollar amount.

The database locks one pilot row and reserves the attempt before either X request. No reset on a new month, deployment or schema update. The same page can use two attempts per ten minutes and a network can use four. These temporary counters use keyed hashes, separate from quiz IDs. Expired entries are removed on the next reservation. The last reservation clears all windows. A provider failure pauses new lookups for 15 minutes. Loss of database access blocks calls. Only an operator can change the cap.

## Activation

1. Apply the schema with the owner connection using `npm run db:init`. On a fresh database grant the runtime role only the additional function access below.
2. Before enabling paid traffic, confirm the use case, prices and prepaid balance in the [X developer console](https://developer.x.com/). Set a provider spending limit, keep auto-recharge off and use a dedicated [app-only bearer token](https://docs.x.com/fundamentals/authentication/oauth-2-0/application-only).
3. The Vercel project needs OIDC access to AI Gateway with zero data retention available. In Vercel Production, set sensitive `X_BEARER_TOKEN` and `X_PILOT=1`, then deploy main. Both the build and the API require these settings, Production and the existing database connection. The only allowed browser origin is https://onlyfourjobs.com. Neither the token nor the database connection is embedded in the page.
4. Verify the first consenting tester’s card and the counter. This consumes one of the 1,000 slots. Use the pause statement for an immediate stop across all deployments. To hide the button, remove the flag and redeploy.

```sql
GRANT EXECUTE ON FUNCTION quiz.reserve_x_read(text,text), quiz.pause_x_reads() TO quiz_writer;
SELECT attempts, 1000 - attempts AS remaining, paused_until FROM quiz.x_pilot;
```

Emergency stop, owner only

```sql
UPDATE quiz.x_pilot SET paused_until = 'infinity' WHERE singleton;
```

Resume only after resolving the issue by setting paused_until to now(). This leaves attempts intact. Run `npm test` for synthetic data, API checks, mobile deck behavior and the embedded Postgres limit test. No X credentials or live requests are needed for the suite.

## Calibration

Run `node stats/calibrate-x.cjs --reverse` with a development `VERCEL_OIDC_TOKEN` to evaluate 22 synthetic timelines twice. This spends model tokens. It makes no X or database requests. The regular test suite uses mocks.

The first run presents each timeline as replies. The second reverses the order and labels them as original posts. The checks compare the verdict and both source references against hand-labeled examples. An inconclusive case must have no winner. Mixed cases must show both expected styles, repeated events get one clue, and empty cases get none. Inspect captions separately for invented details and whether a suggestion became a claim of completed work. These examples check regressions and do not estimate accuracy on real accounts.

## Experimental reading of ideas

For a controlled comparison, append one of these flags to the calibration command. Both add eight timelines and run 60 cases with `--reverse`. Four use the same airport delay to test different ways of thinking. Four distinguish curation and taste from lists of preferences or headlines. Neither changes which posts the public quiz requests.

- `--thinking` asks how the author extends, explains, frames or challenges ideas. The second pass accepts evidence from questions, jokes and analogies. This keeps the existing scoring and split decisions.
- `--whole` reads the complete sample in a single pass. It asks for a recurring instinct, two or three independent examples and an alternative interpretation. It returns no winner for a divided or sparse sample. The harness checks those abstentions without requiring a split card.

Both experimental prompts count curation and taste toward Hot Person. Look for a recurring editorial choice, such as drawing attention to an overlooked detail or explaining why a particular find matters. The writer’s framing has to be visible in their own words. Reposting news, listing favorites and being active on X earn no points on their own. The comparison cannot see the original material behind a quote post.

The ordinary quiz scores saturate after three clear examples per style. A long timeline can produce a tie even when one style appears more often. Compare the two experiments independently. The original whole-timeline prompt is pinned separately for the 25-post web pilot. X can [exclude replies and reposts](https://docs.x.com/x-api/posts/timelines/integrate) with `exclude=retweets,replies`. A quote post can still appear. X bills by returned resources. Filtering an already downloaded timeline does not reduce the amount billed.

## Independent taste experiment

Run `node stats/calibrate-taste.cjs` with the same development identity to evaluate seven synthetic cases in both orders. This uses model tokens and makes no X requests. It tests independent curation detection, including duplicate events and the difference between recommending an existing find and inventing a product. See [the experiment log](../stats/x-prompt-log.md#separate-taste) and [integration decision](x-integration.md#historical-double-read-experiment). Neither the independent check nor the broader Hot Person definition is active in the player pilot.

## Graded signals for the combined profile

Run `node stats/calibrate-signals.cjs` with a development gateway identity for 36 synthetic timelines in both orders. This spends model tokens and does not contact X. The output checks whether editorial picks have the expected strength and cite eligible examples. It does not measure accuracy of the final quiz. The [numeric contract and fixtures](x-integration.md#numeric-x-contract-for-the-integration-agent) and [iteration log](../stats/x-prompt-log.md#graded-taste) cover the choice of prompt and its limitations.
