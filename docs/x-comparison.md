# Does X agree?

Proposal only. No X calls, app credentials or billing changes are part of this release.

## Start on the results screen

Offer **Compare with X** once someone has their quiz result. Ask for their own handle and show what will happen before submission. Suggested copy is “Compare my result with my last 10 public posts. Leave my handle off the card.” Keep the four quiz cards available throughout. No automatic lookup, post, follow or account linking.

Use one optional bonus card. For example, **You say Adult. X says Hot Person.** Underneath, show “8 of 10 posts were replies” and “You call it networking. Everyone else calls it the replies.” Never quote posts or include other users. Test this joke with real volunteers before paying for traffic.

## Pilot costs

[X’s published rates](https://docs.x.com/x-api/getting-started/pricing) are $0.010 per user read and $0.005 per post read. Budget at the standard rate with one user and ten returned posts per request. The app owner's discounted reads do not apply to ordinary players.

| Completed comparisons | Estimated X fees |
| ---: | ---: |
| 1 | $0.06 |
| 100 | $6 |
| 1,000 | $60 |
| 10,000 | $600 |

These estimates exclude hosting and assume no model calls, expansions, retries or extra pages. At 10% opt-in, 10,000 quiz completions would cost about $60. Confirm prices and the minimum credit purchase in the developer console before funding. Ask for approval first.

Limit a first pilot to 100 attempts. Reserve an attempt atomically on the server before any provider call, including invalid handles. Fail closed if the counter is down. Add short-lived rate limits per session and IP, suppress double taps and set a separate $10 provider spending limit if available. Disable auto-recharge. Pause the feature on budget exhaustion or provider errors.

## Implementation

1. Validate the handle, require explicit consent, and POST it in the body to a server endpoint. Keep the [app-only bearer token](https://docs.x.com/fundamentals/authentication/oauth-2-0/application-only) on the server. Avoid query-string logs and mark responses private and no-store.
2. [Resolve the user](https://docs.x.com/x-api/users/get-user-by-username) with the protected flag. Skip protected or missing accounts. [Read up to ten posts](https://docs.x.com/x-api/users/get-posts) in one page, excluding reposts. Request referenced post types and timestamps. Skip expansions, replies from others and private content.
3. Start with descriptive counts. Distinguish original threads from replies to others, then count launches, fixes and decisions only where the post gives clear evidence. Test classifications against volunteers’ own interpretations. If fewer than five usable posts or the evidence is ambiguous, show the counts and skip the verdict. Keep the quiz score independent.
4. Return only aggregate counts and a short label. Discard handles, IDs and text after the request. Keep them out of logs, analytics, storage and the PNG. Review [X’s restricted uses and off-platform matching rules](https://docs.x.com/developer-terms/more-on-restricted-use-cases) before launch. Never infer sensitive traits or use the result for hiring.
5. A handle cannot establish ownership. If proof becomes important, use [OAuth with PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code) and read-only scopes for a one-time comparison. Avoid refresh tokens. Verify permissions and billing again before enabling it.

A zero-API-cost playtest could ask volunteers to paste a few of their own posts for analysis in the browser. Label that card as a self-selected sample.
