// Only aggregate observations leave this module. A post can count once per axis.
const cues = {
  slop: /\b(?:shipped|launched|released|prototyped|built|made a demo|live now|just published|new feature|try it here)\b/i,
  sre: /\b(?:fixed|debugged|patched|rolled back|root cause|postmortem|regression|outage|repro steps|latency|bug fix|test case)\b/i,
  adult:
    /\b(?:decided|prioriti[sz]ed|trade-?offs?|cut scope|pushed back|ruled out|lessons? learned|my advice|i recommend|we chose|we stopped|we cancelled|we canceled)\b/i,
  hot: /\b(?:introducing|meet the team|join (?:us|me)|who.s coming|we.re hiring|looking for|dm me|come (?:to|see)|sign up|shout ?out|congrats|congratulations)\b/i,
};
function summarize(posts, owner) {
  const points = { hot: 0, slop: 0, sre: 0, adult: 0 };
  const seen = new Set();
  let replies = 0,
    threads = 0,
    quotes = 0;
  for (const post of posts.slice(0, 10)) {
    if (
      !post?.id ||
      seen.has(post.id) ||
      typeof post.text !== "string" ||
      post.author_id !== owner ||
      post.referenced_tweets?.some((r) => r.type === "retweeted")
    )
      continue;
    const text = post.text.replace(/https?:\/\/\S+|@[a-z0-9_]+/gi, " ").trim();
    if (!text) continue;
    seen.add(post.id);
    const reply =
      post.in_reply_to_user_id && post.in_reply_to_user_id !== owner;
    if (reply) replies++;
    else if (post.in_reply_to_user_id === owner) threads++;
    else if (post.referenced_tweets?.some((r) => r.type === "quoted")) quotes++;
    for (const [axis, pattern] of Object.entries(cues))
      if ((axis === "hot" && reply) || pattern.test(text)) points[axis]++;
  }
  const total = seen.size;
  const [first, second] = Object.keys(points).sort(
    (a, b) => points[b] - points[a],
  );
  const id =
    total >= 5 && points[first] >= 3 && points[first] - points[second] >= 2
      ? first
      : null;
  return { id, points, total, replies, threads, quotes };
}

async function readX(handle, token, request = fetch) {
  const signal = AbortSignal.timeout(8500);
  async function get(path) {
    const res = await request("https://api.x.com/2/" + path, {
      headers: { Authorization: "Bearer " + token },
      signal,
      redirect: "error",
      cache: "no-store",
    });
    if (res.status === 404) return null;
    if (!res.ok) throw Error("X unavailable");
    const json = await res.json();
    if (
      json.errors?.length &&
      !json.data &&
      !json.errors.every((e) => e.type?.endsWith("/resource-not-found"))
    )
      throw Error("X unavailable");
    return json.data;
  }
  const user = await get(
    "users/by/username/" + handle + "?user.fields=protected",
  );
  if (user?.protected !== false || !/^\d+$/.test(user.id)) return null;
  const posts = await get(
    "users/" +
      user.id +
      "/tweets?max_results=10&exclude=retweets&tweet.fields=author_id,in_reply_to_user_id,referenced_tweets",
  );
  return summarize(posts || [], user.id);
}
module.exports = { summarize, readX };
