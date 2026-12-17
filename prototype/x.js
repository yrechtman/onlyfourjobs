// The visit nonce is unrelated to the quiz run. Submitted handles also accompany the private
// quiz record. A finished read stays on this device for a week under a hashed key,
// so a replay doesn't spend another of the pilot's lookups.
const xCompare = (() => {
  let visit;
  // A 410 is the lifetime cap. Replaying cannot make another lookup available.
  const capacity = "X lookups are closed.";
  let full = false;
  const week = 7 * 864e5;
  // Resolved at use, so script order doesn't matter. Bump "x2" when scoring changes.
  const local = () => (typeof stash !== "undefined" ? stash : null);
  // The combined profile needs X's numeric features, which older saved reads lack.
  const kind = () => (typeof receiptsProfile !== "undefined" ? "x2p" : "x2");
  function username(input) {
    const user = input
      .trim()
      .replace(/^(?:(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/|@)/i, "")
      .replace(/\/$/, "");
    return /^[a-z0-9_]{1,15}$/i.test(user) ? user : "";
  }
  // This check contains no handle, never reserves a read and never delays play.
  async function checkAvailability() {
    try {
      const response = await fetch("/api/x", { credentials: "omit", referrerPolicy: "no-referrer" });
      if (response.ok && (await response.json()).available === false) full = true;
    } catch { /* A failed hint does not disable a working lookup. */ }
    return !full;
  }
  async function read(handle, controller, cache) {
    const store = cache === undefined ? local() : cache;
    const saved = store?.get(kind(), handle);
    if (saved) return { data: saved };
    if (full) return { error: capacity };
    visit ??= window.crypto.randomUUID();
    // Allow for the X request (7s), inference (32s) and network overhead.
    const timer = setTimeout(() => controller.abort(), 45000);
    controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    try {
      const res = await fetch("/api/x", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, consent: "x-ai-v2", visit }),
        signal: controller.signal,
      });
      if (res.status === 410 && !controller.signal.aborted) {
        full = true;
        return { error: capacity };
      }
      if (!res.ok)
        return {
          error:
            {
              404: "Account missing or private. Try a public X handle.",
              429: "Try again in 10 minutes. Your result is safe.",
            }[res.status] || "X is unavailable right now. Try again later.",
        };
      const data = await res.json();
      if (
        !data ||
        !Number.isInteger(data.total) ||
        (data.id &&
          (!data.line ||
            !Array.isArray(data.examples) ||
            data.examples.length < 2))
      )
        return { error: "We couldn’t read that timeline. Try again later." };
      if (controller.signal.aborted)
        return { error: "X didn’t respond. Your quiz result is safe." };
      // A provider outage or rejected copy can also arrive as HTTP 200.
      // Keep only supported verdicts, never a transient fallback.
      if (
        data.mode === "ai" &&
        ["slop", "sre", "adult", "hot"].includes(data.id) &&
        data.total >= 5 && data.total <= 25 &&
        data.examples.every((e) =>
          Number.isInteger(e?.post) && e.post >= 1 && e.post <= data.total &&
          typeof e.observation === "string" && e.observation.trim()
        ) &&
        new Set(data.examples.map((e) => e.post)).size >= 2
      )
        store?.set(kind(), handle, data, week);
      return { data };
    } catch {
      return { error: "X didn’t respond. Your quiz result is safe." };
    } finally {
      clearTimeout(timer);
    }
  }
  function remove(data) {
    local()?.remove(data);
  }
  function edit(existing, onChange, problem = "", onFull, onAttempt) {
    if (full) return;
    const unified = typeof receiptsProfile !== "undefined";
    const action = unified ? "Use my posts →" : "Compare my posts →";
    const dialog = document.createElement("dialog");
    dialog.className = "github-dialog x-dialog";
    dialog.setAttribute("aria-labelledby", "x-heading");
    dialog.innerHTML = `<form>
      <div class="gh-top"><span>${unified ? "Your receipts" : "Bonus card"}</span><button class="gh-close" type="button" aria-label="Close">×</button></div>
      <h2 id="x-heading" class="big">Your timeline, decoded</h2>
      <p>Personalize your result with public posts. Yoni can see your handle and answers.</p>
      <label for="x-user">Your X handle</label>
      <input id="x-user" placeholder="@username" maxlength="100" autocomplete="off" autocapitalize="none" spellcheck="false" required>
      <p class="gh-error" role="alert"></p>
      <button type="submit" class="action dark">${action}</button>
      <button type="button" class="gh-clear">${unified ? "Remove X" : "Remove X card"}</button>
    </form>`;
    const field = dialog.querySelector("input"),
      error = dialog.querySelector(".gh-error"),
      submit = dialog.querySelector("[type=submit]"),
      clear = dialog.querySelector(".gh-clear");
    clear.hidden = !existing;
    error.textContent = problem;
    let pending = null,
      closed = false;
    function close() {
      closed = true;
      if (pending && !existing) onAttempt?.(null);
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
      remove(existing);
      close();
      onChange(null);
    };
    dialog.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      if (pending || closed || full) return;
      const handle = username(field.value);
      if (!handle) {
        error.textContent = "Enter your @handle or X profile link.";
        field.focus();
        return;
      }
      pending = new AbortController();
      submit.disabled = field.disabled = true;
      submit.textContent = "Reading your posts…";
      error.textContent = "";
      const submitted = pending;
      if (!existing) onAttempt?.("pending", handle);
      const result = await read(handle, pending);
      if (closed || submitted !== pending) return;
      if (!existing && !result.data) onAttempt?.(full ? "full" : "failed", handle);
      pending = null;
      if (result.data) {
        close();
        onChange(result.data, handle);
      } else if (full) {
        dialog.querySelector("p").remove();
        dialog.querySelector("label").remove();
        field.remove();
        submit.remove();
        error.textContent = capacity;
        dialog.querySelector(".gh-close").focus();
        onFull?.(capacity);
      } else {
        error.textContent = result.error;
        submit.disabled = field.disabled = false;
        submit.textContent = action;
      }
    };
    document.body.append(dialog);
    dialog.showModal();
    field.focus();
  }
  return { edit, username, read, remove, checkAvailability, get full() { return full; } };
})();
