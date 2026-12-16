// Replay email answers only for historical agent links and stats.
const email = [
  { key: "name", role: "sre", kind: "fix", text: "Hi {first_name},", fixed: "Hi Dana," },
  {
    key: "typo", role: "sre",
    kind: "fix",
    text: "Were thrilled to finally share this.",
    fixed: "We’re thrilled to finally share this.",
  },
  {
    key: "tenfold", role: "adult",
    kind: "cut",
    text: "It’s guaranteed to 10x your revenue.",
  },
  {
    key: "link", role: "sre",
    kind: "fix",
    text: "See it in action: [link]",
    fixed: "See it in action: onlyfour.app/demo",
  },
  {
    key: "rival", role: "adult",
    kind: "cut",
    text: "Honestly? Better than Salesforce in every way.",
  },
  { key: "free", role: "adult", kind: "cut", text: "Free forever.*" },
  {
    key: "thanks", role: "hot",
    kind: "add",
    text: "Huge thanks to our first 50 customers. You made this.",
  },
  { key: "next", role: "slop", kind: "add", text: "👀 v2 is already in the works." },
  {
    key: "priya", role: "hot",
    kind: "add",
    text: "Shoutout to Priya, who built most of this.",
  },
  {
    key: "demo", role: "slop",
    kind: "add",
    text: "📎 Attach the demo I recorded this morning",
  },
  { key: "reply", role: "hot", kind: "add", text: "P.S. Hit reply. I read every one." },
  { role: "slop", kind: "send", text: "Send it" },
];
const chaos = {
  kind: "chaos",
  prompt: "The launch email goes to 4,812 customers.",
  feed: email,
};
const count = (n, word) => n + " " + word + (n === 1 ? "" : "s");
function launch(answers) {
  const c = answers[13] || { handled: {}, shown: {}, taps: [] };
  const handled = Object.values(c.handled).reduce((n, v) => n + v, 0);
  // Sending counts toward Slop Cannon but isn't an edit.
  const sent = !!c.sent;
  const edits = handled - (sent ? 1 : 0);
  return { handled, edits, sent, c };
}
// What each job did to the email, for the award and the receipts.
const desks = {
  hot: ["adding", "added", "personal line"],
  slop: ["adding", "added", "last-minute extra"],
  sre: ["fixing", "fixed", "typo"],
  adult: ["cutting", "cut", "risky claim"],
};
const did = (c, id) =>
  (c.handled[id] || 0) - (id === "slop" && c.sent ? 1 : 0);
function award(answers) {
  const { edits, sent, c } = launch(answers);
  if (!edits) return sent ? "hitting send without reading it" : "letting max send the launch email for you";
  if (edits >= 10) return "touching every line of the launch email";
  if (!c.handled.adult && c.shown?.adult) return "promising 4,812 customers 10x revenue";
  const top = Object.keys(desks).sort((a, b) => did(c, b) - did(c, a))[0];
  const n = did(c, top),
    [verb, , noun] = desks[top];
  const all = n === c.shown?.[top] - (top === "slop" ? 1 : 0) ? "all " : "";
  return verb + " " + all + count(n, noun) + " to the launch email";
}
function subhead(answers) {
  const { edits, sent, c } = launch(answers);
  return !c.handled.adult
    ? "The launch email promised 4,812 customers 10x revenue."
    : !c.handled.sre
      ? "The launch email opened with “Hi {first_name},”"
      : (c.handled.hot || 0) >= 2
        ? "Customers called the launch email “weirdly personal.”"
        : "The launch email went out with " +
          count(edits, "last-minute edit") +
          (sent ? "." : ", on a timer.");
}
function receipt(found, answer, id, i) {
  const n = did(answer, id);
  const [, past, noun] = desks[id];
  if (n)
    found.push([
      Math.min(n, 3) + (answer.first === id ? 1 : 0),
      i,
      "Launch email: " + past + " " + count(n, noun),
    ]);
  else if (id === "slop" && answer.first === "slop" && answer.sent)
    found.push([2, i, "Launch email: hit send before anything else"]);
}
module.exports = { email, round: chaos, award, subhead, receipt };
