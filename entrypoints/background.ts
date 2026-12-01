import { loadMeta, rekeyMeta, saveMeta, type MetaMap } from '@/lib/meta';

/**
 * Service worker. Holds no state in memory (it is shut down when idle):
 * everything is persisted in chrome.storage.local.
 * Responsibilities in v0.1:
 *  - open the side panel when the toolbar icon (or Alt+Shift+S) is pressed
 *  - keep the toolbar badge equal to the number of open tabs
 *  - remember when each tab was opened (Chrome doesn't expose this)
 */
export default defineBackground(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

  chrome.runtime.onInstalled.addListener(() => {
    void syncMeta(false);
    void updateBadge();
  });

  chrome.runtime.onStartup.addListener(() => {
    // Tab ids change after a restart: re-match stored data to tabs by URL.
    void syncMeta(true);
    void updateBadge();
  });

  chrome.tabs.onCreated.addListener((tab) => {
    if (tab.id === undefined) return;
    void mutateMeta((m) => {
      m[tab.id!] = { openedAt: Date.now(), url: tab.pendingUrl || tab.url };
    });
    void updateBadge();
  });

  chrome.tabs.onRemoved.addListener((tabId, info) => {
    // When a window closes (incl. quitting Chrome) keep the data: the tabs may come back
    // with session restore, and leftovers are pruned by the next syncMeta().
    if (!info.isWindowClosing) {
      void mutateMeta((m) => {
        delete m[tabId];
      });
    }
    void updateBadge();
  });

  chrome.tabs.onUpdated.addListener((tabId, change) => {
    if (!change.url) return;
    void mutateMeta((m) => {
      m[tabId] = { ...m[tabId], url: change.url };
    });
  });

  // Prerendered / instant pages swap the tab id.
  chrome.tabs.onReplaced.addListener((added, removed) => {
    void mutateMeta((m) => {
      if (m[removed]) m[added] = m[removed];
      delete m[removed];
    });
  });
});

// Serializes read-modify-write cycles on storage so concurrent tab events don't
// overwrite each other. (The queue itself is not state: losing it is harmless.)
let queue: Promise<unknown> = Promise.resolve();
function mutateMeta(fn: (m: MetaMap) => void): Promise<unknown> {
  queue = queue
    .then(async () => {
      const m = await loadMeta();
      fn(m);
      await saveMeta(m);
    })
    .catch(console.error);
  return queue;
}

function syncMeta(isStartup: boolean): Promise<unknown> {
  queue = queue
    .then(async () => {
      const [old, tabs] = await Promise.all([loadMeta(), chrome.tabs.query({})]);
      await saveMeta(rekeyMeta(old, tabs, Date.now(), isStartup));
    })
    .catch(console.error);
  return queue;
}

async function updateBadge(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({});
    const n = tabs.length;
    await chrome.action.setBadgeText({ text: n > 999 ? '999+' : String(n) });
    await chrome.action.setBadgeBackgroundColor({ color: '#4b5563' });
    await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  } catch (e) {
    console.error(e);
  }
}
