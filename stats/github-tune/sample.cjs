// Candidate accounts by bio keyword. The keyword is a weak label, independent of activity.
const fs = require("fs");
const { search } = require("./gh.cjs");
const buckets = {
  sre: ['"site reliability"', "SRE", '"platform engineer"', "devops", '"infrastructure engineer"', '"security engineer"'],
  slop: ['"indie hacker"', '"building in public"', "hackathon", "prototyping", '"serial builder"', '"weekend projects"'],
  adult: ["CTO", '"engineering manager"', '"VP of engineering"', '"principal engineer"', '"tech lead"', '"head of engineering"'],
  hot: ['"developer advocate"', "devrel", '"developer relations"', '"community manager"', "evangelist", '"solutions engineer"'],
};
(async () => {
  const seen = new Map();
  for (const [label, kws] of Object.entries(buckets))
    for (const kw of kws) {
      const r = await search("users", { q: kw + " in:bio type:user followers:20..3000 repos:>4", per_page: "12", sort: "joined", order: "desc" });
      for (const u of r.items || []) {
        const e = seen.get(u.login) || { login: u.login, labels: new Set(), kws: [] };
        e.labels.add(label); e.kws.push(kw); seen.set(u.login, e);
      }
      console.error(label, kw, r.total_count, (r.items || []).length);
    }
  const out = [...seen.values()].filter((e) => e.labels.size === 1).map((e) => ({ login: e.login, label: [...e.labels][0], kw: e.kws[0] }));
  fs.writeFileSync("data/candidates.json", JSON.stringify(out, null, 1));
  const c = {}; out.forEach((o) => (c[o.label] = (c[o.label] || 0) + 1));
  console.log(out.length, c);
})();
