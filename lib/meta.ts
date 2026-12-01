import { normalizeUrl } from './url';

/** What Sortee remembers about each open tab, keyed by tab id. */
export interface TabMeta {
  /** When the tab was opened. Missing = it was already open when Sortee was installed. */
  openedAt?: number;
  /** Last known URL, used to re-match tabs after a browser restart (tab ids change). */
  url?: string;
}
export type MetaMap = Record<string, TabMeta>;

export const META_KEY = 'tabMeta';

export async function loadMeta(): Promise<MetaMap> {
  const res = await chrome.storage.local.get(META_KEY);
  return (res[META_KEY] as MetaMap | undefined) ?? {};
}

export async function saveMeta(meta: MetaMap): Promise<void> {
  await chrome.storage.local.set({ [META_KEY]: meta });
}

/**
 * Pure: rebuilds the meta map for the currently open tabs.
 * Tab ids are not stable across browser restarts, so entries are matched by
 * normalized URL and the earliest known openedAt wins.
 */
export function rekeyMeta(old: MetaMap, tabs: chrome.tabs.Tab[], now: number, isStartup: boolean): MetaMap {
  const pool = new Map<string, TabMeta[]>();
  for (const m of Object.values(old)) {
    const key = normalizeUrl(m.url);
    if (!key) continue;
    const list = pool.get(key) ?? [];
    list.push(m);
    pool.set(key, list);
  }
  // Earliest first, unknown ("before install") counts as earliest.
  for (const list of pool.values()) {
    list.sort((a, b) => (a.openedAt ?? 0) - (b.openedAt ?? 0));
  }

  const next: MetaMap = {};
  for (const t of tabs) {
    if (t.id === undefined) continue;
    const url = t.url || t.pendingUrl || '';
    const existing = old[String(t.id)];
    const sameTab = existing && normalizeUrl(existing.url) === normalizeUrl(url);

    if (!isStartup && sameTab) {
      next[t.id] = { ...existing, url };
      continue;
    }
    const match = pool.get(normalizeUrl(url))?.shift();
    if (match) {
      next[t.id] = { openedAt: match.openedAt, url };
    } else if (sameTab) {
      next[t.id] = { ...existing, url };
    } else {
      // Never seen before: on first install we can't know when it was opened.
      next[t.id] = { openedAt: isStartup ? now : undefined, url };
    }
  }
  return next;
}
