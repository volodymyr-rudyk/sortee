# Chrome Web Store Listing — Sortee

Last updated: 2026-12-01 · Status: not submitted (v0.1 in development)

## Store Listing

- **Name:** Sortee — Tab Manager
- **Category:** Productivity → Tools
- **Short description (≤132 chars):** Search, sort and group all your open tabs in a side panel. Spot duplicates and tabs you haven't used in weeks.
- **Detailed description:**

  Sortee is a side panel for people who keep dozens or hundreds of tabs open.

  - Search every open tab across all windows by title, address or tab group name
  - Filter with shortcuts like `domain:github`, `is:dup`, `is:stale` or `idle:>7d`
  - Sort by last used, opening time, site or title
  - View tabs by window, tab group, site, or how recently you used them
  - See counts of tabs, windows, groups, duplicates and stale tabs at a glance
  - Close duplicate pages in one click (the copy you used most recently is kept)
  - Colored markers show tabs you haven't touched in days or weeks
  - Toolbar badge shows how many tabs you have open
  - Keyboard friendly: Alt+Shift+S to open, arrow keys + Enter to jump to a tab

  Everything stays on your computer. Sortee has no account, no servers and no analytics.

## Graphics & Assets

- Icon 128×128: `public/icon/128.png` (placeholder design — replace before submission)
- Screenshots (1280×800 or 640×400, at least 1): TODO
- Small promo tile 440×280: TODO

### Screenshot Notes

Show: list view with stats row; grouped by tab group; `is:stale` search; duplicate close button.

## Permissions Justification

| Permission | Justification |
|---|---|
| `tabs` | Reads the title and address of open tabs so they can be listed, searched and sorted in the side panel, and lets the user switch to or close a tab from the list. |
| `tabGroups` | Reads tab group names and colors so tabs can be shown and filtered by their group. |
| `storage` | Saves on the user's device when each tab was opened (Chrome doesn't provide this) and the user's sort/view choices. |
| `sidePanel` | The tab list is shown in Chrome's side panel. |

No host permissions. No content scripts. No remote code.

## Privacy & Data Use

### Data Collection

Sortee reads tab titles and addresses ("Web history" category in the dashboard form) only to display them to the user. Opening times and addresses are stored locally in `chrome.storage.local`. Nothing is sent off the device.

### Data Use Certification

- Not sold to third parties
- Not used or transferred for purposes unrelated to the item's single purpose
- Not used or transferred to determine creditworthiness or for lending purposes

## Privacy Policy

TODO: publish a short policy page (e.g. GitHub Pages) stating: no data leaves the device; tab titles/addresses and opening times are stored locally and deleted when the extension is removed.

## Distribution

- Visibility: Public (start as Unlisted for beta)
- Regions: All
- Pricing: Free

## Developer Info

- Publisher: Volodymyr Rudyk
- Support/contact: TODO

## Version History

| Version | Date | Notes |
|---|---|---|
| 0.1.0 | 2026-12-01 | Initial scaffold: side panel list, search filters, sort, grouped views, counts, badge, duplicate closing, tab age tracking. |

## Review Notes

Single purpose: organize, find and clean up the user's open tabs.

### Known Issues / Limitations

- Tabs that were already open when Sortee was installed show "opened before install" (Chrome doesn't expose tab creation time).

### Rejection History

None.
