// The visit nonce is unrelated to the quiz run. No handle survives the dialog:
// a finished read stays on this device for a week under a hashed key, so a
// replay doesn't spend another of the pilot's lookups.
const xCompare = (() => {
  let visit;
  const week = 7 * 864e5;
  // Resolved at use, so script order doesn't matter.
  const local = () => (typeof stash !== "undefined" ? stash : null);
  function username(input) {
    const user = input
      .trim()
      .replace(/^(?:(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/|@)/i, "")
      .replace(/\/$/, "");
    return /^[a-z0-9_]{1,15}$/i.test(user) ? user : "";
  }
  function edit(existing, onChange, cache) {
    const dialog = document.createElement("dialog");
    dialog.className = "github-dialog x-dialog";
    dialog.setAttribute("aria-labelledby", "x-heading");
    dialog.innerHTML = `<form>
      <div class="gh-top"><span>Bonus card</span><button class="gh-close" type="button" aria-label="Close">×</button></div>
      <h2 id="x-heading" class="big">Does X agree?</h2>
      <p>See which job you do on the timeline.</p>
      <label for="x-user">Your X handle</label>
      <input id="x-user" placeholder="@username" maxlength="100" autocomplete="off" autocapitalize="none" spellcheck="false" required>
      <small id="x-note">AI reads up to 10 of your public posts, including replies. We strip handles and links first. We don’t save your posts. Your result stays on this device for a week. Your quiz answers stay separate.</small>
      <p class="gh-error" role="alert"></p>
      <button type="submit" aria-describedby="x-note" class="action dark">Compare my posts →</button>
      <button type="button" class="gh-clear">Remove X card</button>
    </form>`;
    const field = dialog.querySelector("input"),
      error = dialog.querySelector(".gh-error"),
      submit = dialog.querySelector("[type=submit]"),
      clear = dialog.querySelector(".gh-clear");
    clear.hidden = !existing;
    let pending = null,
      closed = false;
    function close() {
      closed = true;
      pending?.abort();
      field.value = "";
      dialog.close();
      dialog.remove();
    }
    dialog.querySelector(".gh-close").onclick = close;
    dialog.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    clear.onclick = () => {
      close();
      onChange(null);
    };
    dialog.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      if (pending || closed) return;
      const handle = username(field.value);
      if (!handle) {
        error.textContent = "Enter your @handle or X profile link.";
        field.focus();
        return;
      }
      pending = new AbortController();
      const store = cache === undefined ? local() : cache;
      const saved = store?.get("x1", handle);
      if (saved) {
        pending = null;
        close();
        onChange(saved);
        return;
      }
      const timer = setTimeout(() => pending?.abort(), 24500);
      submit.disabled = field.disabled = true;
      submit.textContent = "Reading your posts…";
      error.textContent = "";
      try {
        visit ??= window.crypto.randomUUID();
        const res = await fetch("/api/x", {
          method: "POST",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ handle, consent: "x-ai-v1", visit }),
          signal: pending.signal,
        });
        if (closed) return;
        if (!res.ok) {
          error.textContent =
            {
              404: "No public posts found. Check your handle or try a public account.",
              410: "All 100 pilot spots are taken. Your quiz cards are still here.",
              429: "Try again in 10 minutes. Your result is safe.",
            }[res.status] || "X is unavailable right now. Try again later.";
          return;
        }
        const data = await res.json();
        store?.set("x1", handle, data, week);
        if (closed) return;
        close();
        onChange(data);
      } catch {
        if (!closed)
          error.textContent =
            "X didn’t respond. Your quiz cards are still here.";
      } finally {
        clearTimeout(timer);
        pending = null;
        submit.disabled = field.disabled = false;
        submit.textContent = "Compare my posts →";
      }
    };
    document.body.append(dialog);
    dialog.showModal();
    field.focus();
  }
  return { edit, username };
})();
