# Quiz redesign brief: Launch Week

Direction for the next version of the quiz. This replaces the question set in `prototype/game.js` and changes some scoring rules. Keep the current architecture (questions and scoring in `game.js`, interactions in `quiz.js`, cards in `results.js`).

## Goal

People finish it and post the card. Fun beats accuracy. If it's fun and a little too real, people will share it whatever result they get.

## What's wrong with the current version

The previous version (c163bcc) was easy to game: every option was an obvious caricature of one job. The current version (29fcdbb) fixed that by making every option polite and neutral, which made it boring. "What gives you the biggest rush?", "Building trust", "Making the call everyone dodged" read like a LinkedIn survey. The result copy is long and earnest.

We want both: options that are funny and specific, with the scoring hidden enough that a player can't steer every answer.

## Tone rules

- Write like a startup group chat. Lowercase in chat messages. Specific nouns: localhost, Datadog, the board deck, the Notion doc nobody read, the 2am page.
- Each option should be something a real person is a little proud and a little embarrassed to pick.
- Ask what people **do** and what **others say about them**, not what they aspire to. Admitting a flaw is more honest than picking a compliment.
- Banned: "rush", "skeptic", "buy-in", "building trust", "making the call", "align", "load-bearing", and anything that sounds like a values statement.
- No disclaimers, privacy notes or "safety" fine print in the UI. Don't add lines like "AI reads public activity", "your handle can appear on cards", "we don't save your posts" or "quiz scores stay separate" under inputs, in dialogs or in the breakdown. They add visual noise. Privacy rules live in the code and the docs, not in player-facing copy.
- Result cards: one punchy line per card, 15 words or fewer for the headline. Screenshot-able. No paragraphs of explanation on the card itself (the "Why this result?" breakdown can stay longer).

## The four jobs (source: the 99D post)

These are working styles, not job titles. Most people are one or two, never all four.

- **Slop Cannon**: high-velocity, tool-heavy generalist. Ships ugly things fast. Would rather demo than describe.
- **SRE**: stitches everything together and makes it stable, secure, repeatable. Fixes it once so nobody fixes it again. Exists in every function (QA, copy editing, ops), not just eng.
- **Adult**: judgment and earned intuition. The governor on an accelerating org. Says "hey, come on" with authority. Also **mentorship**: the person everyone calls first for advice, who trains the next person. Must feel cool, not like a hall monitor.
- **Hot Person**: the interface layer. Makes the company **legible** to the outside world, makes it an **attractive place to work and to work with**, makes the org cohere. Sales, recruiting, CX, community. Lean far into the literal joke too: "Remember, there are many ways to be hot and I will not elaborate on this further."

Taglines: Hot Person "you got the meeting", Slop Cannon "you shipped it", SRE "you made it work", **Adult "you saw it coming"** (replaces "you kept us in line").

## Structure: one story, Monday to Friday

The quiz is a short role-playing game: launch week at a startup. Max (CEO) and Jo (cofounder) run the group chat. Priya is a new hire. Earlier choices come back later: Max and Jo refer to what you said, and Monday's choice shapes Tuesday's crisis.

Each beat is a minigame. Formats:

| Format | Interaction | Notes |
|---|---|---|
| **Chat** | Tap a reply | Show "Max is typing…" first. After ~8s with no answer Max sends "hello??", then "👀". No penalty and no auto-answer. Skip the animation under reduced motion. |
| **Guilty / Not me** | Swipe or tap | Renamed from Agree / Disagree. Fast. |
| **DM triage** | "4 unread. Who gets the first reply?" Tap one | Shows an inbox. |
| **Calendar** | "Your calendar's full. Drag one into the trash." | Scores **against** the role you drop. |
| **This or that** | Two options, both reasonable | Replaces ranking. |
| **Screen** | "Your laptop right now. Closest match?" | |
| **Review** | "Your manager's one note this quarter" | Flaw-based. Feeds the blind-spot card. |

**Remove the ranking format.** It's too much effort for too little signal.

## Beats (draft copy, edit freely but keep the tone)

Target about 90 seconds. Thirteen beats, four of them confessions that take two seconds each. Cut one if it drags.

