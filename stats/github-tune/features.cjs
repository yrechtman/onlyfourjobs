// Turn a collected profile into model input: numbered projects, no names or handles.
function features(p) {
  if (p.state !== "active") return { state: p.state };
  const home = new Map();
  const proj = (repo) => { if (!repo) return 0; if (!home.has(repo)) home.set(repo, home.size + 1); return home.get(repo); };
  const days = new Map(), per = new Map();
  for (const c of p.commits) { proj(c.repo); per.set(c.repo, (per.get(c.repo) || 0) + 1); (days.get(c.repo) || days.set(c.repo, new Set()).get(c.repo)).add(c.date?.slice(0, 10)); }
  const items = [
    ...p.commits.slice(0, 14).map((c) => ["commit", proj(c.repo), c.title]),
    ...p.prs.slice(0, 6).map((r) => [r.merged ? "merged PR" : "PR", proj(r.repo), r.title]),
    ...(p.issues || []).slice(0, 4).map((r) => ["issue", proj(r.repo), r.title]),
  ].map(([kind, project, title]) => ({ kind, project, title: title.replace(/@[\w-]+/g, "@someone").replace(/https?:\/\/\S+/g, "[link]") }));
  const ownRepos = new Set([...p.commits.map((c) => c.repo), ...p.prs.map((r) => r.repo)]);
  const top = Math.max(0, ...per.values());
  const counts = {
    commits_90d: p.commits.length,
    repos_with_commits: per.size,
    share_in_top_repo_pct: p.commits.length ? Math.round((top / p.commits.length) * 100) : 0,
    most_days_in_one_repo: Math.max(0, ...[...days.values()].map((s) => s.size)),
    prs_opened_90d: p.prTotal,
    prs_merged_in_sample: p.prs.filter((r) => r.merged).length,
    prs_to_other_peoples_repos: p.prs.filter((r) => r.repo && !r.repo.toLowerCase().startsWith(p.login.toLowerCase() + "/")).length,
    issues_opened_90d: p.issueTotal || 0,
    reviews_of_others_30d: p.reviews || 0,
    comments_on_others_30d: p.comments || 0,
    comments_where_they_dont_ship: (p.commentRepos || []).filter((r) => !ownRepos.has(r)).length,
    own_repos_pushed_90d: p.repoTotal || 0,
  };
  const repos = (p.repos || []).map((r) => ({ description: r.description.replace(/https?:\/\/\S+/g, ""), language: r.language, topics: r.topics, stars: r.stars }));
  return { state: "active", counts, items, repos };
}
module.exports = { features };
