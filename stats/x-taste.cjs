// Offline only. Pass scrubbed items from samplePosts. Do not pass a prior verdict
// to taste(): the editorial read must be blind to the four-way classification.
const { guardrails, object, safeCopy, gateway } = require("./x-model.cjs");

const prompt = `${guardrails}
Find evidence of editorial taste. What did this writer choose to put in front of someone, out of everything they could have chosen? Why is it worth that person's attention?
A selection can be a find, a recommendation, a juxtaposition, or a telling detail pulled from a much bigger story. Look for the author's own specific judgment about why this example matters to readers. They need not literally say "you should read this". The audience benefit must be apparent in the words given. Don't guess at a missing link or parent.
Skip news alone, favorites without reasons, jokes, pithy analogies, interesting opinions, proposals for new products, diagnosing causes or weighing consequences alone. Making a clever point does not itself demonstrate selection. Ask whether the chosen thing is what the author wants someone else to notice.
Give up to four strongest independent examples, one per subject or event. No minimum. Give an empty array when warranted. For each, cite its input number and paraphrase what was singled out and why a reader would care in one sentence under 22 words. No verbatim phrases or invented audiences.`;
const verify = `${guardrails}
Independently audit these numbered candidates. Return only the numbers that pass BOTH checks:
1. The writer spotlights something already out there that a reader might miss, and gives a specific reason to notice it. An imagined product or proposed feature fails, as does a quip, analogy, bare preference, news report, general critique, or explanation without a choice. Do not invent a missing audience benefit. Personal aesthetic observations about a particular existing detail can qualify.
2. Group all retellings of the same find, event or detail as ONE example even if reworded. Within each group keep only the strongest supported post. Never count a second mention of the same attraction or recommendation.
Work only from supplied texts. Return an empty list if none pass.`;
const schema = object({
  examples: {
    type: "array",
    items: object({
      post: { type: "integer" },
      observation: { type: "string" },
    }),
  },
});

async function taste(items, handle, token, request = fetch) {
  if (!token || items.length < 5 || items.length > 50) return null;
  const infer = gateway(request, token, AbortSignal.timeout(32000));
  const result = await infer(
    "editorial",
    prompt,
    schema,
    items.map(({ text }, i) => ({ post: i + 1, text })),
    0,
    650,
  );
  if (!Array.isArray(result?.examples) || result.examples.length > 4)
    return null;
  const safe = safeCopy(items, handle);
  const seen = new Set();
  const examples = [];
  for (const e of result.examples) {
    if (!Number.isInteger(e?.post) || !items[e.post - 1]) return null;
    const key = items[e.post - 1].text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\p{P}\s]+/gu, " ")
      .trim();
    if (!key || seen.has(key) || !safe(e.observation, 200)) continue;
    const observation = e.observation.trim();
    if (examples.some((x) => x.observation === observation)) continue;
    examples.push({ post: e.post, observation });
    seen.add(key);
  }
  if (result.examples.length && !examples.length) return null;
  if (!examples.length) return { examples };
  const audit = await infer(
    "selected",
    verify,
    object({ keep: { type: "array", items: { type: "integer" } } }),
    examples.map(({ post }) => ({ post, text: items[post - 1].text })),
    0,
    150,
  );
  if (
    !Array.isArray(audit?.keep) ||
    audit.keep.some((n) => !examples.some((e) => e.post === n))
  )
    return null;
  return { examples: examples.filter((e) => audit.keep.includes(e.post)) };
}

// Reverse positions are local to that reading. Compare source positions, not
// generated wording. A failed pass is different from finding no evidence.
function agreement(forward, reverse, length) {
  if (!forward || !reverse) return null;
  const back = new Set(reverse.examples.map((e) => length + 1 - e.post));
  const examples = forward.examples.filter((e) => back.has(e.post));
  const signal =
    examples.length >= 2
      ? "repeated"
      : examples.length
        ? "single"
        : forward.examples.length || reverse.examples.length
          ? "unstable"
          : "none";
  return { signal, examples };
}

module.exports = { taste, agreement };