Weights are shown as `role:points`. A split option like `sre:2 adult:1` hides which job an answer belongs to. Aim for about a third of the options to be split.

### Monday

**1. Chat** (sets the branch for beat 4)
> Max: launch is friday
> Jo: max also just told 40k people it's wednesday

- "great. guess we ship wednesday" `slop:3`
- "i'll get ahead of the replies" `hot:3`
- "what actually breaks if we go wednesday?" `sre:2 adult:1`
- "nobody posts anything else until we talk" `adult:3`

**2. Guilty / Not me:** "I've picked my outfit based on who's in the meeting." `hot`

**3. DM triage:** 4 unread. Who gets the first reply?
- Priya: "got 5 min? i think i'm doing this wrong" `adult:3 hot:1`
- Sam (sales): "can the demo do the thing the customer asked about. by tmrw" `slop:3`
- pagerbot: "prod-db disk at 91%" `sre:3`
- Recruiting: "our top candidate wants to talk to someone who isn't the founder" `hot:3`

### Tuesday

**4. Chat, depends on beat 1.** Open with a callback to Monday's answer.

*If slop:*
> Jo: so the wednesday build is… live?
> Max: people are signing up. there's no logout button

- "logout in 20 min. keep going" `slop:3`
- "freeze signups. it's held together with tape" `sre:3`
- "who decided wednesday was real?" `adult:3`
- "i'll DM the first 50 and make them feel special" `hot:3`

*If hot:*
> Max: your replies are going viral
> Jo: a reporter wants a demo in 15 min

- "what's on the record?" `adult:3`
- "let me test it on a fresh account first" `sre:3`
- "i'll mock up her use case" `slop:3`
- "send me her number" `hot:3`

*If sre (the "what breaks" answer):*
> Jo: you were right. wednesday breaks signup
> Max: so… thursday?

- "give me tonight. i'll fix it for good" `sre:3`
- "skip signup. invite list in a google form" `slop:3`
- "friday. like we said" `adult:3`
- "call it a private beta. sounds exclusive" `hot:3`

*If adult:*
> Max: ok i deleted the tweet
> Jo: someone screenshotted it. people think we got hacked

- "put a countdown on the site" `slop:3`
- "i'll DM the guy who posted it" `hot:3`
- "let me check the login history" `sre:3`
- "post what happened. own it" `adult:3`

**5. Calendar:** Your calendar's full. Drag one into the trash. (Scoring: `-2` to the dropped role.)
- "Coffee with a candidate who's 'just exploring'" `hot`
- "Postmortem: last week's outage" `sre`
- "Hack hour: everyone ships something in 60 min" `slop`
- "Priya's 1:1. She has 'a few thoughts'" `adult`

**6. Guilty / Not me:** "I've spent a whole day automating a five-minute task." `sre`

### Wednesday

**7. This or that:** What drives you crazier?
- "We talked for a month and built nothing." `slop:3`
- "We built for a month and nobody asked why." `adult:3`

**8. Chat** (add a callback line if one fits, e.g. "your replies got us this lead btw" when beat 1 was hot)
> Jo: they'll pay $100k for a custom feature
> Max: they need it friday. yes, launch friday

- "what does it cost us in a year?" `adult:3 sre:1`
- "prototype on their screen tonight" `slop:3`
- "only if every customer gets it" `sre:3 adult:1`
- "let me meet their team first" `hot:3`

**9. Guilty / Not me:** "I've built a demo to win an argument." `slop`

### Thursday

**10. Screen:** Your laptop right now. Closest match?
- "Cursor, 3 terminals, and localhost:3000 says 'test test test'" `slop:3`
- "A dashboard that's been green for 11 days. You don't trust it." `sre:3`
- "A doc with 40 comments. 38 are yours." `adult:3`
- "Calendar, LinkedIn, and a group chat called 'launch party 🔥'" `hot:3`

**11. Review:** Your manager's one note this quarter:
- "Finish things before starting new things." `slop:3`
- "Not everything has to last forever." `sre:3`
- "You're allowed to say yes." `adult:3`
- "Everyone loves you. Where's the doc?" `hot:3`

