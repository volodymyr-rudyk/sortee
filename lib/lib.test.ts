import { describe, expect, it } from 'vitest';
import { normalizeUrl, domainOf } from './url';
import { parseDuration, formatDuration, DAY } from './time';
import { parseQuery, matches } from './query';
import { buildItems, duplicatesToClose, DEFAULT_SETTINGS } from './model';
import { rekeyMeta } from './meta';
import { groupItems, sortItems } from './view';

const NOW = 1_800_000_000_000;

function tab(p: Partial<chrome.tabs.Tab>): chrome.tabs.Tab {
  return {
    id: 1, index: 0, windowId: 1, groupId: -1, pinned: false, active: false, highlighted: false,
    incognito: false, discarded: false, autoDiscardable: true, selected: false, frozen: false,
    title: 'T', url: 'https://example.com/', lastAccessed: NOW,
    ...p,
  } as chrome.tabs.Tab;
}

describe('url', () => {
  it('normalizes for duplicate detection', () => {
    expect(normalizeUrl('https://www.github.com/a/b/?utm_source=x&b=2&a=1#readme')).toBe(
      normalizeUrl('https://github.com/a/b?a=1&b=2'),
    );
    expect(normalizeUrl('https://example.com/')).toBe(normalizeUrl('https://example.com'));
    expect(normalizeUrl('https://a.com/x?id=1')).not.toBe(normalizeUrl('https://a.com/x?id=2'));
  });
  it('extracts domains', () => {
    expect(domainOf('https://www.nymcard.com/x')).toBe('nymcard.com');
    expect(domainOf('chrome://settings')).toBe('chrome');
    expect(domainOf('not a url')).toBe('');
  });
});

describe('time', () => {
  it('parses and formats durations', () => {
    expect(parseDuration('7d')).toBe(7 * DAY);
    expect(parseDuration('2w')).toBe(14 * DAY);
    expect(parseDuration('x')).toBeNull();
    expect(formatDuration(3 * DAY)).toBe('3d');
    expect(formatDuration(90 * DAY)).toBe('3mo');
  });
});

describe('model + query', () => {
  const groups = [{ id: 7, title: 'Work', color: 'blue', collapsed: false, windowId: 1 } as chrome.tabGroups.TabGroup];
  const items = buildItems(
    [
      tab({ id: 1, title: 'Jira board', url: 'https://nymcard.atlassian.net/jira', groupId: 7, lastAccessed: NOW - 20 * DAY }),
      tab({ id: 2, title: 'Repo', url: 'https://github.com/org/repo', lastAccessed: NOW - DAY }),
      tab({ id: 3, title: 'Repo', url: 'https://github.com/org/repo#readme', lastAccessed: NOW - 5 * DAY }),
      tab({ id: 4, title: 'Docs', url: 'https://developer.chrome.com', windowId: 2, pinned: true, lastAccessed: NOW - 4 * DAY }),
    ],
    groups,
    { '2': { openedAt: NOW - 40 * DAY } },
    DEFAULT_SETTINGS,
    NOW,
  );
  const q = (s: string) => items.filter((t) => matches(t, parseQuery(s))).map((t) => t.id);

  it('enriches items', () => {
    expect(items[0]!).toMatchObject({ groupTitle: 'Work', freshness: 'stale', domain: 'nymcard.atlassian.net' });
    expect(items[3]!).toMatchObject({ windowNumber: 2, freshness: 'aging' });
    expect(items.filter((t) => t.isDup).map((t) => t.id)).toEqual([2, 3]);
  });
  it('filters', () => {
    expect(q('repo')).toEqual([2, 3]);
    expect(q('domain:github')).toEqual([2, 3]);
    expect(q('group:work')).toEqual([1]);
    expect(q('group:none -is:pinned')).toEqual([2, 3]);
    expect(q('is:stale')).toEqual([1]);
    expect(q('idle:>3d')).toEqual([1, 3, 4]);
    expect(q('age:>30d')).toEqual([2]);
    expect(q('window:2')).toEqual([4]);
    expect(q('is:dup -domain:github')).toEqual([]);
  });
  it('closes all but the most recently used duplicate', () => {
    expect(duplicatesToClose(items)).toEqual([3]);
  });
  it('sorts and groups', () => {
    expect(sortItems(items, 'idle').map((t) => t.id)).toEqual([1, 3, 4, 2]);
    const byDomain = groupItems(sortItems(items, 'title'), 'domain');
    expect(byDomain[0]).toMatchObject({ label: 'github.com' });
    expect(byDomain[0]!.items).toHaveLength(2);
    expect(groupItems(items, 'group').at(-1)?.key).toBe('ungrouped');
  });
});

describe('rekeyMeta', () => {
  it('re-matches by URL after restart (new ids) keeping the earliest openedAt', () => {
    const old = {
      '10': { openedAt: NOW - 9 * DAY, url: 'https://a.com/' },
      '11': { url: 'https://b.com/' }, // opened before install
      '1': { openedAt: NOW, url: 'https://a.com' }, // created by onCreated during restore
    };
    const next = rekeyMeta(
      old,
      [tab({ id: 1, url: 'https://a.com' }), tab({ id: 2, url: 'https://b.com' }), tab({ id: 3, url: 'https://c.com' })],
      NOW,
      true,
    );
    expect(next['1']!.openedAt).toBe(NOW - 9 * DAY);
    expect(next['2']!.openedAt).toBeUndefined();
    expect(next['3']!.openedAt).toBe(NOW);
    expect(Object.keys(next)).toEqual(['1', '2', '3']);
  });
  it('marks tabs found on first install as "opened before install"', () => {
    const next = rekeyMeta({}, [tab({ id: 5 })], NOW, false);
    expect(next['5']!.openedAt).toBeUndefined();
  });
});
