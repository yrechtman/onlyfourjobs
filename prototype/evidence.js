// A per-deck snapshot. The score answers "which job?". These weights answer
// "which two moments say the most about this person?". Never award points here.
function playerEvidence(game, answers, report, github, x) {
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
  function add(key, role, headline, a, b, priority = 1) {
    const refs = [a, b].map(r => r.round);
    const support = publicFacts.filter(f => f.role === role);
    const sources = new Set(support.map(f => f.source));
    // Require two distinct quiz moments. A specific collision outranks an
    // ordinary pair. One vote per corroborating source, never per post/commit.
    const rank = priority * 3 + (report.id === "smooth" ? 0 :
      role === report.id ? 4 : role === report.runner ? 2 : 0) + sources.size;
    candidates.push({ key, role, headline, refs, rank });
  }

  // Follow one decision through a different part of the week. The conditions
  // cite positive actions, not guesses about why someone missed a timed tap.
  if (launch.kind === "party") {
    if (launch.choice === "aaa" && review.choice === "slop")
      add("beer", "slop", "You’ll finish the expense report right after you start another round.", review, launch, 3);
    if (launch.choice === "bbb" && automate.guilty)
      add("playlist", "sre", "You’re prepared for two kinds of downtime. One involves a DJ.", automate, launch, 3);
    if (launch.choice === "abb" && open.choice === "adult")
      add("mute", "adult", "You spent Monday taking away Max’s phone and Friday taking away his mic.", open, launch, 3);
    if (launch.choice === "baa" && link.guilty)
      add("neighbors", "hot", "You can pitch a party to the people trying to shut it down.", link, launch, 3);
    if (launch.choice === "bba" && review.choice === "adult")
      add("aux", "adult", "You let Priya make the call. She picked the next song.", review, launch, 3);
    if (launch.choice === "aba" && speed.picks[4] === "Pitch it")
      add("karaoke", "hot", "You’ll pitch in any key.", speed, launch, 2);
  }
  if (launch.kind === "live") {
    if (launch.choice === "slop" && review.choice === "slop")
      add("live-test", "slop", "You finished the demo by starting a second one.", review, launch, 3);
    if (launch.choice === "sre" && automate.guilty)
      add("rehearsal", "sre", "Even your spontaneous moments have a backup.", automate, launch, 2);
    if (launch.choice === "adult" && open.choice === "adult")
      add("correction", "adult", "You spent Monday and Friday translating Max into something the company could afford.", open, launch, 3);
    if (launch.choice === "hot" && deal.choice === "adult")
      add("lifetime", "hot", "You asked what one customer would cost. Then you comped 4,812.", deal, launch, 3);
    if (launch.choice === "hot" && link.guilty)
      add("guest-list", "hot", "You turn a mailing list into a guest list.", link, launch, 2);
  }
  if (calendar.choice === "adult" && edits.has("priya"))
    add("public-credit", "hot", "You traded Priya’s 1:1 for a shoutout to 4,812 people.", calendar, launch, 3);
  if (calendar.choice === "sre" && automate.guilty)
    add("postmortem", "sre", "You’ll spend all day automating a task. The postmortem got bumped.", automate, calendar, 2);
  if (calendar.choice === "slop" && deal.choice === "slop")
    add("hack-hour", "slop", "Apparently hack hour starts when someone mentions $100k.", calendar, deal, 2);
  if (calendar.choice === "hot" && speed.picks[1] === "Dinner")
    add("coffee", "hot", "You have openings for dinner. Coffee is a tougher sell.", calendar, speed, 1);
  if (demo.guilty && automate.guilty)
    add("argument", "sre", "You’ll automate five minutes of work and prototype your side of an argument.", automate, demo, 1);
  if (demo.guilty && killed.guilty)
    add("sunk-cost", "adult", "You can win the argument to build it and still pull the plug.", demo, killed, 1);
  if (review.choice === "slop" && edits.has("next"))
    add("sequel", "slop", "You think announcing v2 counts as finishing v1.", review, launch, 3);
  if (review.choice === "adult" && edits.has("priya"))
    add("credit", "adult", "Priya gets the credit. She’s still waiting for the deciding vote.", review, launch, 2);
  if (review.choice === "hot" && speed.picks[0] === "Demo")
    add("doc", "hot", "You’re hoping a really good demo counts as documentation.", review, speed, 2);
  if (review.choice === "sre" && automate.guilty)
    add("one-off", "sre", "Once is a recurring problem if you believe in yourself.", review, automate, 2);
  if (review.choice === "hot" && edits.has("reply"))
    add("inbox", "hot", "Your documentation lives in your inbox. You just invited 4,812 more people in.", review, launch, 3);
  if (link.guilty && edits.has("priya"))
    add("byline", "hot", "You see something good and immediately think of a name.", link, launch, 2);
  if (open.choice === "slop" && deal.choice === "adult")
    add("promise", "adult", "Two days early? Sure. Break a promise to 600 people? Pass.", open, deal, 2);
  if (deal.choice === "adult" && edits.has("free"))
    add("forever", "adult", "You have a very specific problem with the word “forever.”", deal, launch, 2);
  if (deal.choice === "slop" && first === "demo")
    add("demo-first", "slop", "The demo is your answer to both sales and marketing.", deal, launch, 2);
  if (demo.guilty && laptop.choice === "slop")
    add("meeting", "slop", "You’re building the answer while everyone else is still wording the question.", demo, laptop, 2);
  if (laptop.choice === "adult" && review.choice === "adult")
    add("comments", "adult", "You’re ready to let Priya decide. Just 38 quick comments first.", laptop, review, 2);
  if (automate.guilty && laptop.choice === "sre")
    add("column-f", "sre", "You’ll automate the whole company. Just leave column F alone.", automate, laptop, 2);
  if (demo.guilty && deal.choice === "slop")
    add("prototype", "slop", "You’re going to make something either way. The $100k is a nice touch.", demo, deal);
  if (killed.guilty && deal.choice === "adult")
    add("exit", "adult", "You’ll kill your own idea before you let a customer buy the roadmap.", killed, deal);
  if (edits.has("tenfold") && edits.has("rival") && edits.has("free") && open.choice === "adult")
    add("legal", "adult", "Max got one unsupervised tweet. You took a red pen to everything after that.", open, launch, 2);
  if (link.guilty && final.text === "Nobody showed up.")
    add("audience", "hot", "You already know who you’re sending this result to.", link, final, 2);
  if (speed.picks[2] === "Root cause" && final.text === "The same bug is back. Third time.")
    add("repeat", "sre", "You take a recurring bug personally by the third appearance.", speed, final, 2);

  // All eight branches support a fallback, even with every timer skipped.
  const branches = {
    "slop/slop": "You treat an accidental launch date as a binding contract.",
    "slop/sre": "You’re comfortable moving fast right up until someone gets locked in.",
    "sre/slop": "You found the failure point. Then you went around it with a Google Form.",
    "sre/sre": "You can spot an all-nighter coming. You’ll still volunteer for it.",
    "hot/hot": "Your emergency contact list is a dinner seating chart.",
    "hot/adult": "You’ll talk to anyone. First you want to know what they can print.",
    "adult/hot": "You know exactly when a company-wide crisis needs a DM.",
    "adult/sre": "You like your public statements backed by a login history.",
  };
  const branch = open.choice + "/" + crisis.choice;
  add(branch, crisis.choice, branches[branch], open, crisis, 0);
  candidates.sort((a, b) => b.rank - a.rank);
  const pick = candidates[0];

  function proof(n) {
    const r = rounds[n - 1];
    if (r.kind === "confess") return "Guilty · " + r.prompt;
    if (r === calendar) return "Canceled · " + r.text;
    if (r === review) return "Manager · “" + r.text + "”";
    if (r === laptop) return "Laptop · " + r.text;
    if (r === speed) return "Speed round · " + ({
      karaoke: "Pitch it over Build it", coffee: "Dinner over Dashboard", doc: "Demo over Doc", repeat: "Root cause over Workaround",
    })[pick.key];
    if (r.kind === "party") return "Party · " + r.picks[2];
    if (r.kind === "live") return "Live demo · " + r.first + " → " + r.text;
    if (r === launch) return "Launch email · " + ({
      "public-credit": "Gave Priya a shoutout.", sequel: "Teased v2.", credit: "Gave Priya a shoutout.",
      inbox: "Invited everyone to reply.", byline: "Gave Priya a shoutout.", forever: "Cut “Free forever.”",
      "demo-first": "Attached the demo first.", legal: "Cut all three sales claims.",
    })[pick.key];
    return (r === final ? "Friday" : r.prompt) + " · “" + r.text + "”";
  }
  // Include a single labeled example. Prefer an unused third X observation
  // over repeating one from the X comparison card.
  const available = publicFacts.filter(f => f.text.length <= 125 &&
    (f.role === pick.role || f.role === report.id || f.role === report.runner));
  const extra = available.sort((a, b) => Number(b.role === pick.role) - Number(a.role === pick.role) ||
    Number(b === publicFacts.at(-1)) - Number(a === publicFacts.at(-1)))[0];
  return {
    version: 1, rounds, publicFacts, candidates, pick,
    lines: pick.refs.map(proof), extra: extra || null,
  };
}
if (typeof module !== "undefined") module.exports = { playerEvidence };
