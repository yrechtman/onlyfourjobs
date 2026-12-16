// Browser-only, opt-in. No credential, proxy, storage or quiz score changes.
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

  function create(onChange) {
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
      const timer = setTimeout(() => request.abort(), 8000);
      onChange(false);
      try {
        const result = await lookup(login, request.signal);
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
        <p>Compare your result with up to 100 public GitHub events from the last 30 days.</p>
        <label for="gh-user">GitHub username or profile URL</label>
        <input id="gh-user" placeholder="@username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" required />
        <p class="gh-error" role="alert"></p>
        <button type="submit" class="action dark">Compare with GitHub →</button>
        <small>No sign-in. Your browser asks GitHub directly. Your handle stays off the card.</small>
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
  return { username, read, lookup, create };
})();
if (typeof module !== "undefined") module.exports = github;
