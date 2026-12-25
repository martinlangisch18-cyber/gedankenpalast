// Nachbau der wenigen GitHub-Aufrufe, nur für Tests.
export function falschesGithub(alt) {
  const g = alt || { privat: true, blobs: {}, trees: {}, commits: {}, ref: null, n: 0 }; g.rufe = [];
  const sha = () => (++g.n).toString(16).padStart(40, '0'), eintraege = t => Object.entries(g.trees[t]).map(([path, s]) => ({ path, sha: s, type: 'blob' }));
  const fetch = async (url, o = {}) => {
    const m = o.method || 'GET', p = decodeURIComponent(new URL(url).pathname).replace(/^\/repos\/[^/]+\/[^/]+/, ''), d = o.body && JSON.parse(o.body), a = (s, b) => new Response(typeof b === 'string' ? b : JSON.stringify(b ?? {}), { status: s });
    g.rufe.push(m + ' ' + p); if (g.aus) throw new TypeError('offline'); if (o.headers.Authorization !== 'Bearer github_pat_' + 'x'.repeat(30)) return a(401);
    if (p === '') return a(200, { private: g.privat, default_branch: 'main' });
    if (p === '/contents/kopf.json' && m === 'GET') { const s = g.ref && g.trees[g.commits[g.ref].tree]['kopf.json']; return s ? a(200, g.blobs[s]) : a(404); }
    if (p === '/contents/kopf.json') { const b = sha(), t = sha(), c = sha(); g.blobs[b] = atob(d.content); g.trees[t] = { 'kopf.json': b }; g.commits[c] = { tree: t, parents: [] }; g.ref = c; return a(201); }
    if (!g.ref) return a(409);
    if (p === '/git/ref/heads/main') return a(200, { object: { sha: g.ref } });
    if (p.startsWith('/git/commits/')) return a(200, { tree: { sha: g.commits[p.slice(13)].tree } });
    if (p.startsWith('/git/trees/')) return a(200, { sha: p.slice(11), tree: eintraege(p.slice(11)) });
    if (p.startsWith('/git/blobs/')) return a(200, g.blobs[p.slice(11)]);
    if (p === '/git/trees') { const t = sha(); g.trees[t] = { ...g.trees[d.base_tree] }; for (const e of d.tree) { const b = sha(); g.blobs[b] = e.content; g.trees[t][e.path] = b; } return a(201, { sha: t, tree: eintraege(t) }); }
    if (p === '/git/commits') { const c = sha(); g.commits[c] = { tree: d.tree, parents: d.parents }; if (g.dazwischen) { const f = g.dazwischen; g.dazwischen = null; await f(); } return a(201, { sha: c }); }
    if (p === '/git/refs/heads/main') { if (g.commits[d.sha].parents[0] !== g.ref) return a(422); g.ref = d.sha; return a(200, {}); }
    return a(500);
  };
  return { g, fetch };
}
