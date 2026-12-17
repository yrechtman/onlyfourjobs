// The fragment survives /a/new's redirect but never goes to the deck server.
// Only a fresh player visit needs the readers. Replays use the finished deck.
module.exports = function handoff(agent, report) {
  if (report.combined || !/^[789a]/.test(report.code)) return "";
  const answers = agent.answersFrom(agent.decode(report.code));
  return `<script>
(() => {
  const fields = location.hash.slice(1);
  if (!fields || !/(^|&)(github|x)=/.test(fields)) return;
  const base = "/a/${report.code}";
  history.replaceState(null, "", base);
  if (fields.length > 512) return;

  function start() {
    const note = document.createElement("div");
    note.setAttribute("role", "status");
    note.className = "profile-status";
    note.textContent = "Checking your public profiles…";
    document.body.prepend(note);
    document.body.classList.add("checking");
    const preview = setTimeout(() => {
      document.body.classList.add("preview");
      note.textContent = "Your agent’s picks · Still checking profiles…";
    }, 4000);
    const deadline = setTimeout(() => finish(null), 75000);
    function finish(payload) {
      if (!note.isConnected) return;
      clearTimeout(preview);
      clearTimeout(deadline);
      if (payload && payload.length <= 1600 && /^[a-zA-Z0-9_-]+$/.test(payload)) {
        location.replace(base + "~" + payload);
        return;
      }
      document.body.classList.remove("checking", "preview");
      note.remove();
    }
    import("/agent-profile.js")
      .then(({ default: run }) => run(fields, ${JSON.stringify(answers).replaceAll("<", "\\u003c")}, ${!!report.tell}))
      .then(finish, () => finish(null));
  }
  if (document.prerendering) document.addEventListener("prerenderingchange", start, { once: true });
  else start();
})();
</script>`;
};
