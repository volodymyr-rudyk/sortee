import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Sortee — Tab Manager',
    description: "Search, sort and group all your open tabs in a side panel. Spot duplicates and tabs you haven't used in weeks.",
    permissions: ['tabs', 'tabGroups', 'storage', 'sidePanel'],
    action: { default_title: 'Open Sortee' },
    commands: {
      _execute_action: {
        suggested_key: { default: 'Alt+Shift+S', mac: 'Alt+Shift+S' },
        description: 'Open Sortee side panel',
      },
    },
  },
});
