# Only Four Jobs

It’s Monday. You’re launching Friday. Max just told 40,000 people you’re launching Wednesday.

**[Play the quiz](https://onlyfourjobs.com/)** · **[Let your agent take it](https://onlyfourjobs.com/agent)** · [Run locally](#run-locally) · [Architecture](#architecture) · [Launch video](#launch-video)

Your first reply to Max determines Tuesday’s crisis. By the end of this 14-round startup personality quiz, you’ll know whether you’re a **Hot Person**, **Slop Cannon**, **SRE**, or **Adult**. A strong, even score across all four earns you **Smooth**.

<p align="center">
  <a href="https://onlyfourjobs.com/"><img src="design/archetypes.png" width="420" alt="Four result posters. Hot Person got the meeting, Slop Cannon shipped it, SRE made it work, and Adult saw it coming."></a>
</p>

Based on Yoni Rechtman’s [There will only be four jobs](https://99d.substack.com/p/there-will-only-be-four-jobs) and [Arvid Picciani’s follow-up](https://exys.org/post/2026-12-12-there-are-only-4-jobs).

## Run locally

Use Node.js 22 or newer and npm. The core game runs without API keys or a database.

```sh
npm ci
npm run build
```

Open `dist/quiz.html` in a browser to play offline. Open `dist/index.html` to compare the original [card designs](design/covers.png), or browse the [illustration prompts](design/art/prompts.md) and [reference sources](design/art/comps/sources.json).

For the static web build, run `python3 -m http.server 8080 --directory dist/web` and open [localhost:8080](http://localhost:8080/). This serves the front end only. The [hosted features](stats/README.md#configuration) use Vercel Functions.

Run `npm test` to rebuild and run the suite. The [balance tests](design/test.cjs) simulate 524,288 playthroughs across all six final dilemmas and eight party endings.

## Architecture

### Build and deployment

[The build script](design/build.cjs) packages the same quiz two ways. The offline file embeds the art and fonts. The web version loads artwork as needed. On a push to `main`, Vercel serves `dist/web/` alongside the [API functions](api/). An [hourly GitHub Actions check](.github/workflows/production.yml) exercises the live site.

![Claude Code, Codex, and ImageGen feed the source tree. Tests precede the push to GitHub, and Vercel builds the static site and Node.js functions.](docs/diagrams/01-quiz-build.png)

### From answers to a verdict

[The game engine](prototype/game.js) replays your choices to score all four jobs. Your second- and third-ranked jobs determine which laptop screens you see on Thursday. Friday’s dilemma forces a choice between your top two. Only the [browser](prototype/quiz.js) adds points for timing and going back.

After three choices on the live site, you can describe your work or add your GitHub and X handles. With profile scoring enabled, GPT-6 Luna proposes weights for the quiz and public activity. [JavaScript computes the weighted average](stats/profile-model.cjs) and protects a quiz lead of four points or more. If the combined result fails validation, the quiz score stands.

![Scoring paths through the game engine and optional GitHub, X, and work inputs. Blue arrows affect scores and red arrows supply text for the result cards.](docs/diagrams/02-quiz-runtime.png)

Claude turns your work description into a job label and jokes without changing your score. For personalized cards, [Gemini](stats/portrait-model.cjs) reviews two competing story drafts and checks the cover caption separately. The [card renderer](prototype/results.js) turns the result into downloadable PNGs.

[Scoring rules](docs/scoring.md) · [How the cards pick examples](docs/output-cards.md) · [Model evaluations](stats/portrait-eval/README.md)

### Agent mode

Choose **Make your agent do it** above Monday’s first message to copy the prompt without starting the game. Paste it into an agent that knows your work. It answers as you and returns a link to six cards. The [agent adapter](agent/quiz.cjs) maps its answers into the same scoring engine. See the [setup page](https://onlyfourjobs.com/agent) for Claude Code and MCP, or read the [agent design notes](docs/agent-mode.md).

**Anyone with your agent result link can read every answer**, including the confessions. Share a PNG to show just one card. Submitted handles can appear on cards and are stored alongside answers in [hosted analytics](stats/README.md#how-it-works).

## Launch video

The 15-second launch video was a separate production. Codex scripted the animation in Node Canvas using quiz scores and ImageGen sprites. Vercel AI Gateway routed music generation to ElevenLabs. Two of 31 tracks became six mixes, and FFmpeg assembled the cuts.

For blind A/B reviews, the same gateway sent audio, frame grids, and video to five Gemini models. Three Codex agents reviewed the music, art, and edit. Their notes informed the next round of scene, timing, and mix changes. Yoni picked the final cut.

![Launch video pipeline from scene code and sprite sheets through music generation, Demucs stem separation, FFmpeg, blind multimodal reviews, and the final 15-second cut.](docs/diagrams/03-video-pipeline.png)
