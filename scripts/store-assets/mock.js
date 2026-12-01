// Fake chrome.* API with realistic sample data, injected before the side panel loads.
(() => {
  const NOW = Date.now(), H = 3600e3, D = 24 * H;
  const fav = (c, l) => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="${c}"/><text x="8" y="12" font-size="10" font-family="Arial" font-weight="700" fill="#fff" text-anchor="middle">${l}</text></svg>`);
  const sites = {
    code: ['code.acme.dev', '#24292f', 'C'], track: ['tracker.acme.dev', '#2563eb', 'T'],
    wiki: ['wiki.acme.dev', '#0f766e', 'W'], dash: ['metrics.acme.dev', '#ea580c', 'M'],
    mail: ['mail.example.com', '#dc2626', 'E'], news: ['news.example.org', '#7c3aed', 'N'],
    video: ['video.example.net', '#be123c', 'V'], docs: ['developer.example.com', '#1d4ed8', 'D'],
    shop: ['shop.example.com', '#16a34a', 'S'], forum: ['forum.example.dev', '#f59e0b', 'F'],
    cal: ['calendar.example.com', '#0891b2', '31'], recipes: ['recipes.example.org', '#a16207', 'R'],
  };
  const groups = [
    { id: 11, title: 'Sprint 42', color: 'blue', windowId: 1, collapsed: false },
    { id: 12, title: 'Code review', color: 'purple', windowId: 1, collapsed: false },
    { id: 13, title: 'Monitoring', color: 'red', windowId: 1, collapsed: false },
    { id: 14, title: 'Reading list', color: 'green', windowId: 2, collapsed: false },
    { id: 15, title: 'Weekend', color: 'orange', windowId: 3, collapsed: false },
  ];
  // [site, title, path, groupId, window, lastUsed ago, opened ago]
  const base = [
    ['mail', 'Inbox (12) — Mail', '/inbox', -1, 1, 0, 30 * D],
    ['track', 'SPR-1287 · Card limits API returns 500 on retry', '/browse/SPR-1287', 11, 1, 2 * H, 3 * D],
    ['track', 'Sprint 42 board', '/board/42', 11, 1, 20 * 60e3, 9 * D],
    ['wiki', 'Runbook: settlement batch failures', '/runbooks/settlement', 11, 1, 5 * H, 6 * D],
    ['code', 'Pull request #418 · Add idempotency keys to transfers', '/acme/payments/pull/418', 12, 1, 40 * 60e3, 2 * D],
    ['code', 'Pull request #421 · Retry policy for webhooks', '/acme/payments/pull/421', 12, 1, 4 * D, 5 * D],
    ['code', 'Pull request #418 · Add idempotency keys to transfers', '/acme/payments/pull/418#files', 12, 1, 6 * D, 6 * D],
    ['dash', 'API latency — p95 by endpoint', '/d/api-latency', 13, 1, 3 * H, 12 * D],
    ['dash', 'Error budget overview', '/d/slo', 13, 1, 9 * D, 40 * D],
    ['docs', 'Tab groups API reference', '/docs/tab-groups', -1, 1, 1 * D, 2 * D],
    ['docs', 'Service worker lifecycle', '/docs/service-workers', -1, 1, 17 * D, 21 * D],
    ['news', 'The quiet return of the side panel', '/2026/side-panels', 14, 2, 22 * D, 25 * D],
    ['news', 'Designing for people with 200 open tabs', '/2026/tab-hoarders', 14, 2, 35 * D, 48 * D],
    ['forum', 'How do you manage hundreds of tabs?', '/t/how-many-tabs', 14, 2, 19 * D, 19 * D],
    ['video', 'Conference talk: Building fast UIs', '/watch?v=42', 14, 2, 5 * D, 5 * D],
    ['recipes', 'Weeknight ramen in 20 minutes', '/ramen', 15, 3, 12 * D, 30 * D],
    ['shop', 'Mechanical keyboard — cart', '/cart', 15, 3, 26 * D, 26 * D],
    ['cal', 'Calendar — Week 49', '/week', -1, 1, 6 * H, 60 * D],
    ['forum', 'How do you manage hundreds of tabs?', '/t/how-many-tabs?utm_source=newsletter', -1, 2, 29 * D, 31 * D],
    ['docs', 'Storage API reference', '/docs/storage', -1, 1, 2 * D, 3 * D],
  ];
  let t0 = 1;
  const kinds = ['Notes', 'Design doc', 'Guide', 'Discussion', 'Changelog', 'Benchmark', 'Proposal', 'Tutorial', 'Checklist', 'Retro'];
  const topics = ['payment retries', 'card tokenization', 'rate limiting', 'onboarding flow', 'dark mode', 'caching strategy',
    'quarterly planning', 'incident review', 'API versioning', 'mobile release', 'search ranking', 'data retention',
    'feature flags', 'load testing', 'hiring plan', 'accessibility audit'];
  const extraTitles = topics.flatMap(t => kinds.map(k => `${k}: ${t}`)).sort(() => 0.5 - Math.sin(t0++));
  const keys = Object.keys(sites);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 123; i++) {
    const k = keys[Math.floor(rnd() * keys.length)];
    const idle = rnd() < 0.15 ? (15 + rnd() * 60) * D : rnd() * 13 * D;
    base.push([k, extraTitles[i], `/p/${i}`, -1, 1 + Math.floor(rnd() * 3), idle, idle + rnd() * 20 * D]);
  }
  const idx = {};
  const tabs = base.map(([k, title, path, groupId, windowId, used, opened], i) => {
    idx[windowId] = (idx[windowId] ?? -1) + 1;
    const [host, c, l] = sites[k];
    return { id: 100 + i, windowId, index: idx[windowId], groupId, title, url: `https://${host}${path}`,
      favIconUrl: fav(c, l), pinned: i === 0, active: i === 2, audible: k === 'video', discarded: used > 20 * D,
      lastAccessed: NOW - used, _opened: NOW - opened };
  });
  const meta = Object.fromEntries(tabs.map(t => [t.id, { openedAt: t._opened, url: t.url }]));
  const ev = () => ({ addListener() {}, removeListener() {} });
  const store = { tabMeta: meta, uiPrefs: window.__UI || { sort: 'recent', groupBy: 'none' } };
  window.chrome = {
    tabs: new Proxy({ query: async () => tabs, update: async () => {}, remove: async () => {} }, { get: (o, p) => o[p] ?? ev() }),
    tabGroups: new Proxy({ query: async () => groups }, { get: (o, p) => o[p] ?? ev() }),
    windows: { getAll: async () => [{ id: 1 }, { id: 2 }, { id: 3 }], update: async () => {} },
    storage: { local: { get: async (k) => ({ [k]: store[k] }), set: async () => {} }, onChanged: ev() },
  };
})();
