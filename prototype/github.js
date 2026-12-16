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

  // Guess a style from observable actions. Ignore stars, follows, text and repo names.
  function read(events) {
    let pushes = 0,
      opened = 0,
      reviews = 0,
      closed = 0,
      conversations = 0;
    const repos = new Set(),
      days = new Set();
    for (const e of events) {
      if (!e?.public) continue;
      const action = e.payload?.action;
      if (e.type === "PushEvent") pushes++;
      else if (e.type === "PullRequestEvent" && action === "opened") opened++;
      else if (e.type === "PullRequestReviewEvent" && action === "created")
        reviews++;
      else if (e.type === "IssuesEvent" && action === "closed") closed++;
      else if (e.type === "IssueCommentEvent" && action === "created")
        conversations++;
      else continue;
      if (e.repo?.id) repos.add(e.repo.id);
      if (e.created_at) days.add(e.created_at.slice(0, 10));
    }
    const total = pushes + opened + reviews + closed + conversations;
    const plural = (n, word, end = "s") =>
      n + " " + word + (n === 1 ? "" : end);
    const evidence = {
      slop: [
        plural(pushes, "push", "es"),
        plural(opened, "pull request") + " opened",
      ],
      sre: [plural(closed, "issue") + " closed"],
      adult: [plural(reviews, "pull request review")],
      hot: [plural(conversations, "issue or PR comment")],
    };
    // A review or a closed issue can take many pushes. Require repeated evidence.
    const ranking = Object.entries({
      slop: pushes + opened * 2,
      sre: closed * 3,
      adult: reviews * 3,
      hot: conversations * 2,
    }).sort((a, b) => b[1] - a[1]);
    const [winner, score] = ranking[0];
    const id = total < 3 ? null : score === ranking[1][1] ? "smooth" : winner;
    const lines = {
      slop: "You brought a working version to the brainstorm.",
      sre: "Your favorite part of an issue is closing it.",
      adult: "You’re the last stop before merge.",
      hot: "Even your code comes with a conversation.",
      smooth: "Your public work is a group project of one.",
    };
    const stats = ranking
      .flatMap(([k]) => evidence[k])
      .filter((x) => !x.startsWith("0 "));
    return {
      id,
      total,
      days: days.size,
      repos: repos.size,
      line: lines[id] || "Your best work might be in a private repo.",
      evidence:
        stats.slice(0, 2).join(" · ") ||
        "No public work events in this sample.",
      counts: [pushes, opened, reviews, closed, conversations],
      sampled: events.length,
    };
  }

  async function lookup(name, signal) {
    if (!name || username(name) !== name)
      throw new Error("Enter a GitHub username or profile URL.");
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
      throw new Error("No public profile found. Check the username.");
    if (response.status === 403 || response.status === 429)
      throw new Error("GitHub is limiting requests. Try again later.");
    if (!response.ok)
      throw new Error("GitHub is unavailable. Try again in a minute.");
    const events = await response.json();
    if (!Array.isArray(events))
      throw new Error("GitHub didn’t return a feed. Try again.");
    return read(events);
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
      let title = (row.commit?.message || row.title || "")
        .split(/[\r\n]/)[0]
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
      if (
        title.length < 4 ||
        seen.has(title) ||
        /^(?:merge (?:branch|pull request)|bump |chore\(deps\)|wip$|revert "merge)/i.test(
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
    async function search(type, field, sort, limit) {
      const query = encodeURIComponent(
        "author:" + name + " " + field + ":>=" + cutoff,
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
        if (res.ok) return (await res.json()).items || [];
      } catch {
        /* Public search has its own, smaller quota. */
      }
      return [];
    }
    const [basic, commits, issues] = await Promise.all([
      lookup(name, signal),
      search("commits", "author-date", "author-date", 14),
      search("issues", "created", "created", 6),
    ]);
    try {
      const { items, sources } = collect(name, commits, issues);
      if (items.length < 3 || signal.aborted) return basic;
      const response = await fetch("/api/github", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "same-origin",
        cache: "no-store",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, counts: basic.counts }),
      });
      if (response.status !== 200) return basic;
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
        return basic;
      return {
        id: result.id,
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
    } catch {
      return basic;
    }
  }

  function create(onChange, load = compare) {
    let name = "",
      receipt = null,
      problem = "",
      controller = null;
    function reset() {
      controller?.abort();
      controller = null;
      name = problem = "";
      receipt = null;
    }
    async function start(login, fromResult) {
      reset();
      name = login;
      const request = (controller = new AbortController());
      const timer = setTimeout(() => request.abort(), 16500);
      onChange(false);
      try {
        const result = await load(login, request.signal);
        if (request === controller) receipt = result;
      } catch (e) {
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
      const dialog = document.createElement("dialog");
      dialog.className = "github-dialog";
      dialog.setAttribute("aria-labelledby", "gh-heading");
      dialog.innerHTML = `<form>
        <div class="gh-top"><span>Bonus card</span><button class="gh-close" type="button" aria-label="Close">×</button></div>
        <h2 id="gh-heading" class="big">Does GitHub agree?</h2>
        <p>See what your last 90 days of public work say about you.</p>
        <label for="gh-user">GitHub username or profile URL</label>
        <input id="gh-user" placeholder="@username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" required />
        <p class="gh-error" role="alert"></p>
        <button type="submit" class="action dark">Compare with GitHub →</button>
        <small>No sign-in. AI reads up to 20 public commit, PR and issue titles, timing and activity counts. Your quiz answers stay separate.</small>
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
        reset();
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
      edit,
      start,
      get hasName() {
        return !!name;
      },
      get receipt() {
        return receipt;
      },
      get label() {
        if (controller) return "Checking GitHub…";
        if (problem) return "GitHub failed · Retry";
        return receipt ? "@" + name : "＋ Add GitHub";
      },
    };
  }
  return { username, read, lookup, collect, compare, create };
})();
if (typeof module !== "undefined") module.exports = github;
