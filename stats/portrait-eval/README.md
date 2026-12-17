# Portrait copy review · December 16, 2026

The winning prompt asks for the choice that gives the job away. It prefers a repeated behavior, then a single unusually revealing action. A dry turn works best when it makes that action the joke. In one test an SRE compared posted train times with actual arrivals. “They published train timetables. You verified actual arrivals.” tells us much more than “Now the trains feel audited.”

## Blind reading

I graded shuffled outputs with the model and prompt names hidden. The [30 synthetic cases](cases.cjs) cover every job, strong anecdotes, repeated choices, distracting details, unrelated material and proposals. I scored the actual two-line drafts before revealing their identities. A 3 meant I wanted to share it, 2 meant it was grounded and gave the job away, 1 was weak or generic, and 0 was wrong or unusable. A rejected draft or abstention earned no keeper. Skipping was the desired outcome for the controls.

| Writer and approach | Keepers out of 30 | Weak | Rejected by reader | No usable draft | Median writer time |
| --- | ---: | ---: | ---: | ---: | ---: |
| GPT-5.4 mini, original object prompt | 4 | 7 | 15 | 4 | 5.0 s |
| Gemini 3.8 Flash, habitual rule | 7 | 5 | 3 | 15 | 2.3 s |
| Gemini 3.8 Flash, short story | 9 | 7 | 5 | 9 | 2.2 s |

The two Flash prompts each produced five keepers on the 12 development cases. On the next eight the story tied the original at two. On the final ten the story got two and the original got zero. Both Flash prompts declined all eight thin, unrelated or proposal-only controls across the three sets. The original tried to write for all eight.

There were 316 writer attempts, including three timeouts. On development cases I tried three initial prompts on GPT-5.4 mini, Gemini 3.8 Flash and Claude Haiku 4.5. I changed the evidence field from one noun to a supporting phrase, then tried a scene and a habit on Flash, Haiku and GPT-4.1 mini. A rule and a reversal followed on Flash, Gemini 3.1 Flash-Lite and GPT-5.4 mini with reasoning off. An additional job-specific example prompt got one keeper on the final ten.

## Review pass

I compared three review prompts on the 21 usable story drafts with Gemini 3.1 Flash-Lite, GPT-4.1 mini and Claude Haiku 4.5. Broad taste checks either waved everything through or discarded too many good jokes. The best compromise focused on misrepresenting the player's actions. Flash-Lite caught three of the five bad lines, including one that blamed someone for the build failures their test was designed to catch. It retained eight of nine keepers and four weak lines. It missed two bad lines. Its median time was about 0.7 seconds.

These are one reader's judgments on invented cases with one sample per configuration. They measure writing quality, not player share rates. The writing experiments passed each fixture directly to the model with a 16-second evaluation timeout. They used evolving format checks. The review comparison replayed drafts independently. Live traffic has stricter source selection, whole-word matching and an eight-second total deadline. The comparisons cost about $0.40 in reported gateway usage, excluding timeouts and follow-up smoke tests.

## Run the current pair

From the repository root, run `node stats/portrait-eval/run.cjs dev`, then substitute `holdout` or `fresh`. This uses paid gateway calls via the linked project's OIDC token or AI_GATEWAY_API_KEY. It uses only synthetic paraphrases, assumes matching source roles, and bypasses social lookups, production endpoints, analytics and the player budget. Null means the quiz line wins. Stages identify input filtering, drafting and review. For the next comparison, use new unseen cases and shuffle the drafts before scoring.
