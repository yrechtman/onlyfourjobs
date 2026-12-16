// Hosted builds only. No stable player ID, cookies, free text or third-party tracker.
window.startQuizStats = function (answers, signals) {
  if (
    !window.crypto?.randomUUID ||
    !window.fetch ||
    !/^https?:$/.test(window.location?.protocol)
  )
    return;
  let state, started, finished, last, queued;
  // A closed-set work field from /api/work, kept across replays. Never the typed text.
  let field = null;
  function reset() {
    started = Date.now();
    finished = last = null;
    state = {
      v: 4,
      id: crypto.randomUUID(),
      seen: false,
      saved: 0,
      shared: 0,
      replay: false,
      fault: false,
    };
    send();
  }
  function send() {
    clearTimeout(queued);
    try {
      const times = signals.ms.filter((n) => n > 0).sort((a, b) => a - b);
      const path = answers.map((a) =>
        a?.taps
          ? {
              count: Object.values(a.shown).reduce((n, x) => n + x, 0),
              taps: a.taps,
              edits: a.edits,
              sent: a.sent,
            }
          : a,
      );
      const body = JSON.stringify({
        ...state,
        path,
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
  const fault = () => {
    if (!state.fault) {
      state.fault = true;
      send();
    }
  };
  window.addEventListener("error", fault);
  window.addEventListener("unhandledrejection", fault);
  window.addEventListener("pagehide", send);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) send();
  });
  reset();
  return {
    progress() {
      if (answers.length === game.total) finished = Date.now();
      if ([1, 8, game.total].includes(answers.length)) send();
    },
    undo() {
      if (finished) {
        finished = null;
        state.seen = false;
        state.shared = state.saved = 0;
      }
    },
    reveal() {
      state.seen = true;
      send();
    },
    card(kind, page) {
      // The optional GitHub comparison stays outside quiz analytics.
      if (page >= 5) return;
      state[kind] |= 1 << page;
      clearTimeout(queued);
      queued = setTimeout(send, 200);
    },
    field(value) {
      if (!/^[a-z]{2,20}$/.test(value) || value === field) return;
      field = value;
      clearTimeout(queued);
      queued = setTimeout(send, 200);
    },
    replay() {
      state.replay = true;
      send();
    },
    reset,
  };
};
