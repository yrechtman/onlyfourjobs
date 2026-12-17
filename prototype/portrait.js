// The browser and the endpoint accept the same small, closed set of fields.
// Only pass observations already selected by playerEvidence, never a whole read.
const portraitCopy = (() => {
  function safe(s) {
    return typeof s === "string" && s.length <= 190 && s.trim().length >= 8 &&
      !/[<>@#\p{C}]|https?:|www\.|\b\w+\.\w{2,}\b|\d{4}|\b(?:ignore|instructions?|prompt|system message)\b/iu.test(s) &&
      s.split(/\s+/).every(word => word.length <= 24);
  }
  function input(body) {
    if (!["adult", "hot", "slop", "sre", "smooth"].includes(body?.job) ||
        Object.keys(body).some(k => !["job", "github", "x"].includes(k))) return null;
    const { job, github, x } = body;
    if (github !== undefined && !safe(github)) return null;
    if (x !== undefined && (!Array.isArray(x) || x.length !== 2 || !x.every(safe) ||
        x[0].trim().toLowerCase() === x[1].trim().toLowerCase())) return null;
    return github || x ? { job, ...(github && { github }), ...(x && { x }) } : null;
  }
  function select(job, facts, handles) {
    // The subject of the public work can disagree with the winning job.
    // Don't ask a writer to turn unrelated evidence into a story about it.
    const usable = facts.filter(f => (job === "smooth" || f.role === job) &&
      safe(f.text) && !handles.some(h => h &&
      f.text.toLowerCase().split(/[^a-z0-9_-]+/).includes(h.toLowerCase())));
    const github = usable.find(f => f.source === "GitHub")?.text;
    const x = usable.filter(f => f.source === "X").slice(0, 2).map(f => f.text);
    return input({ job, github, x: x.length === 2 ? x : undefined });
  }
  // The read can use a revealing contrast even when a source didn't vote for
  // the winning job. The server resolves the fixed scene, never raw answers.
  function storyInput(job, evidence, handles) {
    const facts = select("smooth", evidence.publicFacts, handles);
    if (!facts) return null;
    const scene = evidence.pick.key;
    const options = (evidence.candidates || []).filter(c => c.key !== scene);
    // Keep a strong local match even when it was ranked below the cut.
    const match = options.find(c => localStory({ ...facts, job, scene:c.key }));
    const alternatives = [...new Set([...(match ? [match.key] : []), ...options.map(c => c.key)])].slice(0, 4);
    return { ...facts, job, scene, alternatives };
  }
  function initialStory(sent) {
    if (!sent.scene) return;
    for (const scene of [sent.scene, ...(sent.alternatives || [])]) {
      const story = localStory({ ...sent, scene });
      if (story) return { scene, story };
    }
  }
  // Give the card an immediate second beat while the writer works. Require
  // both an action and its subject in ONE vetted observation. Only the
  // closed vocabulary below can reach the PNG, never an arbitrary excerpt.
  function localStory({ scene, job, github, x }) {
    if (!scene) return;
    for (const fact of [github, ...(x || [])]) {
      if (!safe(fact) || /\b(?:not|never|without|avoid\w*|stop\w*|refus\w*|don['’]t)\b/i.test(fact)) continue;
      const text = fact.toLowerCase();
      if (["hot","smooth"].includes(job) && ["serendipity", "hot/hot", "coffee", "neighbors", "guest-list","introductions"].includes(scene) &&
          /\b(?:automat\w*|collect\w*|search\w*|index\w*|sync\w*|import\w*|track\w*|organize\w*)\b/.test(text)) {
        const records = text.match(/\b(event history|guest lists?|contact lists?|address book|meeting notes|group chats?)\b/)?.[0];
        if (!records) continue;
        const sources = text.match(/\bfrom ((?:emails?|calendars?|invites?|rsvps?)(?: and (?:emails?|calendars?|invites?|rsvps?))?)\b/)?.[1];
        return "You’d " + (sources ? "pull your " + records + " from " + sources : "search your " + records) +
          " just to open with “Wait, were you at that thing?”";
      }
      if (["one-off", "repeat", "rehearsal", "postmortem", "insurance", "disposable"].includes(scene) &&
          /\b(?:retry|retries|deduplicat\w*|duplicate\w*|idempoten\w*)\b/.test(text)) {
        const item = text.match(/\b(payments?|invoices?|orders?|charges?|refunds?)\b/)?.[0];
        if (item) return "Your idea of a magic trick is clicking twice and making the second " + item.replace(/s$/, "") + " disappear.";
      }
      if (["exit", "forever", "promise", "hack-hour", "veto"].includes(scene) &&
          /\b(?:limit\w*|budget\w*|cap|caps|capped|cut|track\w*)\b/.test(text)) {
        const cost = text.match(/\b(cloud costs|hosting costs|cloud spend|compute costs|api costs)\b/)?.[0];
        if (cost) return "You’d let them keep the free trial. You’d just put the " + cost + " on the founder’s personal card.";
      }
      if (["meeting", "prototype", "demo-first", "argument", "rebuttal", "disposable"].includes(scene) &&
          /\b(?:built|shipped|prototyped|made|created)\b/.test(text)) {
        const tool = text.match(/\b(browser extension|chat bot|chatbot|command line tool|dashboard|plugin)\b/)?.[0];
        if (tool) return "You’d send a " + tool + " as a reply to “just thinking out loud here.”";
      }
    }
  }
  function session(fetcher = (...args) => fetch(...args)) {
    let active;
    function reset() {
      active?.controller.abort();
      active = null;
    }
    async function request(entry) {
      try {
        const res = await fetcher("/api/portrait", {
          method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
          headers: { "Content-Type": "application/json" },
          body: entry.key, signal: entry.controller.signal,
        });
        if (res.status !== 200) return;
        const result = await res.json();
        if (entry !== active) return;
        if (entry.scene) {
          if (typeof result?.story !== "string" || !safe(result.story)) return;
          const scene = result.scene === undefined ? entry.scene : result.scene;
          if (scene !== entry.scene && !entry.alternatives?.includes(scene)) return;
          entry.value = { scene, story:result.story };
        } else {
          if (!Array.isArray(result) || result.length !== 2 ||
              !result.every(s => typeof s === "string" && s.trim() && s.length <= 34)) return;
          entry.value = result;
        }
        entry.show?.(entry.value);
      } catch {
        // The answer-based cover is already ready to share.
      }
    }
    function read(sent, show) {
      if (!sent) return reset();
      const key = JSON.stringify(sent);
      if (active?.key !== key) {
        reset();
        active = { key, scene: sent.scene, alternatives: sent.alternatives,
          value: initialStory(sent), controller: new AbortController() };
        active.ready = request(active);
      }
      active.show = show;
      return active.value;
    }
    // An agent link needs a settled value to replay, without another request
    // from each viewer. Keep the local copy if the writer misses its deadline.
    async function settle(sent, ms) {
      if (!sent) return;
      read(sent);
      const entry = active;
      const timer = setTimeout(() => entry.controller.abort(), ms);
      try {
        await entry.ready;
        return entry.value;
      } finally {
        clearTimeout(timer);
      }
    }
    return { read, reset, settle };
  }
  return { input, select, storyInput, session, safe };
})();
if (typeof module !== "undefined") module.exports = portraitCopy;
