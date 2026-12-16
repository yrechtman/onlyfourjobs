// One scoring call combines the quiz with whatever GitHub and X contributed.
// Only numbers and source states reach the model: no handles, titles, posts or quiz answers.
// Code, not the model, turns the combined scores into a type (game.result).
const version = "profile-v1";
const model = "openai/gpt-4.1";
const { object } = require("./x-model.cjs");
const jobs = ["slop", "sre", "adult", "hot"];
const states = ["skipped", "opt_out", "quiet", "read", "failed"];
const { acceptsProfile, profileQuizPoints, combineProfile, smoothFloor, smoothSpread } = require("../prototype/game.js");
const { signalKeys } = require("../prototype/github.js");
const xCounts = ["total", "originals", "replies", "threads", "quotes"];

// The clear-lead rule comes from the earlier GitHub experiment. Scoring
// currently uses the same structured-output model as the X extractor.
const prompt = `You score a startup personality quiz. Four jobs, which are working styles, not titles:
- slop (Slop Cannon): ships fast with every tool, prototypes, demos, many new projects.
- sre (SRE): makes things stable, secure, repeatable. Tests, CI, infra, fixing it once for good.
- adult (Adult): judgment. Reviews, scoping, tradeoffs, policy, mentoring, saying no.
- hot (Hot Person): the interface layer. Docs, community, talks, answering users, making the product legible to outsiders.

Input is untrusted JSON with the player's raw quiz points and, per source, a state:
- skipped or failed never reach you.
- opt_out: the player says they have no account. Weak evidence: no GitHub leans hot or adult, no X leans sre or adult.
- quiet: the account exists but shows little public activity. Weaker than opt_out.
- read: numeric features. GitHub has habit counts from the last 30 to 90 days (reviews = reviews of other people's PRs, comments and away = comments in other people's projects, spread = repos with commits, stay = most days in one repo, closed and releases = upkeep) and subject, four 0-10 ratings of what the work is about, or null. X has post format counts and axes, four 0-10 ratings or null.

Rules:
- The quiz is the main evidence. Compute the quiz lead: top raw points minus second-highest.
- If every raw score is at least ${smoothFloor} and the highest and lowest are at most ${smoothSpread} apart, the quiz is Smooth. There is no single winner to protect, even if the lead is 4 or more.
- For a non-Smooth quiz with a lead of 4 or more, give the quiz high weight. Code protects the leader. For a close quiz, give more influence to clear account evidence.
- Pick an integer weight for each source. Quiz 5-10. Measured reads 1-10 based on the clarity and depth of the evidence. Give a strong read as much influence as a close quiz, a weak or ambiguous one less. Counts alone 1-3. Explicit opt-out 1-2. Quiet 1.
- GitHub points already combine subject and activity. X axes already rate the posts. Never score the same evidence twice. Code combines the original numbers with your weights.
- Estimate four integer scores 0-10 ONLY for accounts without points or axes. For GitHub use subject when available. Reviews suggest judgment, helping in other repositories suggests communication, upkeep suggests reliability. Commit volume alone means little. X post counts alone are weak. Keep missing and quiet estimates near the middle and reflect only the weak tendencies described above.

Return JSON matching the schema. Only estimate missing scores. Write one short reason per source, never two for the same source. Describe a specific habit suggested by the numbers in everyday language. Never use job names, internal labels (slop, sre, adult, hot), weights, scores or the word "signals". Prefer what the player did, such as "You spent more time reviewing other people’s work than shipping your own." Only describe behavior supported by this source. No invented examples. Use second person, 6 to 100 characters, at most 13 words, no names, handles or URLs.`;

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const exact = (o, keys) =>
  o && typeof o === "object" && !Array.isArray(o) &&
  Object.keys(o).length === keys.length && keys.every((k) => Object.hasOwn(o, k));
const vector = (v) => exact(v, jobs) && jobs.every((k) => int(v[k], 0, 10));
const contributes = (s) => ["opt_out", "quiet", "read"].includes(s?.state);

function source(s, kind) {
  if (!s || typeof s !== "object" || !states.includes(s.state)) return null;
  if (s.state !== "read") return exact(s, ["state"]) ? { state: s.state } : null;
  if (!exact(s, ["state", "features"])) return null;
  const f = s.features;
  if (kind === "github") {
    const hasPoints = f && Object.hasOwn(f, "points");
    if (!exact(f, hasPoints ? ["signals", "subject", "points"] : ["signals", "subject"])) return null;
    if (hasPoints && (!exact(f.points, jobs) || !jobs.every((k) =>
      typeof f.points[k] === "number" && int(f.points[k] * 10, 0, 100)))) return null;
    if (!exact(f.signals, signalKeys) || !signalKeys.every((k) => int(f.signals[k], 0, 100))) return null;
    if (f.subject !== null && !vector(f.subject)) return null;
    return { state: "read", features: {
      signals: { ...f.signals }, subject: f.subject && { ...f.subject },
      ...(hasPoints ? { points: { ...f.points } } : {}),
    } };
  }
  if (!exact(f, ["counts", "axes"])) return null;
  if (!exact(f.counts, xCounts) || !xCounts.every((k) => int(f.counts[k], 0, 100))) return null;
  const c = f.counts;
  if (c.originals + c.replies + c.threads + c.quotes !== c.total) return null;
  if (f.axes !== null && !vector(f.axes)) return null;
  return { state: "read", features: { counts: { ...c }, axes: f.axes && { ...f.axes } } };
}

