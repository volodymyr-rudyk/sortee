import { domainOf, normalizeUrl } from './url';
import { DAY } from './time';
import type { MetaMap } from './meta';

export type GroupColor = chrome.tabGroups.TabGroup['color'];

export type Freshness = 'fresh' | 'aging' | 'stale';

export interface Settings {
  /** Idle time after which a tab is marked "aging". */
  agingAfterMs: number;
  /** Idle time after which a tab is marked "stale". */
  staleAfterMs: number;
}

export const DEFAULT_SETTINGS: Settings = {
  agingAfterMs: 3 * DAY,
  staleAfterMs: 14 * DAY,
};

export interface TabItem {
  id: number;
  windowId: number;
  /** 1-based window number in the order Chrome returns windows. */
  windowNumber: number;
  index: number;
  title: string;
  url: string;
  domain: string;
  favIconUrl?: string;
  groupId: number;
  groupTitle?: string;
  groupColor?: GroupColor;
  pinned: boolean;
  audible: boolean;
  discarded: boolean;
  active: boolean;
  lastAccessed?: number;
  /** When Sortee first saw the tab open. Undefined = opened before Sortee was installed. */
  openedAt?: number;
  idleMs: number;
  ageMs?: number;
  freshness: Freshness;
  dupKey: string;
  /** True if another open tab has the same normalized URL. */
  isDup: boolean;
}

export interface Snapshot {
  items: TabItem[];
  windowCount: number;
  groups: chrome.tabGroups.TabGroup[];
}

export function freshnessOf(idleMs: number, s: Settings): Freshness {
  if (idleMs >= s.staleAfterMs) return 'stale';
  if (idleMs >= s.agingAfterMs) return 'aging';
  return 'fresh';
}

/** Pure: turns raw Chrome data into enriched TabItems. */
export function buildItems(
  tabs: chrome.tabs.Tab[],
  groups: chrome.tabGroups.TabGroup[],
  meta: MetaMap,
  settings: Settings,
  now: number,
): TabItem[] {
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const windowNumbers = new Map<number, number>();
  for (const t of tabs) {
    if (!windowNumbers.has(t.windowId)) windowNumbers.set(t.windowId, windowNumbers.size + 1);
  }

  const items: TabItem[] = tabs
    .filter((t) => t.id !== undefined)
    .map((t) => {
      const url = t.url || t.pendingUrl || '';
      const g = t.groupId !== -1 ? groupById.get(t.groupId) : undefined;
      const openedAt = meta[String(t.id)]?.openedAt;
      // Active tabs count as "in use right now".
      const lastAccessed = t.active ? now : t.lastAccessed;
      const idleMs = lastAccessed ? Math.max(0, now - lastAccessed) : 0;
      return {
        id: t.id!,
        windowId: t.windowId,
        windowNumber: windowNumbers.get(t.windowId) ?? 0,
        index: t.index,
        title: t.title || url || 'Untitled',
        url,
        domain: domainOf(url),
        favIconUrl: t.favIconUrl,
        groupId: t.groupId,
        groupTitle: g ? g.title || 'Untitled group' : undefined,
        groupColor: g?.color,
        pinned: t.pinned,
        audible: !!t.audible,
        discarded: t.discarded,
        active: t.active,
        lastAccessed,
        openedAt,
        idleMs,
        ageMs: openedAt ? Math.max(0, now - openedAt) : undefined,
        freshness: freshnessOf(idleMs, settings),
        dupKey: normalizeUrl(url),
        isDup: false,
      };
    });

  const counts = new Map<string, number>();
  for (const it of items) counts.set(it.dupKey, (counts.get(it.dupKey) ?? 0) + 1);
  for (const it of items) it.isDup = !!it.dupKey && (counts.get(it.dupKey) ?? 0) > 1;
  return items;
}

/**
 * For every set of duplicates, keeps the most recently used tab (pinned/active win)
 * and returns the ids of the others.
 */
export function duplicatesToClose(items: TabItem[]): number[] {
  const sets = new Map<string, TabItem[]>();
  for (const it of items) {
    if (!it.isDup) continue;
    const list = sets.get(it.dupKey) ?? [];
    list.push(it);
    sets.set(it.dupKey, list);
  }
  const rank = (t: TabItem) =>
    (t.pinned ? 4e15 : 0) + (t.active ? 2e15 : 0) + (t.lastAccessed ?? 0);
  const out: number[] = [];
  for (const list of sets.values()) {
    const [, ...rest] = [...list].sort((a, b) => rank(b) - rank(a));
    out.push(...rest.map((t) => t.id));
  }
  return out;
}
