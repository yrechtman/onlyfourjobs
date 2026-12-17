// Public lookups are opt-in. Keep account identifiers, URLs and quiz answers out of the model request.
const github = (() => {
  function username(input) {
    const raw = input
      .trim()
      .replace(/^@/, "")
      .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
      .replace(/\/$/, "");
    return /^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(raw)
      ? raw
      : "";
  }

  // Measure how someone works, not how much. Pushes alone count toward no job:
  // with coding agents everyone pushes in bursts. What differs is where the work
  // goes: many repos or one, other people's PRs, other people's issue trackers.
  // Repo names stay in the browser. Only these integers leave it.
  const signalKeys = [
    "actions",
    "pushes",
    "opened",
    "reviews",
    "closed",
    "comments",
    "away",
    "created",
    "releases",
    "commits",
    "spread",
    "focus",
    "stay",
  ];
  function measure(events, commits = []) {
    const s = Object.fromEntries(signalKeys.map((k) => [k, 0]));
    const home = new Map(),
      talk = [],
      days = new Set(),
      repos = new Set();
    const visit = (repo, date) => {
      if (!repo || !date) return;
      if (!home.has(repo)) home.set(repo, { days: new Set(), commits: 0 });
      home.get(repo).days.add(date.slice(0, 10));
    };
    for (const e of events) {
      if (!e?.public) continue;
      const action = e.payload?.action,
        repo = e.repo?.name;
      if (e.type === "PushEvent") {
        s.pushes++;
        visit(repo, e.created_at);
      } else if (e.type === "PullRequestEvent" && action === "opened") {
        s.opened++;
        visit(repo, e.created_at);
      } else if (e.type === "PullRequestReviewEvent" && action === "created")
        s.reviews++;
      else if (e.type === "IssuesEvent" && action === "closed") s.closed++;
      else if (e.type === "IssuesEvent" && action === "opened") {
        s.comments++;
        talk.push(repo);
      } else if (e.type === "IssueCommentEvent" && action === "created") {
        s.comments++;
        talk.push(repo);
      } else if (
        e.type === "CreateEvent" &&
        e.payload?.ref_type === "repository"
      )
        s.created++;
      else if (e.type === "ReleaseEvent" && action === "published")
        s.releases++;
      else continue;
      s.actions++;
      if (repo || e.repo?.id) repos.add(repo?.toLowerCase() || e.repo.id);
      if (e.created_at) days.add(e.created_at.slice(0, 10));
    }
    for (const c of commits) {
      const repo = c?.repository?.full_name,
        date = c?.commit?.author?.date;
      if (!repo || !date) continue;
      visit(repo, date);
      days.add(date.slice(0, 10));
      repos.add(repo.toLowerCase());
      home.get(repo).commits++;
      s.commits++;
    }
    // Talking where you don't ship is the outward-facing part.
    s.away = talk.filter((r) => r && !home.has(r)).length;
    const counts = [...home.values()];
    // Open PRs and pushes count for return visits, never as authored commits.
    s.spread = counts.filter((r) => r.commits > 0).length;
    const top = Math.max(0, ...counts.map((r) => r.commits));
    s.focus = s.commits ? Math.round((top / s.commits) * 100) : 0;
    s.stay = Math.max(0, ...counts.map((r) => r.days.size));
    for (const k of signalKeys) s[k] = Math.min(s[k], 100);
    return { signals: s, days: days.size, repos: repos.size };
  }

  // Each habit needs repeated evidence and is weighted 0 to 10 by its share of
  // the public activity, so a busy account doesn't win every axis at once.
  function habits(s) {
    const facts = [];
    const add = (role, weight, proof, habit) =>
      facts.push({
        role,
        weight: Math.min(10, Math.round(weight)),
        proof,
        habit,
      });
    const plural = (n, word, end = "s") =>
      n + " " + word + (n === 1 ? "" : end);
    const share = (n) => n / Math.max(s.actions, 1);
    const ramp = (x, full) => Math.min(1, x / full);
    if (s.reviews >= 2)
      add(
        "adult",
        3 + 7 * ramp(share(s.reviews), 0.25),
        plural(s.reviews, "PR review") + " in 30 days",
        "You make time to review changes.",
      );
    if (s.comments >= 3)
      add(
        "hot",
        2 + 6 * ramp(share(s.comments), 0.3) + (s.away >= 3 ? 2 : 0),
        s.comments + " issues or comments in 30 days",
        s.away >= 3
          ? "You join discussions beyond the repos you push to."
          : "You keep the conversation going in issues and PRs.",
      );
    const deep = s.stay >= 7 && (s.commits < 8 || s.focus >= 50);
    const upkeep = s.closed + s.releases;
    if (deep || upkeep >= 3)
      add(
        "sre",
        (deep ? 3 + ramp(s.stay - 7, 14) * 4 : 1) + Math.min(3, upkeep / 2),
        deep
          ? "Back in the same repo on " + s.stay + " different days"
          : plural(s.closed, "issue") +
              " closed, " +
              plural(s.releases, "release") +
              " in 30 days",
        deep
          ? "You keep coming back to the same project."
          : "You close the loop on issues and releases.",
      );
    const wide = s.spread >= 4 && (s.commits < 8 || s.focus < 50);
    if (wide || s.created >= 2)
      add(
        "slop",
        (wide ? 3 + ramp(s.spread - 4, 6) * 4 : 2) + Math.min(3, s.created),
        s.created >= 2
          ? plural(s.created, "new repo") + " in 30 days"
          : "Commits across " + s.spread + " repos",
        s.created >= 2
          ? "You start new projects faster than most people name them."
          : "You spread your work across a lot of projects.",
      );
    return facts.sort((a, b) => b.weight - a.weight);
  }

  // Counts only: no titles, no model.
  function read(events, commits = []) {
    const { signals, days, repos } = measure(events, commits);
    const facts = habits(signals);
    const [first, second] = facts;
    const id =
      signals.actions + signals.commits < 3
        ? null
        : !first || first.weight === second?.weight
          ? "smooth"
          : first.role;
    const lines = {
      slop: "You brought a working version to the brainstorm.",
      sre: "You fixed it. Then you came back to check.",
      adult: "You’re the last stop before merge.",
      hot: "Even your code comes with a conversation.",
      smooth: "Your public work is a group project of one.",
    };
    return {
      id,
      // "stealth": the handle exists but shows too little public work to read.
      state: id ? "counts" : "stealth",
      // Raw inputs for a future calibrator, kept apart from the role points.
      features: { signals, subject: null },
      // The two samples can overlap. Count records, not distinct actions.
      total: signals.actions + signals.commits,
      days,
      repos,
      line: lines[id] || "Your best work might be in a private repo.",
      evidence:
        facts
          .slice(0, 2)
          .map((f) => f.proof)
          .join(" · ") ||
        (signals.actions + signals.commits
          ? "Public work, but no habit stands out yet."
          : "No public work events in this sample."),
      signals,
      sampled: events.length,
    };
  }

  // Keep why a read failed: a missing handle and a failed request mean different things.
  const fail = (message, state = "failed") =>
    Object.assign(new Error(message), { state });
  async function feed(name, signal) {
    if (!name || username(name) !== name)
      throw fail("Enter a GitHub username or profile URL.", "invalid");
    const response = await fetch(
      "https://api.github.com/users/" +
        encodeURIComponent(name) +
        "/events/public?per_page=100",
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal,
        cache: "no-store",
      },
    );
    if (response.status === 404)
      throw fail("No public profile found. Check the username.", "missing");
    if (response.status === 403 || response.status === 429)
      throw fail("GitHub is limiting requests. Try again later.");
    if (!response.ok)
      throw fail("GitHub is unavailable. Try again in a minute.");
    const events = await response.json();
    if (!Array.isArray(events))
      throw fail("GitHub didn’t return a feed. Try again.");
    return events;
  }
  async function lookup(name, signal) {
    return read(await feed(name, signal));
  }

  // Only public title lines go beyond the browser. Keep source links for the breakdown.
  function collect(name, commits, issues, now = Date.now()) {
    const projects = new Map(),
      seen = new Set(),
      items = [],
      sources = [];
    const matches = (login) => login?.toLowerCase() === name.toLowerCase();
    for (const row of [...issues.slice(0, 6), ...commits.slice(0, 14)]) {
      const kind = row.commit
        ? "commit"
        : row.pull_request?.merged_at
          ? "merged PR"
          : row.pull_request
            ? "PR"
            : "issue";
      const date = row.commit?.author?.date || row.created_at;
      const age = Math.floor((now - Date.parse(date)) / 60000);
      if (
        !Number.isFinite(age) ||
        age < 0 ||
        age > 90 * 1440 ||
        !matches(row.author?.login || row.user?.login)
      )
        continue;
      const match =
        /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/(?:commit\/[a-f0-9]{40}|(?:pull|issues)\/\d+)$/.exec(
          row.html_url,
        );
      if (!match) continue;
      const project = match[1] + "/" + match[2];
      // Agents write "fix(scope): …" for every kind of change. Drop the label
      // and PR number so the model reads the change itself.
      let title = (row.commit?.message || row.title || "")
        .split(/[\r\n]/)[0]
        .replace(/^(?:\[[^\]]{1,30}\]\s*)+/, "")
        .replace(/^[a-z]+(?:\([^)]{0,40}\))?!?:\s*/i, "")
        .replace(/\s*\(#\d+\)\s*$/, "")
        .replace(/^[\s:–—-]+/, "")
        .replace(
          /(?:https?:\/\/|www\.)\S+|\S*@\S+|[\w.-]+\/[\w.-]+|[\w-]{28,}|[\p{C}]/giu,
          " ",
        )
        .replace(/\s+/g, " ")
        .trim();
      for (const term of [name, match[1], match[2]]) {
        title = title.replace(
          new RegExp("\\b" + term.replaceAll(".", "\\.") + "\\b", "ig"),
          "project",
        );
      }
      title = title.slice(0, 110).trim();
      title = title.charAt(0).toUpperCase() + title.slice(1);
      if (
        title.length < 4 ||
        seen.has(title) ||
        /^(?:merge (?:remote-tracking branch|branch|pull request)|bump |chore\(deps\)|wip$|revert "merge)/i.test(
          title,
        )
      )
        continue;
      seen.add(title);
      if (!projects.has(project)) projects.set(project, projects.size + 1);
      items.push([kind, age, projects.get(project), title]);
      sources.push({ kind, title, url: row.html_url });
    }
    return { items, sources };
  }

  async function compare(name, signal) {
    const cutoff = new Date(Date.now() - 90 * 86400000)
      .toISOString()
      .slice(0, 10);
    let incompleteSearch = false;
    async function search(type, field, sort, limit, kind = "") {
      const query = encodeURIComponent(
        "author:" + name + kind + " " + field + ":>=" + cutoff,
      );
      const url =
        "https://api.github.com/search/" +
        type +
        "?q=" +
        query +
        "&sort=" +
        sort +
        "&order=desc&per_page=" +
        limit;
      try {
        const res = await fetch(url, {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.items)) {
            if (data.incomplete_results) incompleteSearch = true;
            return data.items;
          }
        }
      } catch {
        /* Public search has its own, smaller quota. */
      }
      incompleteSearch = true;
      return [];
    }
    // Search separately so active PR authors still have room for issues.
    // A wider commit sample measures breadth; only 14 titles go further.
    const [events, commits, pulls, issues] = await Promise.all([
      feed(name, signal),
      search("commits", "author-date", "author-date", 50),
      search("issues", "created", "created", 6, " is:pull-request"),
      search("issues", "created", "created", 2, " is:issue"),
    ]);
    // Under load, search can drop the author filter and return anyone's commits.
    const now = Date.now();
    const own = commits.filter((c) => {
      const age = now - Date.parse(c?.commit?.author?.date);
      return (
        c?.author?.login?.toLowerCase() === name.toLowerCase() &&
        age >= 0 &&
        age <= 90 * 86400000
      );
    });
    const basic = read(events, own);
    let hasTitles = false;
    async function readTitles() {
      const { items, sources } = collect(
        name,
        own,
        [...issues, ...pulls].slice(0, 6),
      );
      hasTitles = items.length >= 3;
      if (!hasTitles || signal.aborted) return null;
      const response = await fetch("/api/github", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "same-origin",
        cache: "no-store",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, signals: basic.signals }),
      });
      if (response.status !== 200) return null;
      const result = await response.json();
      const citations = [sources[result.first], sources[result.second]];
      if (
        citations.some((x) => !x) ||
        !result.points ||
        !result.headline ||
        !result.reason ||
        !["slop", "sre", "adult", "hot", "smooth"].includes(result.id) ||
        [result.headline, result.reason, result.process].some(
          (s) =>
            name.length >= 3 && new RegExp("\\b" + name + "\\b", "i").test(s),
        )
      )
        return null;
      const rated =
        result.what &&
        ["slop", "sre", "adult", "hot"].every(
          (k) =>
            Number.isInteger(result.what[k]) &&
            result.what[k] >= 0 &&
            result.what[k] <= 10,
        );
      return {
        id: result.id,
        state: "read",
        features: {
          signals: basic.signals,
          subject: rated
            ? {
                slop: result.what.slop,
                sre: result.what.sre,
                adult: result.what.adult,
                hot: result.what.hot,
              }
            : null,
        },
        points: result.points,
        line: result.headline,
        evidence: result.reason,
        subject: result.subject,
        style: result.style,
        process: result.process,
        proof: result.proof,
        others: result.others,
        weight: result.weight,
        citations,
        sampled: items.length,
      };
    }
    const detailed = await readTitles().catch(() => null);
    if (detailed) return detailed;
    // Keep trustworthy activity counts even if a search or the title read failed.
    // A partial sample cannot establish that an account is quiet.
    if (basic.state === "stealth" && (incompleteSearch || hasTitles))
      return { state: "failed", id: null };
    return basic;
  }

  // An AI read keeps for a day. A counts-only or quiet result may be a passing
  // rate limit or model outage, so it keeps for an hour.
  const keep = { read: 864e5, counts: 36e5, stealth: 36e5 };
  const local = () => (typeof stash !== "undefined" ? stash : null);
  function create(onChange, load = compare, cache) {
    let name = "",
      receipt = null,
      problem = "",
      state = null,
      controller = null;
    function reset() {
      controller?.abort();
      controller = null;
      name = problem = "";
      receipt = state = null;
    }
    // Explicit removal forgets the saved read. Replay only resets this session.
    function remove() {
      const store = cache === undefined ? local() : cache;
      store?.remove(receipt);
      reset();
    }
    async function start(login, fromResult) {
      reset();
      name = login;
      const request = (controller = new AbortController());
      const timer = setTimeout(() => request.abort(), 16500);
      request.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
      onChange(false);
      try {
        const store = cache === undefined ? local() : cache;
        const saved = store?.get("gh1", login);
        const result = saved || (await load(login, request.signal));
        if (request === controller) {
          if (request.signal.aborted) throw Error("GitHub took too long. Try again.");
          if (result?.state === "failed") throw fail("GitHub couldn't finish the lookup. Try again later.");
          if (!saved && keep[result?.state])
            store?.set("gh1", login, result, keep[result.state]);
          receipt = result;
          state = result?.state || null;
        }
      } catch (e) {
        if (request === controller) state = e.state || "failed";
        if (request === controller)
          problem =
            e.name === "Error"
              ? e.message
              : "GitHub didn’t respond. Check your connection and retry.";
      } finally {
        clearTimeout(timer);
        if (request === controller) {
          controller = null;
          onChange(fromResult && !!receipt);
        }
      }
    }
    function edit(fromResult, onClose) {
      const unified = typeof receiptsProfile !== "undefined";
      const dialog = document.createElement("dialog");
      dialog.className = "github-dialog";
      dialog.setAttribute("aria-labelledby", "gh-heading");
      dialog.innerHTML = `<form>
        <div class="gh-top"><span>${unified ? "Your receipts" : "Bonus card"}</span><button class="gh-close" type="button" aria-label="Close">×</button></div>
        <h2 id="gh-heading" class="big">${unified ? "Add GitHub" : "Does GitHub agree?"}</h2>
        <p>Personalize your result with public work from the last 90 days. Yoni can see your username and answers.</p>
        <label for="gh-user">GitHub username or profile URL</label>
        <input id="gh-user" placeholder="@username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" required />
        <p class="gh-error" role="alert"></p>
        <button type="submit" class="action dark">${unified ? "Use my GitHub →" : "Compare with GitHub →"}</button>
        <button class="gh-clear" type="button">Remove GitHub</button>
      </form>`;
      const field = dialog.querySelector("input"),
        error = dialog.querySelector(".gh-error");
      field.value = name;
      error.textContent = problem;
      const clear = dialog.querySelector(".gh-clear");
      clear.hidden = !name;
      function close() {
        dialog.close();
        dialog.remove();
        onClose?.();
      }
      dialog.oncancel = (event) => {
        event.preventDefault();
        close();
      };
      clear.onclick = () => {
        remove();
        close();
        onChange(false);
      };
      dialog.querySelector(".gh-close").onclick = close;
      dialog.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        const login = username(field.value);
        if (!login) {
          error.textContent = "Use just your handle or github.com/username.";
          field.focus();
          return;
        }
        close();
        start(login, fromResult);
      };
      document.body.append(dialog);
      dialog.showModal();
      field.focus();
    }
    return {
      reset,
      remove,
      edit,
      start,
      get submittedLogin() {
        return name;
      },
      get hasName() {
        return !!name;
      },
      // read, counts, stealth, missing, invalid or failed. Null before a lookup.
      get state() {
        return state;
      },
      get receipt() {
        return receipt;
      },
      get problem() {
        return problem;
      },
      get pending() {
        return !!controller;
      },
      // The handle behind a finished read, for the player's own cards.
      get name() {
        return receipt ? name : "";
      },
      get label() {
        if (controller) return "Checking GitHub…";
        if (problem) return "GitHub failed · Retry";
        return receipt ? "@" + name : "＋ Add GitHub";
      },
    };
  }
  return {
    username,
    signalKeys,
    measure,
    habits,
    read,
    lookup,
    collect,
    compare,
    create,
  };
})();
if (typeof module !== "undefined") module.exports = github;
