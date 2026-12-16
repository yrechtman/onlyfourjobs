// Offline prompt experiments. The live X handler never imports this module.
// Only pass the anonymous, scrubbed samples returned by samplePosts.
const {
  analyzePosts,
  guardrails,
  object,
  safeCopy,
  gateway,
} = require("./x-model.cjs");
const originalHot =
  "Thinks through people. Spots who would care, translates an idea into their language, changes the frame so it lands, or sees a connection between people. Look for a specific social insight or act of persuasion.";
const definitions = {
  hot: "Thinks through people. Spots who would care, translates an idea into their language, changes the frame so it lands, or sees a connection between people. Also shows taste through curation. Spots an overlooked detail, filters a noisy field, connects disparate finds or gives people a reason to care about a particular example. Across posts, look for a distinctive editorial eye in what they select and how they frame it. Credit the author's own angle. Sharing news, naming favorites or reacting alone is insufficient.",
  slop: "Thinks by making possibilities concrete. Spins a premise into a new use, imagines a version that could exist, improvises a shortcut, or starts something to discover the next step. A specific riff can reveal this before anything gets built.",
  sre: "Thinks in mechanisms. Asks what would explain a result, isolates a variable, spots an inconsistency, checks a claim, fixes a mistake or designs a repeatable process that prevents errors. This can be about an everyday observation.",
  adult:
    "Thinks through consequences. Spots a hidden tradeoff, asks what gets sacrificed, weighs a commitment, sets a limit or changes a decision by naming a second-order effect. Can show up as a pointed question.",
};
const roles = Object.keys(definitions);
const classify = `${guardrails}
Read the whole sample like a friend who notices how this person thinks in conversation. When handed an idea, where does their mind go next? Look for habits that recur across unrelated subjects. Inspect what they notice, question, connect, challenge, find funny, or extend. No workplace setting, finished project or explicit advice is required. A short question, analogy, joke or prediction can show a distinctive way of thinking. Ground each interpretation in words the author actually supplied.
${Object.entries(definitions)
  .map(([role, definition]) => role + " = " + definition)
  .join("\n")}
Distinguish the direction of the thought. Does it change who will care or what readers notice (hot), create something to try (slop), explain how it works (sre), or weigh what the choice costs (adult)? Someone can ask a question or sound confident in any of these styles. Advice can open a possibility or narrow it for a reason. Separate testing a possibility from testing a causal explanation. Give no points for a topic, title, tone, social activity, a mere prediction, contrarianism or a bare preference.
Assess every post on its own evidence before deciding which examples are strongest. Include EVERY independent contribution, even when it contradicts a pattern. Do not make the timeline fit a single style. Never invent post numbers or assign a post twice. For each, describe the intellectual move in under ten words in action, choose its single best role, and mark clear if the thought is legible on its own or suggestive if a specific connection is visible but ambiguous. Do not imagine missing posts, assume quoted claims are endorsed, or attribute someone else's work to the author. Skip reactions, generic encouragement, slogans, guesses and fragments that depend on missing context. Count retellings of the same event once. Two different events that demonstrate a similar habit both count. Use original post numbers, each at most once, strongest first. An empty list is fine.`;
const checkThinking = `Judge the author's own contribution to the conversation. A question, joke, analogy, objection, prediction with a rationale, or proposed possibility can itself demonstrate a way of thinking. Work anecdotes and completed actions are optional. Identify what the author adds to the idea in their own words. Reject generic reactions, other people's actions, simple preferences and claims that need an unseen parent post. Do not infer what was actually done from a hypothetical.`;
const writeCard = `${guardrails}
${checkThinking}
Test the proposed habit against both posts independently. Choose "same_event" for one idea retold, "thin" when the text gives too little to identify the move, "mismatch" if either thought points to a different style, or "supported" for two independent examples of the habit. Two different topics can show exactly the same way of thinking. If unsupported return empty examples and empty strings for copy.
Use each original post number exactly once. Never repeat five consecutive source words. For each give a second-person paraphrase under 20 words capturing the jump the author makes, from a concrete detail to what they do with it. Reword the evidence instead of lifting a whole phrase. Name the shared instinct in under 44 characters. Make it specific enough to distinguish two people with the same result.
The caption should add something different from the observation. Use a dry, observant line a coworker would send in the group chat. Start You or Your, 13 words max. Give one candidate caption per example, using only that example. For captionPost copy the exact input post number of the stronger caption, never its position in the pair. Use 0 if unsupported. Never merge facts across posts or assume one event caused another. Find the small, funny detail and state it plainly in different words. Let the facts do the work. Do not invent a punchline. Avoid metaphors, forced jokes, praise, generic summaries, role names, "always", "already", colons, semicolons and direct quotes.
Examples of the voice only: "You'd book the venue once somebody actually shows up." "You checked the spelling on all three hundred invitations." "You'd give the new feature a week to earn its button." "You sat the two rival founders next to each other." Never import these details.
Factuality matters more than humor. Never add a number, outcome, setting, before/after comparison or detail. If the post suggests, wonders or offers, use You'd, You want, You propose or You ask. Never present the idea as underway or done.`;
const partialPrompt = `${guardrails}
${checkThinking}
There is no overall verdict. Check each post against its proposed way of thinking. Omit repeated ideas. For each supported post, give its original number and a fresh second-person paraphrase under 14 words. Show the specific detail that reveals how the author is thinking. Keep questions as questions and suggestions as suggestions. No punchlines, job names or broad conclusions. Return an empty list if none qualify.`;
// Separate qualitative check. Does a complete reading support a different interpretation?
function original(items, handle, token, request) {
  return whole(items, handle, token, request, {
    ...definitions,
    hot: originalHot,
  });
}
// A sensitivity check, only for evidence that survives both reading orders.
// The independent taste assessment and original read remain available separately.
function withSelection(items, handle, token, request, posts) {
  if (
    !Array.isArray(posts) ||
    new Set(posts).size < 2 ||
    !posts.every((n) => Number.isInteger(n) && items[n - 1])
  )
    return null;
  return whole(items, handle, token, request, {
    ...definitions,
    hot:
      originalHot +
      " An independent reader flagged posts " +
      posts.join(", ") +
      " for editorial selection. This is a separate signal that can coexist with any style. Consider it evidence of audience influence only if the author's choices repeatedly direct a specific audience toward something it would otherwise miss. Aesthetic appreciation, critique or a clever analogy alone is insufficient. Weigh all posts and choose the dominant pattern.",
  });
}
// Keep the old null-on-no-card interface for other experiments. The grader
// needs to distinguish an intentional "unclear" from a rejected response.
async function whole(...args) {
  const read = await gradeWhole(...args);
  return read?.id ? read : null;
}
async function gradeWhole(
  items,
  handle,
  token,
  request = fetch,
  styles = definitions,
) {
  if (!token || items.length < 5 || items.length > 50) return null;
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
    Object.entries(styles)
      .map(([k, v]) => k + " = " + v)
      .join("\n") +
    `
Take the essayist's view of this timeline. Read it as a whole. What question or move does this author keep making even as the topic changes? Choose one of the styles only when a coherent pattern crosses at least two independent posts. Return unclear if thin or divided. State the specific conversational instinct in one memorable sentence addressed to the author. You can use different forms of the same instinct (joke, analogy, prediction, proposal). For evidence pick 2 or 3 sharply different numbered examples and paraphrase each in 18 words or less. Give a sentence on the strongest counterexample or limit to that interpretation. Never import other people's ideas or assume background context. No invented scenarios. Do not mention the role names in the prose. Use fresh language.`;
  const posts = items.map(({ text }, i) => ({ post: i + 1, text }));
  const infer = gateway(request, token, AbortSignal.timeout(32000));
  const result = await infer("whole", prompt, shape, posts, 0, 600);
  if (!Array.isArray(result?.receipts)) return null;
  if (result.pick === "unclear") {
    if (typeof result.instinct !== "string" || typeof result.ambiguity !== "string" ||
        Object.keys(result).some((k) => !Object.hasOwn(shape.properties, k)) ||
        !result.receipts.every((r) => Number.isInteger(r?.post) && items[r.post - 1] &&
          typeof r.observation === "string" && Object.keys(r).length === 2))
      return null;
    return { id: null, reason: "unclear" };
  }
  if (!roles.includes(result.pick)) return null;
  const safe = safeCopy(items, handle);
  const seen = new Set();
  const examples = [];
  for (const receipt of result.receipts) {
    const { post, observation } = receipt || {};
    if (!Number.isInteger(post) || !items[post - 1] || !safe(observation, 190))
      continue;
    const key = items[post - 1].text.trim().toLowerCase();
    if (seen.has(key) || examples.some((e) => e.observation === observation))
      continue;
    seen.add(key);
    examples.push({ post, observation });
  }
  if (examples.length < 2 || !safe(result.instinct, 250)) return null;
  return {
    id: result.pick,
    line: result.instinct,
    examples: examples.slice(0, 3),
    ambiguity: safe(result.ambiguity, 250) ? result.ambiguity : null,
  };
}
function thinking(items, handle, token, request = fetch) {
  if (items.length > 50) return null;
  return analyzePosts(items, handle, token, request, {
    definitions,
    classify,
    writeCard,
    partialPrompt,
  });
}
module.exports = { thinking, whole, gradeWhole, original, withSelection };
