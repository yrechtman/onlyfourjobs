// Synthetic model checks only. No paid X reads.
const { taste, agreement } = require("./x-taste.cjs");
const { cases } = require("./calibrate-x.cjs");
const checks = cases.filter(([name]) =>
  [
    "ideas / curation",
    "ideas / taste without a pitch",
    "ideas / preferences alone",
    "ideas / news alone",
  ].includes(name),
);
checks.push(
  [
    "one selection",
    null,
    [2],
    [
      "nice",
      "of the entire festival, show your kids the robot exhibit because they can drive one home on screen",
      "what time",
      "great",
      "yes",
    ],
  ],
  [
    "explanation and invention",
    null,
    [],
    [
      "the chart doubled because the retry counted each payment twice",
      "we should make a calendar that blocks time for the walk back",
      "i'd build an app to turn receipts into a recipe",
      "the bus is late because the road is closed",
      "the meeting was a movie with three endings",
    ],
  ],
  [
    "one event twice",
    null,
    [1, 3],
    [
      "out of forty exhibits, take the kids to the model train room because they can run the trains",
      "wow",
      "the kids can run the trains themselves, that's why the model railway was my pick of the whole show",
      "sure",
      "sounds good",
    ],
  ],
);
async function main() {
  const token = process.env.VERCEL_OIDC_TOKEN;
  if (!token) throw Error("Run with a Vercel development identity.");
  for (const [name, target, allowed, lines] of checks) {
    const items = lines.map((text) => ({ text }));
    const [a, b] = await Promise.all([
      taste(items, "fictional_test", token),
      taste(items.slice().reverse(), "fictional_test", token),
    ]);
    const result = agreement(a, b, lines.length);
    const refs = (read, reverse) =>
      read?.examples.map(({ post }) =>
        reverse ? lines.length + 1 - post : post,
      );
    const forward = refs(a, false),
      reverse = refs(b, true);
    const pass = Boolean(
      result &&
        [forward, reverse].every(
          (posts) =>
            posts.every((n) => allowed.includes(n)) &&
            (target
              ? posts.length >= 2
              : posts.length === Math.min(1, allowed.length)),
        ) &&
        (target ? result.signal === "repeated" : result.signal !== "repeated"),
    );
    console.log(
      JSON.stringify({ name, forward, reverse, signal: result?.signal, pass }),
    );
    if (!pass) process.exitCode = 1;
  }
}
if (require.main === module) main();