**12. Guilty / Not me:** "I've killed a project I fought to start." `adult`

Alternates to rotate in or A/B: "I've been the reason someone took the job." (hot), "Someone I trained has my old job and I'm thrilled." (adult), "I've said 'on it' before I knew how." (slop), "I've rewritten someone's working code because it bothered me." (sre).

### Friday: launch

**13. Final dilemma** between the player's top two. One per pair:

| Pair | Prompt | Options |
|---|---|---|
| hot / slop | Launch day. What would sting more? | "Nobody showed up." / "We showed up late." |
| hot / sre | 4pm. Pick your problem. | "Our biggest customer is quietly upset." / "The same bug is back. Third time." |
| hot / adult | You get the CEO for five minutes. | "Intro me to our dream customer." / "Let's decide what we're cutting." |
| slop / sre | One hour before launch. | "Ship the thing everyone asked for." / "Fix the thing everyone works around." |
| slop / adult | Launch went fine. Monday you… | "Start the next thing." / "Figure out what actually worked." |
| sre / adult | Which meeting do you take over? | "The third outage review this month." / "The budget meeting with no numbers." |

**Epilogue (no scoring):** Friday 6pm. Max: "we're live 🎉". Jo replies with a callback to beat 1 or beat 4. Then show the result.

## Scoring

- Each option carries a weights object, e.g. `{ adult: 3, sre: 1 }`. Keep the current `credits()` approach and generalize it.
- Calendar: `-2` to the dropped role.
- Guilty `+2`. Not me `-1`, so both swipes carry signal.
- Final dilemma `+3`.
- Keep the current tie-break (latest deliberate choice wins, never confession order).

### Hidden fifth result: Smooth

From the post: "To be spiky in all things is to be smooth." If the scores are flat (top score minus fourth score at or below a threshold, start around 3 and tune), the result is **Smooth** instead of a job.

- Headline: "You answered like you're all four."
- Line: "To be spiky in all things is to be smooth."
- Blind spot: "Pick one."
- Visual: grey or off-white, no single portrait. Try all four portraits overlapped or blurred together.

Smooth should be rare for real players (target 3 to 5%) and never triggered by one odd answer.

## Tests: replace "equally reachable"

Equal reachability under random answers is the wrong target. Real people lean toward whatever sounds flattering. New checks:

1. Every result, including Smooth, is reachable.
2. No single answer outside the final decides the result alone.
3. **Biased-player simulation:** give each simulated player a true type they pick 50% of the time and answer at random otherwise. They should land on their true type at least about 70% of the time. Report the confusion matrix.
4. Smooth rate for those biased players stays in the 3 to 5% band.
5. Keep the full path enumeration as a logic check if it stays fast. Branching and weights change the path count.

Then playtest with about 10 real people before trusting the balance.

## Result cards

Keep the four-card structure (poster, the tell, the split, the blind spot) and the "Why this result?" breakdown. Changes:

- Cut card copy to one line each. The current `tells`/`blend`/`pressure` text is too long and too earnest for a shareable card. It can live in the breakdown.
- **The tell** quotes the player's funniest actual answer (a Guilty confession, the screen, or the review), not an interpretation of it.
- **The blind spot** comes from the Review answer (beat 11), phrased as a roast, plus one small thing to try.
- Make Adult's card feel like a win: "you saw it coming", the person everyone calls first.
- Hot Person can lean into the literal joke on the card.

## Roadmap (not in this pass unless trivial)

1. **Anonymous result logging.** Storing results is fine. Log the result and the answer path, no identity. This is the only way to tune the balance against real players. Small backend (Supabase or Vercel KV).
2. **Team mode.** A link creates a room. Each person's result joins it under a display name, no accounts. The team card: "4 Slop Cannons, 0 Adults. Good luck." This is how it spreads inside startups.
3. **Optional GitHub / X "receipts."** Opt-in. Read public signals (commit timing and volume, review-to-commit ratio, CI and infra work, posting patterns) and produce a card comparing the quiz with the receipts: "You say SRE. Your GitHub says Slop Cannon." The contradiction is the fun part. Don't store tokens. The Signal design study already sketched this.
