// Conversation structure is descriptive only. It never awards points.
function samplePosts(posts, owner, limit = 10) {
  const items = [],
    seen = new Set();
  let replies = 0,
    threads = 0,
    quotes = 0;
  for (const post of posts.slice(0, limit)) {
    if (
      !post?.id ||
      seen.has(post.id) ||
      post.author_id !== owner ||
      post.referenced_tweets?.some((r) => r.type === "retweeted")
    )
      continue;
    const raw = post.note_tweet?.text || post.text;
    if (typeof raw !== "string") continue;
    const text = raw
      .replace(
        /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w.-]+|@[a-z0-9_]+|(?:\+?\d[ ().-]*){9,}/gi,
        " ",
      )
      .replace(/[\p{C}\s]+/gu, " ")
      .trim()
      .slice(0, 650);
    if (!text) continue;
    seen.add(post.id);
    let format = "post";
    if (post.in_reply_to_user_id === owner) {
      format = "thread";
      threads++;
    } else if (post.in_reply_to_user_id) {
      format = "reply";
      replies++;
    } else if (post.referenced_tweets?.some((r) => r.type === "quoted")) {
      format = "quote";
      quotes++;
    }
    items.push({ post: items.length + 1, format, text });
  }
  return { items, counts: { total: items.length, replies, threads, quotes } };
}

async function readX(
  handle,
  token,
  request = fetch,
  analyze = null,
  limit = 10,
) {
  const signal = AbortSignal.timeout(7000);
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
      `/tweets?max_results=${limit}&exclude=retweets&tweet.fields=author_id,in_reply_to_user_id,referenced_tweets,note_tweet`,
  );
  if (posts === null) return null;
  const { items, counts } = samplePosts(posts || [], user.id, limit);
  if (counts.total < 5) return { ...counts, id: null, mode: "sparse" };
  // Model outages never become an X outage or a verdict based on reply counts.
  if (analyze) {
    try {
      const read = await analyze(items);
      if (read) return { ...counts, ...read, mode: read.id ? "ai" : "unclear" };
      return { ...counts, id: null, mode: "unclear" };
    } catch (error) {
      console.warn(
        /^gateway_\d{3}$/.test(error.message)
          ? "x_" + error.message
          : "x_analysis_unavailable",
      );
    }
  }
  return { ...counts, id: null, mode: "unavailable" };
}
module.exports = { samplePosts, readX };
