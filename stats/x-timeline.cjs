// Production v2 keeps the whole-timeline rubric from 025b62a. Calibration
// experiments can change their rubric without changing player results.
const { guardrails, object, safeCopy, gateway } = require("./x-model.cjs");
const definitions = {
  hot: "Thinks through people. Spots who would care, translates an idea into their language, changes the frame so it lands, or sees a connection between people. Look for a specific social insight or act of persuasion.",
  slop: "Thinks by making possibilities concrete. Spins a premise into a new use, imagines a version that could exist, improvises a shortcut, or starts something to discover the next step. A specific riff can reveal this before anything gets built.",
  sre: "Thinks in mechanisms. Asks what would explain a result, isolates a variable, spots an inconsistency, checks a claim, fixes a mistake or designs a repeatable process that prevents errors. This can be about an everyday observation.",
  adult:
    "Thinks through consequences. Spots a hidden tradeoff, asks what gets sacrificed, weighs a commitment, sets a limit or changes a decision by naming a second-order effect. Can show up as a pointed question.",
};
const roles = Object.keys(definitions);
const checkThinking = `Judge the author's own contribution to the conversation. A question, joke, analogy, objection, prediction with a rationale, or proposed possibility can itself demonstrate a way of thinking. Work anecdotes and completed actions are optional. Identify what the author adds to the idea in their own words. Reject generic reactions, other people's actions, simple preferences and claims that need an unseen parent post. Do not infer what was actually done from a hypothetical.`;
async function timeline(items, handle, token, request = fetch) {
  if (!token || items.length < 5 || items.length > 25)
    throw Error("x_invalid_sample");
  const text = { type: "string" },
    integer = { type: "integer" };
  const shape = object({
    pick: { type: "string", enum: [...roles, "unclear"] },
    instinct: text,
    receipts: {
      type: "array",
      items: object({ post: integer, observation: text }),
    },
    ambiguity: text,
  });
  const prompt =
    guardrails +
    "\n" +
    checkThinking +
    "\n" +
    Object.entries(definitions)
      .map(([k, v]) => k + " = " + v)
      .join("\n") +
    `
Take the essayist's view of this timeline. Read it as a whole. What question or move does this author keep making even as the topic changes? Choose one of the styles only when a coherent pattern crosses at least two independent posts. Return unclear if thin or divided. State the specific conversational instinct in one short sentence starting with You or Your, 14 words or fewer. Write like a coworker who caught them doing it again. You can use different forms of the same instinct (joke, analogy, prediction, proposal). For evidence pick 2 or 3 sharply different posts. Put the source number only in the post field. Never reference post numbers in the prose. Each observation is a standalone second-person sentence of at most 14 words. Name a concrete detail and what the author did with it. Paraphrase in plain language. Keep questions and proposals hypothetical. Give one short sentence on the strongest counterexample or limit to that interpretation. Never import other people's ideas or assume background context. No invented scenarios. Do not mention the role names in the prose. Use fresh language.`;
  const posts = items.map(({ text }, i) => ({ post: i + 1, text }));
  const infer = gateway(request, token, AbortSignal.timeout(32000));
  const result = await infer("whole", prompt, shape, posts, 0, 600);
  if (result?.pick === "unclear") return { id: null, reason: "thin" };
  if (!roles.includes(result?.pick) || !Array.isArray(result.receipts))
    return { id: null, reason: "copy" };
  const safe = safeCopy(items, handle);
  // The model sees positions to ground each example. Those are meaningless
  // without the original sample and must never leak into the generated copy.
  const usable = (value, limit) =>
    safe(value, limit) && !/\b(?:post|tweet)\s*#?\s*\d+\b/i.test(value);
  const seen = new Set();
  const examples = [];
  for (const entry of result.receipts) {
    const { post, observation } = entry || {};
    if (!Number.isInteger(post) || !items[post - 1] || !usable(observation, 190))
      continue;
    const key = items[post - 1].text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\p{P}\s]+/gu, " ")
      .trim();
    if (
      !key ||
      seen.has(key) ||
      examples.some(
        (e) => e.observation.toLowerCase() === observation.trim().toLowerCase(),
      )
    )
      continue;
    seen.add(key);
    examples.push({ post, observation: observation.trim() });
  }
  if (examples.length < 2 || !usable(result.instinct, 250))
    return { id: null, reason: "copy" };
  return {
    id: result.pick,
    line: result.instinct.trim(),
    examples: examples.slice(0, 3),
    ambiguity: usable(result.ambiguity, 250) ? result.ambiguity : null,
  };
}
module.exports = { timeline };
