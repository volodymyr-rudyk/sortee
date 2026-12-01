import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { closeTabs, focusTab, loadSnapshot, onTabsChanged } from '@/lib/chrome';
import { duplicatesToClose, type Snapshot, type TabItem } from '@/lib/model';
import { matches, parseQuery } from '@/lib/query';
import { formatDuration } from '@/lib/time';
import { GROUP_LABELS, groupItems, SORT_LABELS, sortItems, type GroupKey, type SortKey } from '@/lib/view';

const UI_KEY = 'uiPrefs';
interface UiPrefs {
  sort: SortKey;
  groupBy: GroupKey;
}
const DEFAULT_UI: UiPrefs = { sort: 'recent', groupBy: 'none' };

export function App() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [prefs, setPrefs] = useState<UiPrefs>(DEFAULT_UI);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      setSnap(await loadSnapshot());
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const off = onTabsChanged(() => void refresh());
    const tick = setInterval(() => void refresh(), 60_000); // keep "idle" times current
    return () => {
      off();
      clearInterval(tick);
    };
  }, [refresh]);

  useEffect(() => {
    void (async () => {
      const res = await chrome.storage.local.get(UI_KEY);
      setPrefs({ ...DEFAULT_UI, ...(res[UI_KEY] as Partial<UiPrefs> | undefined) });
    })();
  }, []);

  const updatePrefs = (p: Partial<UiPrefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    void chrome.storage.local.set({ [UI_KEY]: next });
  };

  const clauses = useMemo(() => parseQuery(query), [query]);
  const filtered = useMemo(
    () => (snap ? sortItems(snap.items.filter((t) => matches(t, clauses)), prefs.sort) : []),
    [snap, clauses, prefs.sort],
  );
  const sections = useMemo(() => groupItems(filtered, prefs.groupBy), [filtered, prefs.groupBy]);
  const visible = useMemo(
    () => sections.flatMap((s) => (collapsed.has(s.key) ? [] : s.items)),
    [sections, collapsed],
  );
  const dupIds = useMemo(() => (snap ? duplicatesToClose(snap.items) : []), [snap]);
  const staleCount = snap?.items.filter((t) => t.freshness === 'stale').length ?? 0;

  useEffect(() => setSelected(0), [query, prefs.sort, prefs.groupBy]);
  useEffect(() => {
    listRef.current?.querySelector('.row.selected')?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const open = (t: TabItem) => void focusTab(t.id, t.windowId);
  const close = (ids: number[]) => void closeTabs(ids).then(refresh);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((i) => Math.min(i + 1, visible.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && visible[selected]) {
      e.preventDefault();
      open(visible[selected]);
    } else if (e.shiftKey && (e.key === 'Backspace' || e.key === 'Delete')) {
      // Shift+Backspace closes the selected tab. Plain Backspace/Delete keep editing the search text.
      if (visible[selected]) {
        e.preventDefault();
        close([visible[selected].id]);
      }
    } else if (e.key === 'Escape') {
      setQuery('');
    }
  };

  const toggleSection = (key: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  if (error) return <div className="empty">Couldn't read tabs: {error}</div>;
  if (!snap) return <div className="empty">Loading…</div>;

  const setFilter = (q: string) => {
    setQuery((cur) => (cur.trim() === q ? '' : q));
    searchRef.current?.focus();
  };

  return (
    <div className="app" onKeyDown={onKeyDown}>
      <header>
        <div className="stats">
          <Stat n={snap.items.length} label="tabs" onClick={() => setFilter('')} />
          <Stat n={snap.windowCount} label="windows" onClick={() => updatePrefs({ groupBy: 'window' })} />
          <Stat n={snap.groups.length} label="groups" onClick={() => updatePrefs({ groupBy: 'group' })} />
          <Stat n={dupIds.length} label="dupes" tone={dupIds.length ? 'warn' : undefined} onClick={() => setFilter('is:dup')} />
          <Stat n={staleCount} label="stale" tone={staleCount ? 'bad' : undefined} onClick={() => setFilter('is:stale')} />
        </div>

        <div className="search">
          <input
            ref={searchRef}
            autoFocus
            type="search"
            placeholder="Search tabs…  try domain:github or is:stale"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search tabs"
          />
          <button className="icon" title="Search syntax" onClick={() => setShowHelp((v) => !v)}>?</button>
        </div>
        {showHelp && <Help onPick={setFilter} />}

        <div className="controls">
          <label>
            Sort
            <select value={prefs.sort} onChange={(e) => updatePrefs({ sort: e.target.value as SortKey })}>
              {Object.entries(SORT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            Group
            <select value={prefs.groupBy} onChange={(e) => updatePrefs({ groupBy: e.target.value as GroupKey })}>
              {Object.entries(GROUP_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {dupIds.length > 0 && (
            <button className="danger" onClick={() => close(dupIds)} title="Keeps the most recently used copy of each page">
              Close {dupIds.length} duplicate{dupIds.length > 1 ? 's' : ''}
            </button>
          )}
        </div>
        {query && (
          <div className="resultline">
            {filtered.length} of {snap.items.length} tabs match
          </div>
        )}
      </header>

      <div className="list" ref={listRef}>
        {filtered.length === 0 && <div className="empty">No tabs match.</div>}
        {sections.map((s) => (
          <section key={s.key}>
            {prefs.groupBy !== 'none' && (
              <button className="section-head" onClick={() => toggleSection(s.key)} aria-expanded={!collapsed.has(s.key)}>
                <span className={`caret ${collapsed.has(s.key) ? 'closed' : ''}`}>▾</span>
                {s.color && <span className={`swatch g-${s.color}`} />}
                <span className="section-label">{s.label}</span>
                <span className="count">{s.items.length}</span>
              </button>
            )}
            {!collapsed.has(s.key) &&
              s.items.map((t) => (
                <Row
                  key={t.id}
                  tab={t}
                  selected={visible[selected]?.id === t.id}
                  showWindow={snap.windowCount > 1 && prefs.groupBy !== 'window'}
                  onOpen={() => open(t)}
                  onClose={() => close([t.id])}
                />
              ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function Stat(props: { n: number; label: string; tone?: 'warn' | 'bad'; onClick: () => void }) {
  return (
    <button className={`stat ${props.tone ?? ''}`} onClick={props.onClick}>
      <b>{props.n}</b>
      <span>{props.label}</span>
    </button>
  );
}

function Row(props: {
  tab: TabItem;
  selected: boolean;
  showWindow: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const t = props.tab;
  const opened = t.ageMs !== undefined ? `opened ${formatDuration(t.ageMs)} ago` : 'opened before Sortee was installed';
  const idle = t.active ? 'in use' : `idle ${formatDuration(t.idleMs)}`;
  return (
    <div
      className={`row ${props.selected ? 'selected' : ''} ${t.discarded ? 'discarded' : ''}`}
      onClick={props.onOpen}
      title={`${t.title}\n${t.url}\n${opened} · ${idle}`}
    >
      <Favicon src={t.favIconUrl} />
      <div className="main">
        <div className="title">
          {t.pinned && <span className="flag" title="Pinned">📌</span>}
          {t.audible && <span className="flag" title="Playing audio">🔊</span>}
          {t.title}
        </div>
        <div className="sub">
          <span className="domain">{t.domain}</span>
          {t.groupTitle && <span className={`pill g-${t.groupColor}`}>{t.groupTitle}</span>}
          {props.showWindow && <span className="muted">W{t.windowNumber}</span>}
          {t.isDup && <span className="pill dup">dup</span>}
        </div>
      </div>
      <span className={`age ${t.freshness}`} title={`${opened} · ${idle}`}>
        <i className="dot" />
        {t.active ? 'now' : formatDuration(t.idleMs)}
      </span>
      <button
        className="close"
        title="Close tab"
        onClick={(e) => {
          e.stopPropagation();
          props.onClose();
        }}
      >
        ×
      </button>
    </div>
  );
}

function Favicon({ src }: { src?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken || src.startsWith('chrome://')) return <span className="favicon placeholder" />;
  return <img className="favicon" src={src} alt="" onError={() => setBroken(true)} />;
}

const EXAMPLES: [string, string][] = [
  ['is:dup', 'duplicate pages'],
  ['is:stale', `not used for 14+ days`],
  ['idle:>7d', 'unused for over a week'],
  ['age:>30d', 'opened over a month ago'],
  ['domain:github', 'by site'],
  ['group:none', 'not in a tab group'],
  ['-is:pinned', 'prefix "-" to exclude'],
];

function Help({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="help">
      {EXAMPLES.map(([q, d]) => (
        <button key={q} onClick={() => onPick(q)}>
          <code>{q}</code> <span>{d}</span>
        </button>
      ))}
      <p className="muted">
        ↑ ↓ to move · Enter to open · Shift+⌫ to close · Esc to clear. Combine filters: <code>domain:jira is:stale</code>
      </p>
    </div>
  );
}
