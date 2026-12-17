// Loaded only when the player follows a fresh handoff. The caller already
// removed the fragment, so it never becomes part of the shared deck.
export default async function personalizeAgent(fragment, answers, hasTell) {
  const fields = new URLSearchParams(fragment);
  function handle(key, normalize) {
    const values = fields.getAll(key);
    if (values.length !== 1) return "";
    const name = normalize(values[0]);
    return /^(?:unknown|none|null|undefined|username|handle|n\/?a)$/i.test(name) ? "" : name;
  }
  const login = handle("github", github.username);
  const username = typeof xCompare !== "undefined" && globalThis.crypto?.randomUUID
    ? handle("x", xCompare.username) : "";
  if (!login && !username) return null;

  // Use the same per-source caches, timeouts and quota checks as a live quiz.
  // A missing or failed account never becomes an opt-out signal.
  const gh = github.create(() => {});
  const [, timeline] = await Promise.all([
    login ? gh.start(login, false) : null,
    username ? xCompare.read(username, new AbortController()).catch(() => null) : null,
  ]);
  const sources = {
    github: receiptsProfile.github(gh.state, gh.receipt),
    x: receiptsProfile.x(timeline?.data, timeline?.error),
  };
  const quiz = game.standings(answers, {}).points;
  const scored = await receiptsProfile.score(quiz, sources, AbortSignal.timeout(12000));
  if (!scored?.weights) return null;

  const report = game.result(answers, {}, scored.combined);
  const evidence = playerEvidence(game, answers, report,
    scored.bySource.github && gh.receipt, scored.bySource.x && timeline?.data);
  const handles = [login, username].filter(Boolean);
  const [story, portrait] = await Promise.all([
    portraitCopy.session().settle(portraitCopy.storyInput(report.id, evidence, handles), 15500),
    hasTell ? null : portraitCopy.session().settle(portraitCopy.select(report.id, evidence.publicFacts, handles), 8500),
  ]);

  // Explicit allowlist. Never serialize a whole profile, model response,
  // source quotation, handle, URL, visit key or raw evidence into a card.
  const snapshot = { v: 1, combined: scored.combined, weights: scored.weights };
  for (const k of ["github", "x"]) {
    if (scored.bySource[k]) snapshot[k] = { state: sources[k].state, scores: scored.bySource[k] };
  }
  function publicCopy(text) {
    return portraitCopy.safe(text) && !handles.some(h =>
      text.toLowerCase().split(/[^a-z0-9_-]+/).includes(h.toLowerCase()));
  }
  if (evidence.publicFacts.length) snapshot.scene = evidence.pick.key;
  if (story && publicCopy(story.story) && story.story.length <= 165 &&
      story.story.split(/\s+/).length <= 28 && /\byou(r|rs)?\b/i.test(story.story) &&
      evidence.candidates.some(c => c.key === story.scene)) {
    snapshot.scene = story.scene;
    snapshot.story = story.story;
  }
  if (portrait && portrait.every(line => line.length >= 3 && /^[a-z ,'’?!.-]+$/i.test(line)) &&
      publicCopy(portrait.join(" "))) snapshot.portrait = portrait;
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
