import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const base = server.resolvedUrls.local[0];
let browser;
try {
  browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => { window.copied = value; } } });
  });
  const view = selector => page.waitForSelector(selector, { visible: true });
  const go = async (search, selector) => {
    await page.goto(base + search, { waitUntil: 'domcontentloaded' });
    await view(selector);
  };
  const hit = async selector => {
    await view(selector);
    await page.click(selector);
  };
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('bazi-history')));
  const importData = async data => page.$eval('.hm-tools input', (input, json) => {
    const files = new DataTransfer();
    files.items.add(new File([JSON.stringify(json)], 'demo.json', { type: 'application/json' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, data);
  const withinScreen = selector => page.$$eval(selector, items => items.every(item => {
    const rect = item.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
  }));
  for (const [width, height] of [[1366, 768], [390, 844]]) {
    await page.setViewport({ width, height, deviceScaleFactor: 2 });
    await go('', '.portal-card');
    assert.equal(await page.$('.form-wrap'), null);
    assert.ok(await withinScreen('.portal-card'));
    await hit('.portal-card');
    await view('.form-wrap .btn-primary');
    assert.ok(await withinScreen('.form-wrap .btn-primary'));
  }
  await hit('.sample-open');
  await view('.result');
  assert.equal(await stored(), null);
  console.log('✓ Lazy home, first-screen controls and sample without storage');
  await go('?mod=bazi', '.form-wrap');
  await hit('.form-wrap [aria-label="启用真太阳时"]');
  await hit('.form-wrap [role="combobox"]');
  await view('.combo-list [role="option"]');
  await page.keyboard.type('invalid');
  assert.ok(await page.$eval('.form-wrap .btn-primary', el => el.disabled));
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.ok(!(await page.$eval('.form-wrap .btn-primary', el => el.disabled)));
  assert.equal(await page.evaluate(() => localStorage.getItem('bazi-input')), null);
  await hit('.form-wrap .btn-primary');
  await view('.result');
  const saved = await stored();
  assert.equal(saved.length, 1);
  assert.ok(saved[0].input.cityName.includes('上海'));
  console.log('✓ Location search/keyboard, no draft auto-write');
  await hit('.uni-history');
  await hit('.hm-edit');
  await page.type('.hm-in[name="name"]', 'Spring');
  await hit('.hm-editrow button');
  await page.type('.hm-search', 'spring');
  await view('.hm-main');
  assert.equal((await stored())[0].name, 'Spring');
  await importData([{ ...saved[0], group: 5 }]);
  await view('.hm-info');
  assert.equal((await stored())[0].name, 'Spring');
  await importData([{ ...saved[0], input: { ...saved[0].input, hour: (saved[0].input.hour + 1) % 24 } }]);
  await view('.hm-confirm-action');
  assert.equal((await stored()).length, 1);
  await hit('.hm-confirm-action');
  assert.equal((await stored()).length, 2);
  await hit('.hm-tools button:nth-child(3)');
  await view('.hm-confirm-action');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.hm-confirm', { hidden: true });
  assert.equal((await stored()).length, 2);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.hm-overlay', { hidden: true });
  console.log('✓ Rename, search, reject malformed import, merge, cancel and escape');
  await go('?y=2000&m=2&d=29&h=12&mi=0&g=male&ts=1&eot=0&sect=1&city=Demo&lng=105&keep=ok#demo', '.result');
  await page.$eval('.share-btn', button => button.click());
  const link = new URL(await page.evaluate(() => window.copied));
  assert.equal(link.searchParams.get('eot'), '0');
  assert.equal(link.searchParams.get('sect'), '1');
  await hit('.uni-brand');
  assert.equal(new URL(page.url()).search, '?keep=ok');
  assert.equal(new URL(page.url()).hash, '#demo');
  await page.reload();
  await view('.portal-card');
  console.log('✓ Sharing preserves time conventions and Home clears personal fields');
  await go('?mod=yijing', '.cast-go');
  await hit('.cast-form .seg button:nth-child(2)');
  await hit('.cast-go');
  await view('.yijing-module .pass');
  await page.reload();
  await hit('.yj-recent summary');
  await hit('.yj-recent .ghost');
  await view('.yijing-module .pass');
  assert.equal(await page.$eval('.cast-form input[type=checkbox]', el => el.checked), false);
  assert.equal(await page.$$eval('.manual select', items => items.length), 6);
  await hit('.yijing-module .tabs button:nth-child(2)');
  await page.type('.yijing-module [type=search]', '64');
  await page.waitForFunction(() => document.querySelectorAll('.atlas button').length === 1);
  assert.match(await page.$eval('.atlas-detail h2', el => el.textContent), /未济/);
  console.log('✓ Yijing manual restoration with automatic calendar and atlas lookup');
  await page.evaluate(() => localStorage.setItem('yijing-local-readings', 'bad'));
  await go('?mod=yijing', '.cast-go');
  await hit('.cast-go');
  await view('.yijing-module .pass');
  await view('.record-warning');
  assert.equal(await page.evaluate(() => localStorage.getItem('yijing-local-readings')), 'bad');
  await page.evaluate(() => localStorage.removeItem('yijing-local-readings'));
  for (const [mod, button, result] of [['yijing', '.cast-go', '.yijing-module .pass'], ['bazi', '.form-wrap .btn-primary', '.result']]) {
    await go('?mod=' + mod, button);
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); }; });
    await hit(button);
    await view(result);
    await view('.record-warning');
  }
  console.log('✓ Corrupt storage preserved, quota failure in both modules keeps results visible');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
