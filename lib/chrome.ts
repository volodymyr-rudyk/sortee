import { buildItems, DEFAULT_SETTINGS, type Snapshot } from './model';
import { loadMeta } from './meta';

export async function loadSnapshot(now = Date.now()): Promise<Snapshot> {
  const [tabs, groups, meta, windows] = await Promise.all([
    chrome.tabs.query({}),
    chrome.tabGroups.query({}),
    loadMeta(),
    chrome.windows.getAll({ windowTypes: ['normal'] }),
  ]);
  return {
    items: buildItems(tabs, groups, meta, DEFAULT_SETTINGS, now),
    windowCount: windows.length,
    groups,
  };
}

export async function focusTab(tabId: number, windowId: number): Promise<void> {
  await chrome.tabs.update(tabId, { active: true });
  await chrome.windows.update(windowId, { focused: true });
}

export async function closeTabs(tabIds: number[]): Promise<void> {
  if (tabIds.length) await chrome.tabs.remove(tabIds);
}

/** Calls `fn` (debounced) whenever tabs, tab groups or Sortee's stored data change. */
export function onTabsChanged(fn: () => void, delayMs = 150): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fire = () => {
    clearTimeout(timer);
    timer = setTimeout(fn, delayMs);
  };
  const onUpdated = (_id: number, change: chrome.tabs.OnUpdatedInfo) => {
    if (
      'title' in change || 'url' in change || 'favIconUrl' in change || 'pinned' in change ||
      'audible' in change || 'discarded' in change || 'groupId' in change
    ) fire();
  };
  const tabEvents = [
    chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onMoved, chrome.tabs.onActivated,
    chrome.tabs.onAttached, chrome.tabs.onDetached, chrome.tabs.onReplaced,
    chrome.tabGroups.onCreated, chrome.tabGroups.onRemoved, chrome.tabGroups.onUpdated, chrome.tabGroups.onMoved,
    chrome.storage.onChanged,
  ] as chrome.events.Event<(...args: unknown[]) => void>[];

  tabEvents.forEach((e) => e.addListener(fire));
  chrome.tabs.onUpdated.addListener(onUpdated);
  return () => {
    clearTimeout(timer);
    tabEvents.forEach((e) => e.removeListener(fire));
    chrome.tabs.onUpdated.removeListener(onUpdated);
  };
}
