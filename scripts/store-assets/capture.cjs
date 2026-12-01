// Regenerates store-assets/*.png. Usage: npm run build; npx http-server .output/chrome-mv3 -p 8765 -a 127.0.0.1 &
// then: cd scripts/store-assets && node capture.cjs && mv screenshot-*.png promo-*.png ../../store-assets/
// Requires Playwright (npx playwright install chromium).
const { chromium } = require('playwright');
const fs = require('fs');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const BASE = 'http://127.0.0.1:8765/sidepanel.html';
const mock = fs.readFileSync(__dirname + '/mock.js', 'utf8');

async function panelShot(browser, file, ui, act) {
  const page = await browser.newPage({ viewport: { width: 400, height: 720 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await page.addInitScript(`window.__UI = ${JSON.stringify(ui)};\n${mock}`);
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(BASE); await page.waitForSelector('.row'); await sleep(200);
  if (act) await act(page);
  await sleep(250);
  await page.screenshot({ path: file });
  if (errs.length) console.log('errors', errs);
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  await panelShot(browser, 'p1.png', { sort: 'recent', groupBy: 'none' });
  await panelShot(browser, 'p2.png', { sort: 'recent', groupBy: 'group' });
  await panelShot(browser, 'p3.png', { sort: 'idle', groupBy: 'none' }, async (p) => {
    await p.fill('input[type=search]', 'is:stale');
  });
  await panelShot(browser, 'p4.png', { sort: 'recent', groupBy: 'none' }, async (p) => {
    await p.click('button.icon');
  });

  const compose = (img, title, bullets) => `<!doctype html><html><head><style>
    body{margin:0;width:1280px;height:800px;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;
      background:linear-gradient(135deg,#eef3ff 0%,#f8fafc 60%,#e9f7f0 100%);display:flex;align-items:center;gap:72px;padding:0 90px;box-sizing:border-box}
    .txt{flex:1} h1{font-size:46px;line-height:1.1;margin:0 0 28px;color:#0f172a;letter-spacing:-.02em}
    ul{margin:0;padding:0;list-style:none} li{font-size:21px;color:#334155;margin:14px 0;padding-left:34px;position:relative}
    li:before{content:"";position:absolute;left:0;top:8px;width:14px;height:14px;border-radius:4px;background:#2563eb}
    .brand{display:flex;align-items:center;gap:12px;margin-bottom:26px;font-weight:700;font-size:22px;color:#1e3a8a}
    .brand img{width:40px;height:40px}
    .shot{width:400px;height:720px;border-radius:14px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(15,23,42,.35),0 0 0 1px rgba(15,23,42,.08);flex:none}
    .shot img{width:400px;height:720px;display:block}
  </style></head><body><div class="txt"><div class="brand"><img src="icon.png">Sortee</div><h1>${title}</h1><ul>${bullets.map(b => `<li>${b}</li>`).join('')}</ul></div>
  <div class="shot"><img src="${img}"></div></body></html>`;

  const slides = [
    ['p1.png', 'All your open tabs in one searchable list', ['Every tab from every window, side by side with your page', 'Counts of tabs, windows, groups, duplicates and stale tabs', 'Colored dots show how long since you last used each tab']],
    ['p2.png', 'See tabs by group, window, site or freshness', ['Group the list by tab group, window, site or age', 'Every section shows how many tabs it holds', 'Click a tab to jump straight to it']],
    ['p3.png', 'Find the tabs you forgot about', ['Filters like is:stale, is:dup, idle:>7d and domain:', 'Sort by longest unused or oldest opened', 'Close duplicates in one click; the copy you used last stays']],
    ['p4.png', 'Fast, keyboard-friendly, private', ['Open with Alt+Shift+S, arrow keys + Enter to jump', 'Combine filters, prefix - to exclude', 'Nothing leaves your computer: no account, no servers']],
  ];
  fs.copyFileSync(__dirname + '/../../public/icon/128.png', 'icon.png');
  for (const [i, [img, t, b]] of slides.entries()) {
    fs.writeFileSync(`s${i + 1}.html`, compose(img, t, b));
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await page.goto('file://' + __dirname + `/s${i + 1}.html`); await sleep(200);
    await page.screenshot({ path: `screenshot-${i + 1}.png` });
    await page.close();
  }
  // Small promo tile 440x280
  fs.writeFileSync('tile.html', `<!doctype html><html><body style="margin:0;width:440px;height:280px;display:flex;flex-direction:column;justify-content:center;align-items:center;
    background:linear-gradient(135deg,#1e40af,#2563eb 60%,#0ea5e9);font-family:Inter,system-ui,sans-serif;color:#fff">
    <img src="icon.png" style="width:84px;height:84px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.25))">
    <div style="font-size:40px;font-weight:800;margin-top:12px;letter-spacing:-.02em">Sortee</div>
    <div style="font-size:17px;opacity:.92;margin-top:4px">Tame hundreds of open tabs</div></body></html>`);
  const page = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
  await page.goto('file://' + __dirname + '/tile.html'); await sleep(200);
  await page.screenshot({ path: 'promo-small-440x280.png' });
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
