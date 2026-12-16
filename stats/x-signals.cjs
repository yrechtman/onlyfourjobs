// Future combined scorer. This reads scrubbed posts, never a handle, previous
// verdict or quiz answers. Keep the display reader's prompt independent.
const { object, gateway, guardrails } = require("./x-model.cjs");
const axes = ["hot", "slop", "sre", "adult"];
const topics = ["shipping", "explaining", "community", "judgment", "tooling"];
const scale = { type: "integer", minimum: 0, maximum: 10 };
const vector = (keys) =>
  object(Object.fromEntries(keys.map((k) => [k, scale])));
const signalSchema = {
  axes: vector(axes),
  rubric: vector(topics),
  editorialPicks: {
    type: "array",
    items: object({
      post: { type: "integer" },
      strength: { type: "string", enum: ["hint", "clear"] },
    }),
  },
};

const instructions = `${guardrails}
Measure independent tendencies, never select a winner. Rate each from 0 to 10. 0 means absent, 1–3 a clue, 4–6 one clear instance or several hints, 7–10 a strong recurring pattern. Only use what the author contributes. Count retellings once. Ignore titles, post volume, blunt reactions and missing context.
hot: Anticipates who will care, finds an angle that resonates, wins someone over or brings people together. An entertaining analogy alone is weak evidence.
slop: Improvises a shortcut, makes a first version or riffs on what could exist. A concrete proposal counts even before anything ships.
sre: Tests a claim, isolates a mechanism, fixes or prevents a failure. Any topic can show this.
adult: Weighs consequences, chooses limits, protects a commitment or calls out a tradeoff.
Rate the subjects separately. Shipping means demos and trying things. Explaining includes teaching. Community includes hiring and connecting people. Judgment includes warnings and tradeoffs. Tooling includes incidents, fixes and tools.
editorialPicks is NOT a list of the best posts or evidence for the ratings. Most timelines should have editorialPicks: []. This field asks only about the author's curation of an existing work, product, object or example for someone else to discover.
Examples that give []: a bug fix, suggested experiment, analogy, advice, dashboard the author built, personal decision, or comparing two courses of action. Even if these are strong evidence for an axis, skip them here.
Example of clear curation: "out of the entire exhibition the coat rack is the thing to see, it tells you who lived here". Example of a hint: "the best part is the third footnote on page 8".
Editorial selection is a separate signal that can coexist with any style. Do not increase a style score just because something was selected. Default to [] when nothing qualifies. Cite up to three independent picks, strongest first. A single one counts. A hint points readers to a specific existing find, juxtaposition or overlooked detail. A clear pick shows why it matters, including a personal aesthetic interpretation. An implicit recommendation can qualify. Distinguish finding something from inventing it. An action, proposal, diagnosis, joke, opinion, bare favorite or news item alone is insufficient. Never assume what is in a missing link, quote or reply parent.`;

async function extractSignals(items, token, request = fetch) {
  if (!token || !Array.isArray(items) || items.length < 5 || items.length > 25)
    return null;
  const infer = gateway(request, token, AbortSignal.timeout(15000));
  const result = await infer(
    "signals",
    instructions,
    object(signalSchema),
    items.map(({ text }, i) => ({ post: i + 1, text })),
    0,
    360,
  );
  return features(items, result);
}

function checked(keys, value) {
  if (
    !value ||
    Object.keys(value).length !== keys.length ||
    !keys.every(
      (k) => Number.isInteger(value[k]) && value[k] >= 0 && value[k] <= 10,
    )
  )
    return null;
  return Object.fromEntries(keys.map((k) => [k, value[k]]));
}

function tasteLevel(items, selections) {
  if (!Array.isArray(selections) || selections.length > 3) return null;
  const seen = new Set();
  let clear = 0;
  for (const entry of selections) {
    if (
      !Number.isInteger(entry?.post) ||
      !items[entry.post - 1] ||
      !["hint", "clear"].includes(entry.strength)
    )
      return null;
    const key = items[entry.post - 1].text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\p{P}\s]+/gu, " ")
      .trim();
    if (!key || seen.has(key)) return null;
    seen.add(key);
    if (entry.strength === "clear") clear++;
  }
  if (!seen.size) return 0;
  if (clear && seen.size >= 2) return 3;
  return clear || seen.size >= 2 ? 2 : 1;
}
function features(items, result) {
  const ratings = checked(axes, result?.axes);
  const rubric = checked(topics, result?.rubric);
  if (!ratings || !rubric) return null;
  const counts = {
    total: items.length,
    originals: 0,
    replies: 0,
    threads: 0,
    quotes: 0,
  };
  const formats = new Map([
    ["post", "originals"],
    ["reply", "replies"],
    ["thread", "threads"],
    ["quote", "quotes"],
  ]);
  for (const { format } of items) {
    if (!formats.has(format)) return null;
    counts[formats.get(format)]++;
  }
  return {
    version: "x-signals-v1",
    counts,
    axes: ratings,
    rubric,
    taste: tasteLevel(items, result.editorialPicks),
  };
}
module.exports = { extractSignals };
