# Sortee

A Chrome extension (Manifest V3) for people with too many tabs: search, sort, group, count and clean up every open tab from a side panel.

## Develop

```bash
npm install
npm run dev        # starts Chrome with the extension loaded and hot reload
```

Or load it into your everyday Chrome:

```bash
npm run build      # outputs .output/chrome-mv3
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `.output/chrome-mv3`.
After a rebuild, press the reload icon on the Sortee card.

Open the panel with the toolbar icon or **Alt+Shift+S** (change it at `chrome://extensions/shortcuts`).

Other scripts: `npm test` (unit tests), `npm run compile` (type check), `npm run zip` (Web Store package).

## Releasing

Releases are built and uploaded to the Chrome Web Store by GitHub Actions. See [RELEASING.md](RELEASING.md).

## Search syntax

Free text matches title, URL and group name. Filters can be combined; prefix with `-` to exclude.

| Filter | Meaning |
|---|---|
| `domain:github` | site contains "github" |
| `group:work` / `group:none` | tab group name / ungrouped tabs |
| `window:2` | tabs in window 2 |
| `is:dup` `is:stale` `is:aging` `is:fresh` `is:pinned` `is:audible` `is:discarded` `is:grouped` | tab state |
| `idle:>7d` / `idle:<1h` | time since last used (`m`, `h`, `d`, `w`, `mo`, `y`) |
| `age:>30d` | time since opened (only tabs opened after install) |

Keyboard: ↑/↓ select, Enter jump to tab, Shift+Backspace close tab, Esc clear search.

## Layout

```
entrypoints/
  background.ts        service worker: badge count, tab opening times, opens side panel
  sidepanel/           React UI (App.tsx)
lib/
  model.ts             Chrome tabs → TabItem (freshness, duplicates)
  query.ts             search syntax parser + matcher
  view.ts              sorting and sectioning
  meta.ts              stored per-tab data; re-matches tabs after a browser restart
  url.ts, time.ts      helpers
  chrome.ts            Chrome API calls used by the UI
  lib.test.ts          unit tests (pure logic)
CHROMEWEBSTORE.md      store listing, permission justifications, version history
```

## Roadmap

- **v0.1 (now):** side panel list, search, sort, grouped views, counts, badge, duplicate finder, tab age
- **v0.2:** tab group management, live counters in group titles, bulk select and actions
- **v0.3:** "To close" group with timed auto-close, archive and restore
- **v0.4:** auto-group rules, snooze, memory saver, workspaces
- **v1.0:** onboarding, settings, Web Store release
