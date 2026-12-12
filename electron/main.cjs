const { app, BrowserWindow, Menu } = require('electron');
const { createWindow } = require('./window.cjs');

let mainWindow = null;

function openApp() {
  const { window } = createWindow();
  mainWindow = window;
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.qiuizi.mingli');
    Menu.setApplicationMenu(null);
    openApp();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) openApp();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
