// Hosted only. A separate random link key attributes downstream plays without
// putting a handle, a run ID, answers or a user's referral URL in public links.
window.startQuizStats = function (answers, signals) {
  if (
    !window.crypto?.randomUUID ||
    !window.fetch ||
    !/^https?:$/.test(window.location?.protocol)
  )
    return;
  const build = /*QUIZ_BUILD*/ null;
  let state, started, finished, last, queued;
  // A closed-set work field from /api/work for this play. Never the typed text.
  let field = null;
  function origin() {
    const via = /[?&]via=(copy|share)-([0-9a-f]{16})(?:&|$)/.exec(window.location.search || "");
    if (via) return { channel: via[1], parent: via[2] };
    if (/[?&]via=replay(?:&|$)/.test(window.location.search || "")) return { channel: "replay" };
    if (/[?&]via=agent(?:&|$)/.test(window.location.search || "")) return { channel: "agent" };
    let host = "";
    try { host = new URL(document.referrer).hostname; } catch {}
    if (!host) return { channel: "direct" };
    for (const [channel, names] of Object.entries({
      x: ["x.com", "t.co", "twitter.com"], linkedin: ["linkedin.com", "lnkd.in"],
      newsletter: ["substack.com", "substackcdn.com"], reddit: ["reddit.com", "redd.it"],
      hn: ["news.ycombinator.com"], internal: ["onlyfourjobs.com"],
    })) if (names.some(n => host === n || host.endsWith("." + n))) return { channel };
    return { channel: "other" };
  }
  function schedule() {
    clearTimeout(queued);
    queued = setTimeout(send, 200);
  }
  function reset() {
    field = null;
    started = Date.now();
    finished = last = null;
    state = {
      v: game.version,
      id: crypto.randomUUID(),
      profiles: {
        ...(state ? { channel: "replay" } : origin()),
        invite: crypto.randomUUID().replaceAll("-", "").slice(-16),
        githubState: "skipped", xState: "skipped", entered: 0, used: 0,
        checking: false, clicks: 0, saved: 0, shared: 0,
      },
      seen: false,
      saved: 0,
      shared: 0,
      replay: false,
      fault: false,
    };
    send();
  }
  function send(faultDetail) {
    clearTimeout(queued);
    try {
      const times = signals.ms.filter((n) => n > 0).sort((a, b) => a - b);
      const body = JSON.stringify({
        ...state,
        path: answers,
        undos: Math.min(999, signals.undos),
        nudges: Math.min(999, signals.nudged),
        median: Math.min(86400000, times[Math.floor(times.length / 2)] || 0),
        ...(field ? { field } : {}),
      });
      if (last === body) return;
      last = body;
      const seconds = Math.min(
        86400,
        Math.max(0, Math.round(((finished || Date.now()) - started) / 1000)),
      );
      const payload = JSON.stringify({
        ...JSON.parse(body),
        seq: ++revision,
        seconds,
        ...(faultDetail && { faultDetail }),
      });
      const retry = () => {
        if (last === body) last = null;
      };
      fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }).then((r) => {
        if (!r.ok) retry();
      }, retry);
    } catch {
      /* No stats failure should break the game. */
    }
  }
  let revision = 0;
  function fault(kind, event, error) {
    if (state.fault) return;
    state.fault = true;
    const page = window.location.href?.split("#")[0];
    let line = 0, column = 0;
    try {
      if (page && event?.filename === page) {
        line = event.lineno;
        column = event.colno;
      } else if (page && typeof error?.stack === "string") {
        // Read only the numeric location of a frame from this document.
        const frame = error.stack.split("\n").find(s => s.includes(page + ":"));
        const match = frame?.split(page + ":")[1]?.match(/^(\d+):(\d+)\)?$/);
        if (match) [line, column] = match.slice(1).map(Number);
      }
    } catch { /* A thrown value need not be an Error. */ }
    send({ kind, build, line, column });
  }
  window.addEventListener("error", event => fault("error", event));
  window.addEventListener("unhandledrejection", event => fault("promise", null, event.reason));
  window.addEventListener("pagehide", () => send());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) send();
  });
  reset();
  return {
    progress() {
      if (answers.length === game.total) finished = Date.now();
      // Answers 3 and 4 bracket the optional work question. It never counts as an answer.
      if ([1, 3, 4, 8, game.total].includes(answers.length)) send();
    },
    undo() {
      if (finished) {
        finished = null;
        state.seen = false;
        state.shared = state.saved = 0;
        Object.assign(state.profiles, { job: undefined, caption: undefined, poster: undefined,
          used: 0, saved: 0, shared: 0, checking: false, prompt: undefined });
      }
    },
    xClosed() {
      if (state.profiles.xState === "skipped") {
        state.profiles.xState = "closed";
        schedule();
      }
    },
    source(key, status, handle) {
      const p = state.profiles;
      const bit = key === "github" ? 1 : 2;
      if (handle) p.entered |= bit;
      p[key] = handle || undefined;
      p[key + "State"] = status || (p.entered & bit ? "removed" : "skipped");
      schedule();
    },
    link(url, kind) {
      return url + "?via=" + kind + "-" + state.profiles.invite;
    },
    click(action) {
      state.profiles.clicks |= { agent: 1, prompt: 2, copy: 4, author: 8, subscribe: 16, post: 32 }[action];
      schedule();
    },
    reveal(job, checking = false, used = 0, prompt, personal = false) {
      state.seen = true;
      Object.assign(state.profiles, { job, checking, used, prompt, caption: personal ? "profile" : "quiz" });
      send();
    },
    personalized() {
      if (!state.seen) return;
      state.profiles.caption = "profile";
      schedule();
    },
    cardFailed(error) {
      fault("card", null, error);
    },
    card(kind, page, caption) {
      if (!page) state.profiles.poster = caption || state.profiles.caption;
      // Preserve the original five-bit masks for historical comparisons.
      state.profiles[kind] |= 1 << page;
      if (page < 5) state[kind] |= 1 << page;
      schedule();
    },
    field(value) {
      if (!/^[a-z]{2,20}$/.test(value) || value === field) return;
      field = value;
      schedule();
    },
    replay() {
      state.replay = true;
      send();
    },
    reset,
  };
};
