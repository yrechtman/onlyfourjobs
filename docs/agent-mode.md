# Agent mode: let your agent take it

**Status: built in this PR from the owner's direction in chat ("or skip the test and have ur agent answer for you via our MCP"). Written by the implementing agent, so review it as a proposal, not as a brief the code was checked against.**

Follows `docs/quiz-redesign.md` and `docs/launch-friday.md`. It doesn't change the quiz.

## Idea

Skip the quiz. Your coding or chat agent has seen how you work, so it answers launch week for you through our MCP server. The quiz scores the answers and the agent shows you a card in your chat. It's another way in, not a step in the quiz: nothing is pasted back into the site.

## Decisions

1. **Same scoring.** The agent answers a text version of the week. `agent/quiz.cjs` turns those answers into the 14 answers the browser records and `game.result()` scores them. The agent never sees the weights.
2. **The week is flattened for one pass.** Agents can't play timed rounds or branch round by round without a dozen tool calls, so:
   - Tuesday lists all four crises; the agent answers the one under its Monday letter.
   - The speed round is six untimed either/ors. Nobody times out.
   - The laptop asks for a ranking of all four screens. The quiz uses whichever of your second and third jobs the agent ranked higher.
   - Finals asks all six dilemmas. The quiz uses the one for your top two.
   - The launch email is a list of lines to tap, in order, plus whether they hit Send.
   - No "how you played" signals.
3. **No free text on our domain.** The card only shows quiz copy: the job, the blend, receipts quoted from the agent's picks and the roast. The agent's own read of you ("you asked me to 'just make it work for the demo' 14 times") goes in its chat reply, not on the image. So nobody can put arbitrary words on an onlyfourjobs.com card, and we need no moderation.
4. **Nothing stored.** The share code in `/a/<code>` holds every answer (about 35 characters), and the server rebuilds the result from it. Any code makes a legitimate result, so codes aren't signed. This adds a URL, which `docs/receipts-profile.md` ruled out for the receipts profile ("cards only, no profile URL"). It's a URL to a result, not to a person, and no handle or identity goes in.
5. **Not in the stats.** Agent results would skew balance tuning, so they stay out of the quiz tables. The function logs one line per result (`agent_result <job> <agent>`) for a rough count.
6. **Labeled.** The card says "Answered by Claude Code" (or whichever agent). That label is the joke.

## Surfaces

| Path | What |
| --- | --- |
| `/mcp` | MCP server (Streamable HTTP, stateless JSON, no auth). Tools: `take_quiz`, `submit_answers`. |
| `/agent` | Setup: the Claude Code one-liner, the connector URL and the ask. Linked under Start on the intro. |
| `/a/<code>` | Share page with a link preview. |
| `/a/<code>/card.png` | 1080 × 1350 card, also returned inline by `submit_answers`. |
| `/a/<code>/og.png` | 1200 × 630 link preview. |

The card is drawn by `renderAgentCard` in `prototype/results.js`, on the server with `@napi-rs/canvas` and the quiz's fonts.

## Early read

Twelve synthetic runs (three models, one persona per job, a single forced tool call): every submission validated, and 10 of 12 matched the persona. Both misses were SRE and Adult tying on points. That overlap exists in the regular quiz too; tune it with real players, not here.

## Later

- An inline card in the chat through MCP Apps, for clients that support it.
- Compare: "You say SRE. Your agent says Slop Cannon." Take both, link them.
- Rotate options between runs if agents start learning the mapping.
