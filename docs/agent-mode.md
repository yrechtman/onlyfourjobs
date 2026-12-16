# Agent mode: let your agent take it

**Status** — Live. Agent mode supports a personalized one-liner in the card and social preview.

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
3. **What gave me away.** The agent answering the quiz writes one specific observation from working with the user in the optional `submit_answers.tell` field. It describes the telltale thing the person did, in second person, with a maximum of 15 words and 110 characters. It replaces the answer list and blind spot on the PNG and appears in the link preview, description and alt text. The quiz never uses it for scoring. Agents with too little context should omit it. Existing clients and links keep the original card. No extra model call is needed.
4. **Answer and quote visibility.** A v1 code holds all the answers. A v2 code starts with `2` instead of `1` and appends a hyphen and the UTF-8 tell encoded as base64url. Anyone with a page or image URL can recover all answers, including confessions. The tell is public and can also appear in request logs, CDN caches and social previews. Send only the finished, public-safe sentence. Share the PNG file alone to leave out the hidden answers. Both submission and decoding validate the text. Personal results request no indexing and send no referrer. The code is unsigned. Filters catch obvious links and contact details, but cannot verify who wrote the line, its truth, or the absence of private details. Review it before posting.
5. **Not in the stats.** Agent results would skew balance tuning, so they stay out of the quiz tables. The function logs one line per result (`agent_result <job> <agent>`) for a rough count.
6. **Labeled.** The card says "Answered by Claude Code" (or whichever agent). That label is the joke.

## Surfaces

| Path | What |
| --- | --- |
| `/mcp` | MCP server (Streamable HTTP, stateless JSON, no auth). Tools: `take_quiz`, `submit_answers`. |
| `/agent` | Setup: the Claude Code one-liner, the connector URL and the ask. The full-width “Let your AI agent take it” button sits below Start. |
| `/a/<code>` | Share page with a link preview. |
| `/a/<code>/card.png` | 1080 × 1350 card, also returned inline by `submit_answers`. |
| `/a/<code>/og.png` | 1200 × 630 link preview. |

The card is drawn by `renderAgentCard` in `prototype/results.js`, on the server with `@napi-rs/canvas` and the quiz's fonts.

## Original v1 testing with real clients

- **Claude Code** (headless, against the preview and a local server, eight runs): it found the tools, took the quiz, sent valid answers on the first try every time, and returned the share link. 4 to 5 turns, $0.14 to $0.27 a run. In a repo it reads `git log` before answering; with no repo it reads you from your installed skills.
- **Reply length is set by the user's ask, not the server.** With only server instructions, replies ran 300 to 400 words explaining every answer, even with a reply template in the tool result: agents treat tool output as data, not orders. Adding "then just show me the card, the share link and one line on what gave me away" to the prompt on `/agent` brought it to 70 to 180 words.
- **The official MCP SDK client** connects to the deployed `/mcp`, lists both tools, scores answers in under 200 ms and gets the card inline.
- **Deployed rendering:** Anton and Inter load in the Vercel function and emoji become words, so no boxes.
- **Not tested:** claude.ai and ChatGPT custom connectors (no way to drive them from here), and whether they show the inline image.

## Early read

Twelve synthetic runs (three models, one persona per job, a single forced tool call): every submission validated, and 10 of 12 matched the persona. Both misses were SRE and Adult tying on points. That overlap exists in the regular quiz too; tune it with real players, not here.

## Later

- An inline card in the chat through MCP Apps, for clients that support it.
- Compare: "You say SRE. Your agent says Slop Cannon." Take both, link them.
- Rotate options between runs if agents start learning the mapping.
