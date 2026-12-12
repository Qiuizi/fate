const path = require('node:path');
const { app, BrowserWindow, dialog, shell } = require('electron');
const { developmentURL, navigationPolicy } = require('./navigation.cjs');

const TITLE = '命理排盘';

function createWindow({ visible = true, server = process.env.ELECTRON_START_URL } = {}) {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: TITLE,
    backgroundColor: '#f5f3ee',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const index = path.join(__dirname, '..', 'dist', 'index.html');
  const dev = developmentURL(server, app.isPackaged);
  const route = navigationPolicy(index, dev);
  if (visible) window.once('ready-to-show', () => window.show());

  function openReference(url) {
    if (route(url) === 'browser') {
      void shell.openExternal(url).catch(() => console.warn('无法打开外部链接'));
    }
  }

  window.webContents.setWindowOpenHandler(({ url }) => {
    openReference(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (route(url) === 'app') return;
    event.preventDefault();
    openReference(url);
  });
  window.webContents.on('will-redirect', (event, url) => {
    if (route(url) !== 'app') event.preventDefault();
  });

  const loaded = dev ? window.loadURL(dev.href) : window.loadFile(index);
  if (visible) {
    void loaded.catch(() => {
      if (window.isDestroyed()) return;
      dialog.showErrorBox(TITLE, '无法打开排盘页面，请检查安装文件或开发服务器。');
      window.close();
    });
  }
  return { window, loaded };
}

module.exports = { createWindow };
