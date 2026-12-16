// Keeps finished GitHub and X reads on this device so a replay doesn't spend
// another lookup. Keys are hashed handles, never the handle itself. Nothing
// here reaches the server, and a browser without storage just skips it.
const stash = (() => {
  const prefix = "ofj:";
  // Associate a displayed result with its opaque key for explicit removal.
  // Replaying clears the deck but leaves completed reads available.
  const keys = new WeakMap();
  function remove(value) {
    const k = keys.get(value);
    if (!k) return;
    keys.delete(value);
    try {
      storage()?.removeItem(k);
    } catch {
      // A browser can revoke storage access during a visit.
    }
  }
  function storage() {
    try {
      return globalThis.localStorage || null;
    } catch {
      return null;
    }
  }
  // Synchronous so a lookup keeps its timing. This only keeps the handle out
  // of plain text; it isn't meant to resist someone with the device.
  function key(kind, handle) {
    let a = 0x811c9dc5,
      b = 0x01000193;
    for (const c of kind + ":" + handle.toLowerCase()) {
      const n = c.codePointAt(0);
      a = Math.imul(a ^ n, 0x01000193) >>> 0;
      b = Math.imul(b ^ n, 0x5bd1e995) >>> 0;
    }
    return prefix + kind + ":" + a.toString(36) + b.toString(36);
  }
  function prune(store, now) {
    for (let i = store.length - 1; i >= 0; i--) {
      const k = store.key(i);
      if (!k?.startsWith(prefix)) continue;
      try {
        if (!(JSON.parse(store.getItem(k))?.until > now)) store.removeItem(k);
      } catch {
        store.removeItem(k);
      }
    }
  }
  function get(kind, handle, now = Date.now()) {
    const store = storage();
    if (!store || !handle) return null;
    try {
      const k = key(kind, handle);
      const entry = JSON.parse(store.getItem(k));
      if (entry?.until > now && entry.value && typeof entry.value === "object") {
        keys.set(entry.value, k);
        return entry.value;
      }
      store.removeItem(k);
    } catch {
      /* Treat unreadable entries as a miss. */
    }
    return null;
  }
  function set(kind, handle, value, ms, now = Date.now()) {
    const store = storage();
    if (!store || !handle || !value) return;
    try {
      prune(store, now);
      const k = key(kind, handle);
      // GitHub citation URLs can include the handle. Keep both URLs and
      // original titles in memory only. The cached breakdown still has scores.
      const result = value.citations ? { ...value, citations: [] } : value;
      store.setItem(k, JSON.stringify({ until: now + ms, value: result }));
      keys.set(value, k);
    } catch {
      /* Full or blocked storage: the next visit reads again. */
    }
  }
  return { get, set, remove };
})();
if (typeof module !== "undefined") module.exports = stash;
