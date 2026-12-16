// Rebuild the GitHub signals from the search API (events API is blocked here).
const fs = require("fs");
const { search } = require("./gh.cjs");
const D90 = "2026-09-17", D30 = "2026-11-16", TARGET = 16;
const cands = JSON.parse(fs.readFileSync("data/candidates.json"));
const outFile = "data/profiles.jsonl";
const done = new Map();
if (fs.existsSync(outFile)) for (const l of fs.readFileSync(outFile, "utf8").split("\n").filter(Boolean)) { const p = JSON.parse(l); done.set(p.login, p); }
const repoOf = (url) => url?.split("/repos/")[1] || "";
const count = (label) => [...done.values()].filter((p) => p.label === label && p.state === "active").length;
(async () => {
  // interleave buckets so each fills evenly
  const byLabel = {}; for (const c of cands) (byLabel[c.label] ||= []).push(c);
  const order = []; for (let i = 0; i < 80; i++) for (const l of Object.keys(byLabel)) if (byLabel[l][i]) order.push(byLabel[l][i]);
  for (const c of order) {
    if (done.has(c.login) || count(c.label) >= TARGET) continue;
    const L = c.login;
    const cm = await search("commits", { q: `author:${L} author-date:>${D90}`, per_page: "50", sort: "author-date" });
    const commits = (cm.items || []).filter((i) => i.author?.login?.toLowerCase() === L.toLowerCase())
      .map((i) => ({ repo: i.repository?.full_name, date: i.commit?.author?.date, title: (i.commit?.message || "").split("\n")[0].slice(0, 110) }))
      .filter((i) => i.repo && !/^Merge (pull request|branch|remote-tracking)/.test(i.title));
    const pr = await search("issues", { q: `author:${L} type:pr created:>${D90}`, per_page: "10", sort: "created" });
    const prs = (pr.items || []).map((i) => ({ repo: repoOf(i.repository_url), title: i.title.slice(0, 110), merged: !!i.pull_request?.merged_at, date: i.created_at }));
    const p = { login: L, label: c.label, kw: c.kw, commits, prs, prTotal: pr.total_count || 0, commitTotal: commits.length };
    if (commits.length + prs.length < 3) { p.state = "quiet"; }
    else {
      p.state = "active";
      const is = await search("issues", { q: `author:${L} type:issue created:>${D90}`, per_page: "6", sort: "created" });
      p.issues = (is.items || []).map((i) => ({ repo: repoOf(i.repository_url), title: i.title.slice(0, 110), closed: i.state === "closed" }));
      p.issueTotal = is.total_count || 0;
      const rv = await search("issues", { q: `reviewed-by:${L} -author:${L} type:pr updated:>${D30}`, per_page: "1" });
      p.reviews = rv.total_count || 0;
      const co = await search("issues", { q: `commenter:${L} -author:${L} updated:>${D30}`, per_page: "20" });
      p.comments = co.total_count || 0;
      p.commentRepos = (co.items || []).map((i) => repoOf(i.repository_url));
      const rp = await search("repositories", { q: `user:${L} fork:false pushed:>${D90}`, per_page: "8", sort: "updated" });
      p.repos = (rp.items || []).map((r) => ({ name: r.name, description: (r.description || "").slice(0, 160), language: r.language, topics: (r.topics || []).slice(0, 6), stars: r.stargazers_count }));
      p.repoTotal = rp.total_count || 0;
    }
    done.set(L, p);
    fs.appendFileSync(outFile, JSON.stringify(p) + "\n");
    console.log(new Date().toISOString().slice(11, 19), L, c.label, p.state, ["sre", "slop", "adult", "hot"].map((l) => l + ":" + count(l)).join(" "));
    if (["sre", "slop", "adult", "hot"].every((l) => count(l) >= TARGET)) break;
  }
  console.log("DONE");
})();
