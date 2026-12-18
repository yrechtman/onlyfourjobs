// Break ties with the whole answer path. The browser, agent links and roundup
// can all rebuild it without a session ID, a clock or any profile information.
function pickCover(captions, rounds) {
  const choices = rounds.map(r => r.choice ?? r.guilty ?? r.picks);
  let hash = 0x811c9dc5;
  for (const c of JSON.stringify(choices))
    hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return captions[Math.floor(hash / 2 ** 32 * captions.length)];
}

// Cover copy uses only the selected options. Each line break is part of the joke.
// Lead with contradictions, then a distinctive choice. Never infer a timed skip.
function portraitCaption(id, rounds) {
  const [open, link, thread, crisis, calendar, automate, deal, speed, demo, laptop,
    review, killed, final, launch] = rounds;
  if (launch.kind !== "party") return null;
  const party = launch.choice;
  const [format, dinner, fix, reply, pitch, plan] = speed.picks;

  if (id === "sre") {
    if (automate.guilty && open.choice === "sre" && crisis.choice === "slop")
      return ["you automate five-minute tasks.", "you’ll enter 600 names by hand."];
    if (laptop.choice === "sre" && thread.choice === "sre")
      return ["you challenged Excel to a race.", "your company runs on column F."];
    if (open.choice === "sre" && party.startsWith("b"))
      return ["you load-tested signup.", "then you load-tested a party."];
    if (fix === "Workaround" && plan === "Runbook")
      return ["you’re why the workaround", "has a user manual."];
    if (party === "bbb")
      return ["you’re on call", "for the aux cord."];
    if (laptop.choice === "sre")
      return ["your company has a single", "point of failure. it’s column F."];
    if (thread.choice === "sre")
      return ["someone heckled you online.", "you asked for their spreadsheet."];
    if (final.text === "The same bug is back. Third time.")
      return ["by the third time, the bug", "is a personal matter."];
    if (automate.guilty)
      return ["you saved five minutes.", "it only took all day."];
    if (review.choice === "sre")
      return ["it happened once.", "you built infrastructure."];
    if (crisis.choice === "sre" && open.choice === "sre")
      return ["your plan for an 8am test", "was to stay up until 8am."];
  }
  if (id === "slop") {
    if (calendar.choice === "slop" && deal.choice === "slop")
      return ["you canceled hack hour.", "$100k cleared your calendar."];
    if (thread.choice === "slop" && deal.choice === "slop")
      return ["import by dinner. export by friday.", "when do you eat?"];
    if (review.choice === "slop" && final.text === "What we’re building next.")
      return ["v1 hasn’t launched.", "you’re already bored of v2."];
    if (laptop.choice === "slop")
      return ["the demo was ready before", "the meeting about it ended."];
    if (party === "aaa" && deal.choice === "slop")
      return ["you’ll build an export for $100k.", "you’ll pay for the beer yourself."];
    if (demo.guilty && format === "Doc")
      return ["you picked docs over demos.", "until there’s an argument."];
    if (demo.guilty && killed.guilty)
      return ["you’ve built things out of spite", "and killed things you loved."];
    if (demo.guilty)
      return ["you could’ve said “i disagree.”", "you built a demo."];
    if (party === "aaa")
      return ["you just led the company’s", "first round. of beers."];
    if (open.choice === "slop" && crisis.choice === "slop")
      return ["you shipped two days early.", "logout ships separately."];
    if (fix === "Workaround" && format === "Demo")
      return ["the workaround", "is now the demo."];
    if (thread.choice === "slop")
      return ["one bad comment and suddenly", "Excel import ships tonight."];
  }
  if (id === "hot") {
    // Several of the most common Hot answers also score heavily. Let every
    // matching pair compete instead of giving the first one the whole cover.
    const captions = [];
    if (open.choice === "hot" && party.startsWith("a"))
      captions.push(["you made a waitlist.", "now you’re waiting on them."]);
    if (open.choice === "hot" && crisis.choice === "adult")
      captions.push(["first you build buzz.", "then it’s off the record."]);
    if (open.choice === "hot" && crisis.choice === "hot" && dinner === "Dinner")
      captions.push(["dinner with you counts", "as a press briefing."]);
    if (open.choice === "hot" && crisis.choice === "hot" && dinner === "Dashboard")
      captions.push(["you picked the dashboard.", "dinner got you press."]);
    if (open.choice === "adult" && crisis.choice === "hot")
      captions.push(["your crisis comms plan", "is one very good dm."]);
    if (calendar.choice === "hot" && dinner === "Dinner")
      captions.push(["no time for coffee.", "wide open for dinner."]);
    if (calendar.choice === "adult" && party === "bba")
      captions.push(["priya lost her 1:1.", "she got the whole room."]);
    if (link.guilty && automate.guilty)
      captions.push(["five minutes? automate it.", "every pitch? handmade."]);
    if (link.guilty && open.choice === "slop" && crisis.choice === "sre")
      captions.push(["600 apology emails.", "600 different openings."]);
    if (link.guilty && open.choice === "sre" && crisis.choice === "slop")
      captions.push(["600 names by hand.", "a custom pitch for each."]);
    if (deal.choice === "slop" && reply === "Yes, and")
      captions.push(["your “yes, and” cost", "600 people the free plan."]);
    if (deal.choice === "adult" && pitch === "Pitch it")
      captions.push(["they pitched you $100k.", "you pitched them monday."]);
    if (thread.choice === "hot" && demo.guilty)
      captions.push(["you win arguments", "in landscape mode."]);
    if (thread.choice === "sre" && party.startsWith("a"))
      captions.push(["you can draw a crowd", "for a spreadsheet race."]);
    if (review.choice === "hot") {
      if (format === "Doc")
        captions.push(["you prefer docs.", "writing them is different."]);
      if (laptop.choice === "adult")
        captions.push(["38 comments on a doc.", "where’s yours?"]);
      if (laptop.choice === "hot")
        captions.push(["the doc exists.", "it’s a group chat."]);
      if (thread.choice === "hot")
        captions.push(["they asked for a doc.", "you made a trailer."]);
      if (thread.choice === "adult")
        captions.push(["you closed hacker news.", "now open google docs."]);
      if (thread.choice === "slop")
        captions.push(["excel import by dinner.", "docs by popular demand."]);
    }
    if (party === "aba" && pitch === "Pitch it")
      captions.push(["you can pitch the company", "in its original key."]);
    if (party === "abb" && pitch === "Pitch it")
      captions.push(["you love a good pitch.", "max’s cost $50 to stop."]);
    if (party === "baa")
      captions.push(["you turned a noise complaint", "into a warm intro."]);
    if (final.text === "Nobody showed up." && party.startsWith("a"))
      captions.push(["eight people showed up.", "you texted the whole planet."]);
    if (final.text === "Nobody showed up." && party.startsWith("b"))
      captions.push(["you sold out the room", "by picking a smaller one."]);
    if (final.text === "Our biggest customer is quietly upset." && party.startsWith("a"))
      captions.push(["150 people texted back.", "you noticed who went quiet."]);
    if (final.text === "Can you intro me to our dream customer?" && party === "abb")
      captions.push(["you asked max for an intro.", "then paid $50 to mute him."]);
    if (captions.length) return pickCover(captions, rounds);
  }
  if (id === "adult") {
    if (open.choice === "adult" && party === "abb")
      return ["you muted the CEO twice.", "the second time cost $50."];
    if (review.choice === "adult" && party === "bba")
      return ["you finally let Priya decide.", "she played “Toxic” twice."];
    if (calendar.choice === "adult" && party === "bba")
      return ["you canceled her 1:1.", "you gave her the aux cord."];
    if (laptop.choice === "adult")
      return ["you left 38 of 40 comments.", "love the restraint."];
    if (party === "abb")
      return ["$50 to mute the CEO.", "best money you ever spent."];
    if (open.choice === "adult" && crisis.choice === "sre")
      return ["you made the CEO delete it.", "then you checked the logs."];
    if (final.text === "What are we cutting?" && killed.guilty)
      return ["you killed your own project.", "now you’re coming for theirs."];
    if (review.choice === "adult" && plan === "Gut call")
      return ["you trust your gut.", "Priya’s is still in beta."];
    if (killed.guilty && deal.choice === "adult")
      return ["you can say no to $100k.", "you can even say no to yourself."];
    if (killed.guilty)
      return ["you killed your own pet project.", "please teach a founder."];
    if (review.choice === "adult")
      return ["you’re ready to let Priya decide.", "as soon as she agrees with you."];
    if (open.choice === "adult")
      return ["the CEO hit send.", "you became the adult."];
    if (deal.choice === "adult")
      return ["you told $100k", "it could wait until monday."];
  }
  // A party decision always exists, even for Smooth or a profile-adjusted result.
  return {
    aaa: ["your company raised a round.", "it’s on your credit card."],
    aab: ["you pulled the CEO out of a pitch", "to close a deal on beer."],
    aba: ["you know the pitch deck", "well enough to sing backup."],
    abb: ["you paid $50 to end a pitch.", "where do we send our half?"],
    baa: ["the neighbors came to complain.", "you put them on the guest list."],
    bab: ["you escalated a noise complaint", "all the way to the roof."],
    bba: ["you gave the new hire the aux.", "“Toxic” played twice."],
    bbb: ["you had a plan B for the DJ.", "it was your 2014 running mix."],
  }[party];
}

