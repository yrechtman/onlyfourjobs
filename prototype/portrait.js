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
        const lines = await res.json();
        if (entry !== active || !Array.isArray(lines) || lines.length !== 2 ||
            !lines.every(s => typeof s === "string" && s.trim() && s.length <= 34)) return;
        entry.lines = lines;
        entry.show?.(lines);
      } catch {
        // The answer-based cover is already ready to share.
      }
    }
    function read(sent, show) {
      if (!sent) return reset();
      const key = JSON.stringify(sent);
      if (active?.key !== key) {
        reset();
        active = { key, controller: new AbortController() };
        request(active);
      }
      active.show = show;
      return active.lines;
    }
    return { read, reset };
  }
  return { input, select, session };
})();
if (typeof module !== "undefined") module.exports = portraitCopy;
