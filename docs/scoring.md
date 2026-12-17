# How the quiz scores a week

[Back to the README](../README.md#architecture) · [Game engine](../prototype/game.js) · [Balance tests](../design/test.cjs)

The browser and [agent adapter](../agent/quiz.cjs) both give the game engine an ordered list of answers. The engine replays them from Monday each time. Going back and changing an answer can change the next question as well as the eventual score.

## One choice, two consequences

Reply “cut the tour. ship wednesday” to Max and Slop Cannon gets three points. On Tuesday, 80 people a minute are signing up and nobody can log out.

- “give me 20 min. leave it live” adds two points to Slop Cannon and one to Hot Person.
- “pause signups. i’ll email the 600” adds two points to SRE and one to Adult.

A different Monday reply might send you to a reporter with a deadline instead. The opener also determines how Wednesday’s customer found you. Later, the running scores decide which laptop screens you see and which of six final dilemmas you face.

## Points by round

These are the version 7 rules. Call `game.trace(answers)` to inspect the resolved prompts, selections, and points for an individual run.

| Round | Decision | Points |
| --- | --- | --- |
| 1 | Reply to Max | +3 to the chosen job |
| 2, 6, 9, 12 | Four confessions | +3 for Guilty, −1 for Not me |
| 3 | React to Hacker News | +1 each to two jobs |
| 4, 7 | Handle Tuesday’s crisis and Wednesday’s deal | +2 to one job and +1 to another per round |
| 5 | Cancel a meeting | −2 to the job that lost the meeting |
| 8 | Six quick choices | +1 per pick, capped at +2 per job. A timeout earns zero |
| 10 | Pick a laptop screen | +1 to either the second- or third-ranked job |
| 11 | Read your performance review | +3 to the chosen job |
| 13 | Choose between the two leaders | +3 to the chosen job |
| 14 | Rescue the launch party | +1, +1, then +2 for three successive decisions |

The most recent deliberate positive choice breaks a tie. Canceling a meeting never breaks one. The three party decisions count separately, so the last one is the most recent.

## Browser signals

The browser adds these adjustments after resolving the questions. Agent runs skip them.

- **Slop Cannon** gets one point for a median response time under 2.5 seconds.
- **Adult** gets one point for a median over seven seconds or two or more nudges from Max.
- **SRE** gets one point for going back at least twice.

Time spent reading the opening message, playing the speed round, and rescuing the party stays out of the median. Opening the agent prompt pauses the quiz, including any running speed timer.

## Picking the result

The highest score wins unless all four jobs qualify for **Smooth**. In version 7, each job needs at least four points, the highest and lowest must be within four points, and the top two must be within two. Old share links retain the rules of their quiz version.

When [profile scoring](../stats/profile-model.cjs) is enabled, the quiz and available account scores are combined on a 0–10 scale. For example, a quiz lead of 9 to 5 must survive the blend. The server can increase the quiz weight to keep that lead intact. The browser also checks the result before accepting it. On the combined scale, Smooth requires four scores of at least five with at most one point between the highest and lowest.

The [evidence selector](../prototype/evidence.js) chooses a pair of decisions to explain the result. Its ranking only affects the examples on the card. The optional work description supplies copy and never enters the score.

## What the tests cover

`npm test` walks 65,536 paths through the regular rounds and tries all eight party endings for each one. It rotates through five speed-round patterns. Those 524,288 runs reach every verdict and all six final dilemmas. The test checks that no single answer locks in a verdict.

A second, seeded simulation plays 20,000 runs per job with a bias toward that job. It checks how the rules respond to consistent preferences. Only playtests can tell us how people interpret the questions.