// The second beat completes the joke. Its key identifies a pair of choices,
// never a score. The same fixed copy gives the profile writer its scene.
const readBeats = {
  beer: [
    "You’ll finish the expense report right after you start another round.",
    "Your manager finally got you to close a tab. It just happened to be the bar tab.",
  ],
  playlist: [
    "You’re prepared for two kinds of downtime. One involves a DJ.",
    "Your disaster recovery plan has a beat you can dance to.",
  ],
  mute: [
    "By Friday, you’d found the mute button for your CEO.",
    "Some founders get an executive coach. Yours got parental controls and a DJ on your payroll.",
  ],
  neighbors: [
    "You can pitch a party to the people trying to shut it down.",
    "Somewhere between the buzzer and the door, a noise complaint became a plus-one.",
  ],
  aux: [
    "You’re getting the hang of delegating.",
    "Priya has the aux cord. You’re still standing close enough to hit skip.",
  ],
  karaoke: [
    "You’ll pitch in any key.",
    "You’ve waited your whole career for a room where everyone has to look at the slides and sing along.",
  ],
  "live-test": [
    "You finished the demo by starting a second one.",
    "For most people, sharing their screen is the scary part. For you it’s having to stop editing.",
  ],
  rehearsal: [
    "Even your spontaneous moments have a backup.",
    "You’re the reason the live demo has a stunt double.",
  ],
  correction: [
    "You spent Monday and Friday translating Max into something the company could afford.",
    "If Max ever writes a memoir, you’re getting the first draft and a very thick marker.",
  ],
  lifetime: [
    "You asked what one customer would cost. Then you comped 4,812.",
    "Apparently the hardest part of a lifetime deal is being alone with a microphone.",
  ],
  "guest-list": [
    "You turn a mailing list into a guest list.",
    "You’d put the entire waitlist on the door and still remember who brought whom.",
  ],
  "public-credit": [
    "You traded Priya’s 1:1 for a shoutout to 4,812 people.",
    "Priya finally got some time with you. So did everyone in her inbox.",
  ],
  postmortem: [
    "You found a way to save five minutes. It took all day.",
    "Good thing you cleared an hour by canceling the meeting about what went wrong last time.",
  ],
  "hack-hour": [
    "Apparently hack hour starts when someone mentions $100k.",
    "Your calendar says you’re booked solid. Your calendar has never met a customer with a wire transfer.",
  ],
  coffee: [
    "You’re booked solid until somebody mentions dinner.",
    "Coffee gets you one conversation. A table for six comes with five introductions.",
  ],
  serendipity: [
    "You’ve automated the chance encounter.",
    "You know somebody at every dinner. You’d just like a push notification when they walk in.",
  ],
  introductions: [
    "Your pitch deck has a seating chart.",
    "You know exactly which two people need to meet. Somehow you end up sitting between them.",
  ],
  rebuttal: [
    "Your shortest rebuttal is a working prototype.",
    "The other person is still typing. You’re already sending them a password reset.",
  ],
  insurance: [
    "You’d rehearse a fire drill.",
    "Plan B looks great. You just want to try it once with the lights off.",
  ],
  veto: [
    "You can say no in six figures.",
    "You’ll let a perfectly good deal walk away if it means keeping a promise you made for free.",
  ],
  handoff: [
    "You’d delegate the final call and keep a finger on the buzzer.",
    "You’re here to listen. You even wrote down what you’re hoping to hear.",
  ],
  disposable: [
    "Even your throwaway demos have a maintenance plan.",
    "You’re going to win this argument. You’re also going to be on call for it.",
  ],
  argument: [
    "You’ll automate five minutes of work and prototype your side of an argument.",
    "Some people rehearse arguments in the shower. Yours have release notes.",
  ],
  "sunk-cost": [
    "You can win the argument to build it and still pull the plug.",
    "The most dangerous person in the room is the one who knows exactly how good the demo was.",
  ],
  sequel: [
    "You think announcing v2 counts as finishing v1.",
    "The end credits are still rolling and you’re already asking who wants to see the trailer.",
  ],
  credit: [
    "Priya gets the credit. She’s still waiting for the deciding vote.",
    "You’re happy to put her name in lights. The light switch stays on your side of the room.",
  ],
  doc: [
    "You’re hoping a really good demo counts as documentation.",
    "The day you go on vacation, somebody’s going to have to figure out how to search a conversation with you.",
  ],
  "one-off": [
    "Once is a recurring problem if you believe in yourself.",
    "By the time anyone says ‘let’s never do that again,’ you’ve made it a button.",
  ],
  inbox: [
    "Your documentation lives in your inbox. You just invited 4,812 more people in.",
    "If the company ever hires a technical writer, their first assignment will be following you around with a tape recorder.",
  ],
  byline: [
    "You see something good and immediately think of a name.",
    "You read the credits like other people read the menu. You already know who would love this.",
  ],
  promise: [
    "Two days early? Sure. Break a promise to 600 people? Pass.",
    "Deadlines are flexible. Apparently the pinky swear with six hundred strangers is the one thing in writing.",
  ],
  forever: [
    "You have a very specific problem with the word “forever.”",
    "Some people read the fine print. You’re the reason there’s a Monday morning version of it.",
  ],
  "demo-first": [
    "The demo is your answer to both sales and marketing.",
    "Sales wants a deck. Marketing wants a launch plan. They’re both getting the same link.",
  ],
  meeting: [
    "You’re building the answer while everyone else is still wording the question.",
    "Some people wait for a pause to jump in. You wait for the page to load.",
  ],
  comments: [
    "You’re ready to let Priya decide. Just 38 quick comments first.",
    "Somewhere in that doc are two comments from other people. It must be killing you to leave them unanswered.",
  ],
  "column-f": [
    "You’ll automate the whole company. Just leave column F alone.",
    "You’d happily replace yourself with a button. Whoever touches that spreadsheet still has to go through you.",
  ],
  prototype: [
    "You’re going to make something either way. The $100k is a nice touch.",
    "Some people need a budget to get started. You’ll take a sufficiently annoying opinion.",
  ],
  exit: [
    "You’ll kill your own idea before you let a customer buy the roadmap.",
    "You know the exact sound a great idea makes when it starts getting expensive.",
  ],
  legal: [
    "Max got one unsupervised tweet. You took a red pen to everything after that.",
    "You can hear a screenshot being taken from three rooms away.",
  ],
  audience: [
    "You already know who you’re sending this result to.",
    "You’re mentally rewriting the invitation for each person while everyone else is still counting empty chairs.",
  ],
  repeat: [
    "You take a recurring bug personally by the third appearance.",
    "At this point you could pick that bug out of a lineup. You’d still want to know who drove it there.",
  ],
  "slop/slop": [
    "You treat an accidental launch date as a binding contract.",
    "You’ve got twenty minutes to fix logout. Until then, the retention numbers are unbelievable.",
  ],
  "slop/sre": [
    "You’re comfortable moving fast right up until someone gets locked in.",
    "You’re happy to open the doors early. You’d just like the people inside to be able to leave.",
  ],
  "sre/slop": [
    "You found the failure point. Then you went around it with a Google Form.",
    "When signup breaks at two hundred, the next four hundred get the world’s most personal onboarding.",
  ],
  "sre/sre": [
    "You can spot an all-nighter coming. You’ll still volunteer for it.",
    "Some people set an alarm for eight. You’ll be there to watch the clock turn over.",
  ],
  "hot/hot": [
    "Your emergency contact list is a dinner seating chart.",
    "The demo runs on one laptop and the launch runs on somebody you sat next to over dinner.",
  ],
  "hot/adult": [
    "You’ll talk to anyone. First you want to know what they can print.",
    "You got a reporter onto the waitlist. Now you’ve got fifteen minutes to keep the waitlist out of the paper.",
  ],
  "adult/hot": [
    "You know exactly when a company-wide crisis needs a DM.",
    "The screenshot is already out there. Give you ten minutes and you might get the guy who posted it to do the correction.",
  ],
  "adult/sre": [
    "You like your public statements backed by a login history.",
    "Max can delete the tweet. He’s going to have a much harder time deleting the login history.",
  ],
};

