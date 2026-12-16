// Paid synthetic assessment. No X account data, lookups or database access.
const { cases } = require("./calibrate-x.cjs");
const { extractSignals } = require("./x-signals.cjs");
const extra = [
  [
    "pick among demos",
    "slop",
    [1, 3, 4],
    [
      "let's test the checkout by selling one shirt tonight",
      "of all those demos, watch the tiny refund animation. that pause tells you there's time to undo it",
      "we can run this with a shared sheet today",
      "I'll mock it up in an hour",
      "yep",
    ],
    [2],
  ],
  [
    "comparison with a reason",
    "sre",
    [1, 3, 5],
    [
      "the timeout only happens on a cold start",
      "look at the blank row in the appendix. it's the only place you can see which towns were left out",
      "did they control for return visits?",
      "wow",
      "I reproduced the issue with cache disabled",
    ],
    [2],
  ],
  [
    "taste alongside judgment",
    "adult",
    [1, 2, 5],
    [
      "pause the signup until someone owns support",
      "keep the evening shift even if the launch slips",
      "the one detail to look for is the handwritten receipt. it makes this whole set feel lived in",
      "right",
      "that deal costs us the right to walk away",
    ],
    [3],
  ],
  [
    "riff is not curation",
    "slop",
    [1, 2, 4],
    [
      "we should turn the lobby into a film festival",
      "imagine an app that turns receipts into comics",
      "nice",
      "i'll build a toy version on the train",
      "ok",
    ],
    [],
  ],
  [
    "reporting is not curation",
    null,
    [],
    [
      "New model ships on Friday",
      "New app released today",
      "event starts Monday",
      "another company announced",
      "new update",
    ],
    [],
  ],
  [
    "signal without verdict",
    null,
    [],
    [
      "look at the last frame of the trailer. the family photo explains the whole ending",
      "amazing",
      "ok",
      "what time",
      "i agree",
    ],
    [1],
  ],
];
const pickNames = ["ideas / curation", "ideas / taste without a pitch"];
const suite = cases
  .map(([name, target, support, lines]) => [
    name,
    target,
    support,
    lines,
    pickNames.includes(name) ? support : [],
  ])
  .concat(extra);
async function main() {
  const token = process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw Error("Development gateway identity required");
  const jobs = suite.flatMap((c) =>
    [false, true].map((reverse) => ({ c, reverse })),
  );
  let index = 0,
    passed = 0,
    errors = 0,
    spend = 0;
  async function worker() {
    while (index < jobs.length) {
      const {
        c: [name, , , lines, allowed],
        reverse,
      } = jobs[index++];
      const items = lines.map((text, i) => ({
        text,
        format: "post",
        original: i + 1,
      }));
      if (reverse) items.reverse();
      const pos = (n) => items[n - 1]?.original;
      let cost = 0,
        picks = [];
      async function measure(url, opts) {
        const response = await fetch(url, opts);
        if (response.ok) {
          const data = await response.clone().json();
          cost = Number(data.usage?.cost || 0);
          const raw = JSON.parse(data.choices[0].message.content);
          picks = (raw.editorialPicks || []).map((e) => pos(e.post));
        }
        return response;
      }
      try {
        const signals = await extractSignals(items, token, measure);
        const taste = signals?.taste;
        const selection =
          Number.isInteger(taste) &&
          picks.every((n) => allowed.includes(n)) &&
          (allowed.length >= 2
            ? taste === 3
            : allowed.length === 1
              ? taste > 0 && taste < 3
              : taste === 0);
        if (selection) passed++;
        spend += cost;
        console.log(
          JSON.stringify({
            name,
            reverse,
            selection,
            taste,
            picks,
            cost,
            axes: signals?.axes,
          }),
        );
      } catch (error) {
        errors++;
        console.log(
          JSON.stringify({ name, reverse, error: error.message.slice(0, 50) }),
        );
        process.exitCode = 1;
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(JSON.stringify({ runs: jobs.length, passed, errors, spend }));
  if (passed !== jobs.length) process.exitCode = 1;
}
if (require.main === module) main();
