// Invoke with Node; Electron is launched using fresh, test-only local storage.
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const electron = require('electron');

if (!process.versions.electron) {
  const { spawnSync } = require('node:child_process');
  const profile = mkdtempSync(join(tmpdir(), 'fate-smoke-'));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const flags = process.argv.includes('--packaged') ? ['--packaged'] : [];
  const child = spawnSync(electron, [__filename, '--user-data-dir=' + profile, ...flags], {
    env, windowsHide: true, stdio: 'inherit', timeout: 45000,
  });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
} else {
  const { app } = electron;
  const { createWindow } = process.argv.includes('--packaged')
    ? require('../release/win-unpacked/resources/app.asar/electron/window.cjs')
    : require('../electron/window.cjs');
  app.whenReady().then(async () => {
    assert.match(app.getPath('userData'), /fate-smoke-[\w-]+$/);
    const { window, loaded } = createWindow({ visible: false, server: null });
    await loaded;
    assert.equal(window.isVisible(), false);
    const run = code => window.webContents.executeJavaScript(code);
    const wait = async selector => {
      const end = Date.now() + 9000;
      while (Date.now() < end) {
        if (await run('!!document.querySelector(' + JSON.stringify(selector) + ')')) return;
        await new Promise(resolve => setTimeout(resolve, 60));
      }
      throw Error('Electron did not render ' + selector);
    };
    const click = selector => run('document.querySelector(' + JSON.stringify(selector) + ').click()');
    await wait('.portal-card');
    assert.equal(await run('typeof require'), 'undefined');
    assert.equal(await run('location.protocol'), 'file:');
    assert.equal(await run('localStorage.length'), 0);
    await click('.portal-card');
    await wait('.form-wrap .btn-primary');
    await click('.form-wrap .btn-primary');
    await wait('.result #sec-receipt');
    assert.equal(await run("JSON.parse(localStorage.getItem('bazi-history')).length"), 1);
    await click('.uni-history');
    await wait('.hm-overlay[open] .hm-main');
    await click('.hm-close');
    await click('.uni-tab:nth-child(3)');
    await wait('.cast-go');
    await click('.cast-go');
    await wait('.yijing-module .pass');
    assert.equal(await run("document.querySelectorAll('.yijing-module tbody tr').length"), 12);
    await click('.uni-tab:nth-child(2)');
    await wait('.uni-iframe');
    const end = Date.now() + 8000;
    let rendered = false;
    while (!rendered && Date.now() < end) {
      const ziwei = window.webContents.mainFrame.frames.find(frame => frame.url.includes('/ziwei/index.html'));
      if (ziwei) rendered = await ziwei.executeJavaScript("!!document.querySelector('.hero-title, .bazi-card, .ziwei-form')");
      if (!rendered) await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(rendered, 'Zi Wei entry not rendered');
    await click('.uni-brand');
    assert.equal(await run('location.search'), '');
    console.log('Electron: isolated profile, local file, chart, receipt, history, Yijing, Zi Wei and Home passed.');
    app.exit(0);
  }).catch(error => {
    console.error(error);
    app.exit(1);
  });
}
