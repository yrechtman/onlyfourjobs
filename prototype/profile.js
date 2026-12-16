// One profile from the quiz plus GitHub and X. Built only when the PROFILE flag is on.
// Turns each source's live state into the scoring contract in docs/x-integration.md
// and asks /api/profile for combined scores. Handles, titles and posts never leave here.
const receiptsProfile = (() => {
  const version = "profile-v1";
  const jobs = ["slop", "sre", "adult", "hot"];
  const vector = (v) =>
    v &&
    jobs.every((k) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 10)
      ? Object.fromEntries(jobs.map((k) => [k, v[k]]))
      : null;
  // GitHub client states: read, counts, stealth, missing, invalid, failed, or null.
  function github(state, receipt, optOut) {
    if (optOut) return { state: "opt_out" };
    if (!state) return { state: "skipped" };
    if (state === "stealth") return { state: "quiet" };
    if ((state === "read" || state === "counts") && receipt?.features?.signals)
      return {
        state: "read",
        features: {
          signals: { ...receipt.features.signals },
          subject: vector(receipt.features.subject),
        },
      };
    return { state: "failed" };
  }
  // X: a live response, an error, or nothing. A failed read never means anything.
  function x(data, problem, optOut) {
    if (optOut) return { state: "opt_out" };
    if (problem) return { state: "failed" };
    if (!data) return { state: "skipped" };
    if (data.mode === "sparse") return { state: "quiet" };
    // Numeric features from the separate extractor, when the server ran it.
    const sig = data.signals;
    if (sig?.version === "x-signals-v1" && vector(sig.axes) && sig.counts) {
      const c = sig.counts;
      const ok = ["total", "originals", "replies", "threads", "quotes"].every(
        (k) => Number.isInteger(c[k]) && c[k] >= 0 && c[k] <= 100,
      );
      if (ok && c.originals + c.replies + c.threads + c.quotes === c.total)
        return {
          state: "read",
          features: {
            counts: {
              total: c.total,
              originals: c.originals,
              replies: c.replies,
              threads: c.threads,
              quotes: c.quotes,
            },
            axes: vector(sig.axes),
          },
        };
    }
    if (data.mode === "unavailable") return { state: "failed" };
    const n = (k) => (Number.isInteger(data[k]) && data[k] >= 0 ? data[k] : 0);
    const total = Math.min(n("total"), 100),
      replies = n("replies"),
      threads = n("threads"),
      quotes = n("quotes");
    const originals = total - replies - threads - quotes;
    if (!total || originals < 0) return { state: "failed" };
    return {
      state: "read",
      features: {
        counts: { total, originals, replies, threads, quotes },
        // The whole-timeline verdict has no vector. Never invent one from a winner.
        axes: vector(data.points),
      },
    };
  }
  const contributes = (s) => ["opt_out", "quiet", "read"].includes(s.state);
  const used = (sources) =>
    Object.entries(sources)
      .filter(([, s]) => s.state === "read" || s.state === "quiet")
      .map(([k]) => k);
  // Resolves to validated scores, or null when there is nothing to add or anything fails.
  async function score(quiz, sources, signal) {
    if (!contributes(sources.github) && !contributes(sources.x)) return null;
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version,
          quiz: Object.fromEntries(jobs.map((k) => [k, quiz[k]])),
          github: sources.github,
          x: sources.x,
        }),
        signal,
      });
      if (!res.ok) return null;
      const out = await res.json();
      if (!vector(out?.combined) || !vector(out?.bySource?.quiz)) return null;
      return out;
    } catch {
      return null;
    }
  }
  // A stable key per input snapshot, so a late reply for old inputs is ignored.
  const key = (quiz, sources) => JSON.stringify([quiz, sources]);
  return { version, github, x, contributes, used, score, key };
})();
if (typeof module !== "undefined") module.exports = receiptsProfile;