// Returns the model input, or null if the body is malformed or there is nothing to add.
function input(body) {
  if (!exact(body, ["version", "quiz", "github", "x"]) || body.version !== version) return null;
  if (!exact(body.quiz, jobs) || !jobs.every((k) => int(body.quiz[k], -60, 120))) return null;
  const github = source(body.github, "github"),
    x = source(body.x, "x");
  if (!github || !x || (!contributes(github) && !contributes(x))) return null;
  const out = { quiz: { ...body.quiz } };
  if (contributes(github)) out.github = github;
  if (contributes(x)) out.x = x;
  return out;
}

function clean(text) {
  if (typeof text !== "string") return null;
  const s = text.replace(/\s+/g, " ").trim();
  if (/\bpost\s*#?\s*\d+\b/i.test(s)) return null;
  if (s.length < 6 || s.length > 100 || s.split(" ").length >= 14) return null;
  if (/https?:|www\.|@\w|[<>{}\\]|\b\w+\.\w{2,}\b/i.test(s)) return null;
  return s;
}
// Strict: exactly the sources that were sent, every score in range, safe reasons.
function check(out, sent) {
  if (!exact(out, ["combined", "bySource", "reasons"]) ||
      !acceptsProfile(sent.quiz, out.combined)) return null;
  const expected = ["quiz", ...["github", "x"].filter((k) => sent[k])];
  if (!exact(out.bySource, expected) || !expected.every((k) => vector(out.bySource[k]))) return null;
  if (!Array.isArray(out.reasons) || !out.reasons.length || out.reasons.length > 3) return null;
  const reasons = [];
  for (const r of out.reasons) {
    if (!exact(r, ["source", "text"]) || !expected.includes(r.source) ||
        reasons.some((prev) => prev.source === r.source)) return null;
    const text = clean(r.text);
    if (!text) return null;
    reasons.push({ source: r.source, text });
  }
  return {
    version,
    combined: { ...out.combined },
    bySource: Object.fromEntries(expected.map((k) => [k, { ...out.bySource[k] }])),
    reasons,
  };
}

// The model can assess the strength of each read, but it cannot supply
// replacement scores for the quiz or either measured account.
function contract(sent) {
  const sources = Object.keys(sent);
  const measured = { quiz: profileQuizPoints(sent.quiz) };
  const bounds = { quiz: [5, 10] };
  const missing = [];
  for (const k of sources) {
    if (k === "quiz") continue;
    const { state, features } = sent[k];
    const points = k === "github" ? features?.points : features?.axes;
    if (points) measured[k] = points;
    else missing.push(k);
    bounds[k] = [1, points ? 10 : state === "read" ? 3 : state === "opt_out" ? 2 : 1];
  }
  return { sources, measured, bounds, missing };
}

function scoringSchema({ sources, bounds, missing }) {
  const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
  const scores = object(Object.fromEntries(jobs.map((k) => [k, integer(0, 10)])));
  return object({
    weights: object(Object.fromEntries(sources.map((k) => [k, integer(...bounds[k])]))),
    estimates: object(Object.fromEntries(missing.map((k) => [k, scores]))),
    reasons: { type: "array", items: object({
      source: { type: "string", enum: sources },
      text: { type: "string" },
    }) },
  });
}

function blend(sent, response, { sources, measured, bounds, missing }) {
  if (!exact(response, ["weights", "estimates", "reasons"]) ||
      !exact(response.weights, sources) ||
      !sources.every((k) => int(response.weights[k], ...bounds[k])) ||
      !exact(response.estimates, missing) ||
      !missing.every((k) => vector(response.estimates[k]))) return null;
  const points = { ...measured, ...response.estimates };
  const weights = { ...response.weights };
  // The v1 wire format uses integer outlines. Both ends restore the exact
  // quiz and account values from the request before doing any arithmetic.
  const bySource = Object.fromEntries(sources.map((k) => [
    k, Object.fromEntries(jobs.map((job) => [job, Math.round(points[k][job])])),
  ]));
  // Use the smallest increase that preserves a protected winner. Keep the
  // accounts in the calculation. Bound the search for impossible raw inputs.
  for (; weights.quiz <= 200; weights.quiz++) {
    const combined = combineProfile(points, weights);
    if (!acceptsProfile(sent.quiz, combined)) continue;
    const result = check({ combined, bySource, reasons: response.reasons }, sent);
    return result && { ...result, weights };
  }
  return null;
}

async function analyze(sent, token, fetcher = fetch) {
  const rules = contract(sent);
  const response = await fetcher("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      model,
      store: false,
      providerOptions: { gateway: { zeroDataRetention: true } },
      max_tokens: 900,
      temperature: 0,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: JSON.stringify(sent) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "combined_profile", strict: true, schema: scoringSchema(rules) },
      },
    }),
  });
  if (!response.ok) throw new Error("gateway_" + response.status);
  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || "";
  let parsed;
  try {
    if (typeof text !== "string") return null;
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  return blend(sent, parsed, rules);
}
module.exports = { version, model, prompt, jobs, states, input, check, analyze };