// A per-deck snapshot. The score answers "which job?". These weights answer
// "which two moments say the most about this person?". Never award points here.
function playerEvidence(game, answers, report, github, x, replayProfile = false) {
  const rounds = game.trace(answers);
  const [open, link, , crisis, calendar, automate, deal, speed, demo, laptop,
    review, killed, final, launch] = rounds;
  const edits = new Set(launch.edits);
  const first = launch.edits?.[0];
  const publicFacts = [];

  // Only use paraphrases cleared by the existing readers. Keep titles, URLs,
  // account names and free text out of the snapshot, including on cache hits.
  function clean(text) {
    return typeof text === "string" && text.trim().length >= 8 &&
      text.length <= 190 && !/[<>@\p{C}]|https?:|www\.|\b\w+\.\w{2,}\b/iu.test(text) &&
      text.split(/\s+/).every(word => word.length <= 24);
  }
  if (github?.state === "read" && game.ids.includes(github.subject) &&
      Number.isInteger(github.sampled) && github.sampled >= 3 && github.sampled <= 20 &&
      clean(github.evidence)) {
    // The concrete examples describe what they worked on. The activity-based
    // GitHub verdict can differ, so use the subject axis for these examples.
    publicFacts.push({ source: "GitHub", role: github.subject, text: github.evidence.trim() });
  }
  if (x?.mode === "ai" && game.ids.includes(x.id) && Number.isInteger(x.total) &&
      x.total >= 5 && x.total <= 25 && Array.isArray(x.examples)) {
    const seen = new Set(), examples = [];
    for (const e of x.examples.slice(0, 3)) {
      if (!Number.isInteger(e?.post) || e.post < 1 || e.post > x.total ||
          seen.has(e.post) || !clean(e.observation)) continue;
      const text = e.observation.trim();
      if (examples.some(p => p.text.toLowerCase() === text.toLowerCase())) continue;
      seen.add(e.post);
      examples.push({ source: "X", role: x.id, post: e.post, text });
    }
    if (examples.length >= 2) publicFacts.push(...examples);
  }

  const candidates = [];
  function add(key, role, a, b, priority = 1) {
    const headline = readBeats[key][0];
    const refs = [a, b].map(r => r.round);
    const support = publicFacts.filter(f => f.role === role);
    const sources = new Set(support.map(f => f.source));
    // Require two distinct quiz moments. A specific collision outranks an
    // ordinary pair. One vote per corroborating source, never per post/commit.
    const rank = priority * 3 + (report.id === "smooth" ? 0 :
      role === report.id ? (priority ? 6 : 4) : role === report.runner ? 2 : 0) + sources.size;
    candidates.push({ key, role, headline, refs, rank });
  }

  // Follow one decision through a different part of the week. The conditions
  // cite positive actions, not guesses about why someone missed a timed tap.
  if (launch.kind === "party") {
    if (launch.choice === "aaa" && review.choice === "slop")
      add("beer", "slop", review, launch, 3);
    if (launch.choice === "bbb" && automate.guilty)
      add("playlist", "sre", automate, launch, 3);
    if (launch.choice === "abb" && open.choice === "adult")
      add("mute", "adult", open, launch, 3);
    if (launch.choice === "baa" && link.guilty)
      add("neighbors", "hot", link, launch, 3);
    if (launch.choice === "bba" && review.choice === "adult")
      add("aux", "adult", review, launch, 3);
    if (launch.choice === "aba" && speed.picks[4] === "Pitch it")
      add("karaoke", "hot", speed, launch, 2);
  }
  if (launch.kind === "live") {
    if (launch.choice === "slop" && review.choice === "slop")
      add("live-test", "slop", review, launch, 3);
    if (launch.choice === "sre" && automate.guilty)
      add("rehearsal", "sre", automate, launch, 2);
    if (launch.choice === "adult" && open.choice === "adult")
      add("correction", "adult", open, launch, 3);
    if (launch.choice === "hot" && deal.choice === "adult")
      add("lifetime", "hot", deal, launch, 3);
    if (launch.choice === "hot" && link.guilty)
      add("guest-list", "hot", link, launch, 2);
  }
  if (calendar.choice === "adult" && edits.has("priya"))
    add("public-credit", "hot", calendar, launch, 3);
  if (calendar.choice === "sre" && automate.guilty)
    add("postmortem", "sre", automate, calendar, 2);
  if (calendar.choice === "slop" && deal.choice === "slop")
    add("hack-hour", "slop", calendar, deal, 2);
  if (calendar.choice === "hot" && speed.picks[1] === "Dinner")
    add("coffee", "hot", calendar, speed, 1);
  // The reporter from dinner plus a day spent automating a five-minute task.
  // Give the profile writer the overlap with the winning job, not just the runner-up.
  // A shared agent card can replay a selected scene without the original facts.
  const hasProfile = replayProfile || publicFacts.length > 0;
  if (hasProfile && report.id === "hot" && open.choice === "hot" &&
      crisis.choice === "hot" && automate.guilty)
    add("serendipity", "hot", crisis, automate, 2);
  // Extra angles for the profile read. Never infer an answer from a timeout.
  if (hasProfile) {
    if (link.guilty && speed.picks[1] === "Dinner")
      add("introductions", "hot", link, speed);
    if (demo.guilty && speed.picks[4] === "Build it")
      add("rebuttal", "slop", demo, speed);
    if (automate.guilty && speed.picks[5] === "Runbook")
      add("insurance", "sre", automate, speed);
    if (deal.choice === "adult" && speed.picks[3] === "No, but")
      add("veto", "adult", deal, speed);
    if (review.choice === "adult" && speed.picks[5] === "Gut call")
      add("handoff", "adult", review, speed);
    if (demo.guilty && review.choice === "sre")
      add("disposable", "sre", demo, review);
  }
  if (demo.guilty && automate.guilty)
    add("argument", "sre", automate, demo, 1);
  if (demo.guilty && killed.guilty)
    add("sunk-cost", "adult", demo, killed, 1);
  if (review.choice === "slop" && edits.has("next"))
    add("sequel", "slop", review, launch, 3);
  if (review.choice === "adult" && edits.has("priya"))
    add("credit", "adult", review, launch, 2);
  if (review.choice === "hot" && speed.picks[0] === "Demo")
    add("doc", "hot", review, speed, 2);
  if (review.choice === "sre" && automate.guilty)
    add("one-off", "sre", review, automate, 2);
  if (review.choice === "hot" && edits.has("reply"))
    add("inbox", "hot", review, launch, 3);
  if (link.guilty && edits.has("priya"))
    add("byline", "hot", link, launch, 2);
  if (open.choice === "slop" && deal.choice === "adult")
    add("promise", "adult", open, deal, 2);
  if (deal.choice === "adult" && edits.has("free"))
    add("forever", "adult", deal, launch, 2);
  if (deal.choice === "slop" && first === "demo")
    add("demo-first", "slop", deal, launch, 2);
  if (demo.guilty && laptop.choice === "slop")
    add("meeting", "slop", demo, laptop, 2);
  if (laptop.choice === "adult" && review.choice === "adult")
    add("comments", "adult", laptop, review, 2);
  if (automate.guilty && laptop.choice === "sre")
    add("column-f", "sre", automate, laptop, 2);
  if (demo.guilty && deal.choice === "slop")
    add("prototype", "slop", demo, deal);
  if (killed.guilty && deal.choice === "adult")
    add("exit", "adult", killed, deal);
  if (edits.has("tenfold") && edits.has("rival") && edits.has("free") && open.choice === "adult")
    add("legal", "adult", open, launch, 2);
  if (link.guilty && final.text === "Nobody showed up.")
    add("audience", "hot", link, final, 2);
  if (speed.picks[2] === "Root cause" && final.text === "The same bug is back. Third time.")
    add("repeat", "sre", speed, final, 2);

  // All eight branches support a fallback, even with every timer skipped.
  const branch = open.choice + "/" + crisis.choice;
  add(branch, crisis.choice, open, crisis, 0);
  candidates.sort((a, b) => b.rank - a.rank);
  const pick = candidates[0];

  return {
    version: 2, rounds, publicFacts, candidates, pick,
    portrait: portraitCaption(report.id, rounds),
    story: readBeats[pick.key][1],
  };
}
if (typeof module !== "undefined") module.exports = { playerEvidence, readBeats };
