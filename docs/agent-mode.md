# Agent mode: let your agent take it

**Status** — Live. All four link versions show six cards, a score breakdown and the 14 scored rounds. The personal one-liner stays on the cover and in link previews.

Follows `docs/quiz-redesign.md` and `docs/launch-friday.md`. It doesn't change the quiz.

## Idea

Skip the quiz. Your coding or chat agent has seen how you work, so it answers launch week for you. The quiz scores the answers and returns a deck.

There are three ways in, simplest first:

1. **One paste, any chatbot.** `/agent` has one button that copies the whole week as a prompt. The agent answers and replies with a link (`/a/new?monday=b&confessions=gnng&...`). Opening it scores the answers and redirects to the share page. The prompt asks for a text-only reply. The player opens the link. The agent needs no browser, files, repo search or commands. The agent can append a URL-encoded `tell` to put its one-liner on the card. The player can check the line in chat before opening the link.
2. **One command, Claude Code.** `claude --mcp-config '<inline JSON>' --allowedTools mcp__onlyfourjobs "<ask>"` loads the MCP server for that run only, with its tools pre-approved. Clients with image support can show the cover inline. The text links to the full deck and structured results include all six image URLs.
3. **A permanent MCP server** for Claude Code, claude.ai, ChatGPT, Cursor and others, collapsed under "Add it as an MCP server instead".

## Decisions

1. **Same scoring.** The agent answers a text version of the week. `agent/quiz.cjs` turns those answers into the 14 answers the browser records and `game.result()` scores them. The agent never sees the weights.
2. **The week is flattened for one pass.** Agents can't play timed rounds or branch round by round without a dozen tool calls, so:
   - Tuesday lists all four crises; the agent answers the one under its Monday letter.
   - The speed round is six untimed either/ors. Nobody times out.
   - The laptop asks for a ranking of all four screens. The quiz uses whichever of your second and third jobs the agent ranked higher.
   - Finals asks all six dilemmas. The quiz uses the one for your top two.
   - Each confession asks for a specific example or a recurring habit. Mere plausibility is insufficient.
   - The launch email asks which edits the player would prioritize in 25 seconds, in order, and whether they would hit Send.
   - No "how you played" signals.
3. **What gave me away.** The agent answering the quiz writes one specific observation from working with the user in the optional `submit_answers.tell` field. It describes the telltale thing the person did, in second person, with a maximum of 15 words and 110 characters. It replaces the answer list and blind spot on the cover PNG and appears in the link preview, description and alt text. The quiz never uses it for scoring. Agents with too little context should omit it. Existing clients retain the original cover URL. An invalid one-liner in a pasted link is dropped. Invalid picks still produce an error. The MCP tool asks for a corrected submission. No extra model call is needed.
4. **Answer and quote visibility.** Codes starting with `1` and `2` replay the original scoring. Codes starting with `3` and `4` replay the launch email, `5` and `6` the demo, and `7` and `8` the original launch party. New codes start with `9` or `a` and use the tighter Smooth rule. All codes hold every answer. Even base-36 versions (including `a`) append a hyphen and the UTF-8 tell encoded as base64url. New pasted links specify `v=7`, and older unversioned pasted answers keep the previous scoring. Anyone with a page or image URL can recover all answers, including confessions. The tell is public and can also appear in request logs, CDN caches and social previews. Send only the finished, public-safe sentence. Share the PNG file alone to leave out the hidden answers. Both submission and decoding validate the text. Personal results request no indexing and send no referrer. The code is unsigned. Filters catch obvious links and contact details, but cannot verify who wrote the line, its truth, or the absence of private details. Review it before posting.
5. **Agent stats.** The [private roundup](../stats/README.md) counts successful redirects and MCP submissions by agent, job and presence of a personal line. Web plays stay separate for balance tuning.
6. **Labeled.** Each card says "Answered by Claude Code" (or whichever agent). That label is the joke.

## Surfaces

| Path | What |
| --- | --- |
| `/mcp` | MCP server (Streamable HTTP, stateless JSON, no auth). Tools: `take_quiz`, `submit_answers`. |
| `/agent` | Setup: the copy-the-prompt button, the Claude Code command, and the MCP setup collapsed. Linked under Start on the intro. |
| `/a/new?...` | Scores a pasted-prompt link and redirects to `/a/<code>`. Accepts capitals, common separators and explicit yes/no or true/false values. A renamed path under `/a/` works when the query includes Monday. A link it can't score gets a page listing what to fix. |
| `/a/<code>` | Swipe or use the buttons and arrow keys. Save the current card or share its PNG on supported devices. Expand the picks to see how the scores add up. |
| `/a/<code>/card.png` | 1080 × 1350 cover, also returned inline by `submit_answers`. |
| `/a/<code>/<format>.png` | The remaining 1080 × 1350 cards use `read`, `split`, `match`, `blind` and `cofounder`. |
| `/a/<code>/og.png` | 1200 × 630 link preview. |

The server draws cards using `prototype/results.js`, `@napi-rs/canvas` and the quiz's fonts. The read uses two moments from the same scoring replay. The split plots the four raw scores. Smooth names the actual spread and explains the rule below the scores. There is no timing card or automatic access to the visitor's profiles. The links carry all the state needed to regenerate the images.

The cover, inline MCP image and wide link preview use the same job artwork as the web quiz. Card four uses its matching portrait, star plot and up to three supporting portraits. Run `npm run build` before serving the functions locally. It writes `dist/agent-art.json` with the exact hashed artwork paths for that build. The functions read only the requested PNG. Current links add `?art=2` to the three updated formats to refresh cached images. Original URLs still work.

## Original v1 testing with real clients

- **Claude Code** (headless, against the preview and a local server, eight runs): it found the tools, took the quiz, sent valid answers on the first try every time, and returned the share link. 4 to 5 turns, $0.14 to $0.27 a run. In a repo it reads `git log` before answering; with no repo it reads you from your installed skills.
- **Reply length is set by the user's ask, not the server.** With only server instructions, replies ran 300 to 400 words explaining every answer, even with a reply template in the tool result: agents treat tool output as data, not orders. Adding "then just show me the card, the share link and one line on what gave me away" to the prompt on `/agent` brought it to 70 to 180 words.
- **The official MCP SDK client** connects to the deployed `/mcp`, lists both tools, scores answers in under 200 ms and gets the card inline.
- **Deployed rendering:** Anton and Inter load in the Vercel function and emoji become words, so no boxes.
- **Not tested:** claude.ai and ChatGPT custom connectors (no way to drive them from here), and whether they show the inline image.

- **Paste mode** (original PR prompt, before the optional one-liner): 16 runs across Claude Sonnet 4.5, GPT-5, GPT-5 mini and Gemini 2.5 Flash, one persona per job. All 16 links scored and redirected; 13 matched the persona. Replies were 12 to 30 words. An earlier draft also tried Claude Haiku 4.5, which ignored "just the link" and wrote up to 500 words. Agents sometimes name themselves wrong in the link (Gemini said "claude"), so the card can credit the wrong agent.

## Early read

Twelve synthetic runs (three models, one persona per job, a single forced tool call): every submission validated, and 10 of 12 matched the persona. Both misses were SRE and Adult tying on points. That overlap exists in the regular quiz too; tune it with real players, not here.

## Later

- An inline card in the chat through MCP Apps, for clients that support it.
- Compare: "You say SRE. Your agent says Slop Cannon." Take both, link them.
- Rotate options between runs if agents start learning the mapping.
