import type { Freshness, GroupColor, TabItem } from './model';

export type SortKey = 'recent' | 'idle' | 'oldest' | 'newest' | 'domain' | 'title' | 'window';
export type GroupKey = 'none' | 'window' | 'group' | 'domain' | 'freshness';

export const SORT_LABELS: Record<SortKey, string> = {
  recent: 'Recently used',
  idle: 'Longest unused',
  oldest: 'Opened: oldest',
  newest: 'Opened: newest',
  domain: 'Domain',
  title: 'Title',
  window: 'Tab order',
};

export const GROUP_LABELS: Record<GroupKey, string> = {
  none: 'No grouping',
  window: 'Window',
  group: 'Tab group',
  domain: 'Domain',
  freshness: 'Freshness',
};

export interface Section {
  key: string;
  label: string;
  color?: GroupColor;
  items: TabItem[];
}

const byText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });
const tabOrder = (a: TabItem, b: TabItem) => a.windowNumber - b.windowNumber || a.index - b.index;

export function sortItems(items: TabItem[], key: SortKey): TabItem[] {
  const out = [...items];
  const cmp: Record<SortKey, (a: TabItem, b: TabItem) => number> = {
    recent: (a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0),
    idle: (a, b) => b.idleMs - a.idleMs,
    // Unknown open time (before install) is treated as the oldest.
    oldest: (a, b) => (a.openedAt ?? 0) - (b.openedAt ?? 0),
    newest: (a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0),
    domain: (a, b) => byText(a.domain, b.domain) || byText(a.title, b.title),
    title: (a, b) => byText(a.title, b.title),
    window: tabOrder,
  };
  return out.sort((a, b) => cmp[key](a, b) || tabOrder(a, b));
}

const FRESHNESS_ORDER: Freshness[] = ['fresh', 'aging', 'stale'];
const FRESHNESS_LABEL: Record<Freshness, string> = {
  fresh: 'Fresh',
  aging: 'Aging',
  stale: 'Stale',
};

/** Splits already-sorted items into sections, preserving the item order inside each one. */
export function groupItems(items: TabItem[], key: GroupKey): Section[] {
  if (key === 'none') return [{ key: 'all', label: 'All tabs', items }];

  const map = new Map<string, Section>();
  for (const it of items) {
    let k: string;
    let label: string;
    let color: GroupColor | undefined;
    switch (key) {
      case 'window':
        k = `w${it.windowNumber}`;
        label = `Window ${it.windowNumber}`;
        break;
      case 'group':
        k = it.groupId === -1 ? 'ungrouped' : `g${it.groupId}`;
        label = it.groupTitle ?? 'Ungrouped';
        color = it.groupColor;
        break;
      case 'domain':
        k = it.domain || '(none)';
        label = k;
        break;
      case 'freshness':
        k = it.freshness;
        label = FRESHNESS_LABEL[it.freshness];
        break;
    }
    let s = map.get(k);
    if (!s) {
      s = { key: k, label, color, items: [] };
      map.set(k, s);
    }
    s.items.push(it);
  }

  const sections = [...map.values()];
  switch (key) {
    case 'window':
      return sections.sort((a, b) => a.items[0]!.windowNumber - b.items[0]!.windowNumber);
    case 'group': {
      // Chrome tab-strip order; ungrouped last.
      const first = (s: Section) => s.items.reduce((m, t) => Math.min(m, t.windowNumber * 1e5 + t.index), Infinity);
      return sections.sort((a, b) =>
        a.key === 'ungrouped' ? 1 : b.key === 'ungrouped' ? -1 : first(a) - first(b),
      );
    }
    case 'domain':
      return sections.sort((a, b) => b.items.length - a.items.length || byText(a.label, b.label));
    case 'freshness':
      return sections.sort(
        (a, b) => FRESHNESS_ORDER.indexOf(a.key as Freshness) - FRESHNESS_ORDER.indexOf(b.key as Freshness),
      );
  }
}
