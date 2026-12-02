'use strict';

const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const PRODUCT_NAME = 'NoInfoAssistant';
const DEFAULT_API_URL = process.env.NOINFO_DESKTOP_URL || process.env.NOINFO_API_URL || 'http://127.0.0.1:3001';
const API_URL = String(DEFAULT_API_URL).trim().replace(/\/+$/, '');

function isSafeUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isAllowedTarget(url) {
  const normalized = String(url).replace(/\/+$/, '');
  return normalized === API_URL || normalized.startsWith(`${API_URL}/`);
}

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, 'assets', 'icon.png'),
    path.join(process.resourcesPath || '', 'app.asar', 'assets', 'icon.png'),
    path.join(process.resourcesPath || '', 'app', 'assets', 'icon.png'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function createTrayIcon() {
  const iconPath = resolveIconPath();
  if (!iconPath) return null;
  const image = nativeImage.createFromPath(iconPath).resize(64, 64);
  return image.isEmpty() ? null : image;
}

let mainWindow;
let splashWindow;
let tray;

function showMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function hideMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
}

function createSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) return splashWindow;
  const win = new BrowserWindow({
    width: 460,
    height: 340,
    minWidth: 460,
    minHeight: 340,
    frame: false,
    resizable: false,
    show: true,
    backgroundColor: '#07070D',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  splashWindow = win;
  return win;
}

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 480,
    minHeight: 600,
    show: false,
    backgroundColor: '#07070D',
    title: PRODUCT_NAME,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  win.on('ready-to-show', () => {
    const splash = splashWindow;
    splashWindow = null;
    if (splash && !splash.isDestroyed()) splash.destroy();
    win.show();
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedTarget(url)) event.preventDefault();
  });
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());
  win.on('closed', () => { mainWindow = null; });
  mainWindow = win;
  win.loadURL(API_URL);
  return win;
}

function createTray() {
  const icon = createTrayIcon();
  if (!icon) return null;
  const trayIcon = new Tray(icon);
  trayIcon.setToolTip(`${PRODUCT_NAME} — Your Intelligence. Your Assistant. Your World.`);
  trayIcon.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open NoInfoAssistant', click: () => showMainWindow() },
    { type: 'separator' },
    { label: 'Quit', click: () => { trayIcon.destroy(); app.quit(); } },
  ]));
  trayIcon.on('click', () => {
    if (mainWindow && mainWindow.isVisible) showMainWindow();
    else showMainWindow();
  });
  return trayIcon;
}

function installIpcHandlers() {
  ipcMain.on('window:minimize', () => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize(); });
  ipcMain.on('window:maximize', () => {
    const win = mainWindow;
    if (!win || win.isDestroyed()) return;
    if (win.isMaximized) win.unmaximize();
    else win.maximize();
  });
  ipcMain.on('window:close', () => { hideMainWindow(); });
  ipcMain.on('window:open', () => showMainWindow());
}

function installMenu() {
  const template = [
    { role: 'appMenu' },
    { role: 'fileMenu', submenu: [{ role: 'quit' }] },
    { role: 'editMenu' },
    { role: 'windowMenu', submenu: [
      { role: 'minimize' },
      { role: 'zoom' },
      { type: 'separator' },
      { role: 'close' },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function installWindowBehavior() {
  if (!mainWindow) return;
  mainWindow.on('close', (event) => {
    // Tray behaviour: closing the window hides it; real shutdown happens via tray menu / app menu (Quit).
    if (!app.isQuitting) {
      event.preventDefault();
      hideMainWindow();
    }
  });
}

function init() {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', () => {
    showMainWindow();
  });
  app.on('window-all-closed', () => {
    // Keep the app alive in the system tray.
  });
  app.on('activate', () => {
    showMainWindow();
  });
}

app.whenReady().then(() => {
  installIpcHandlers();
  installMenu();
  init();
  const splash = createSplashWindow();
  splash.show();
  splash.loadURL(API_URL);
  const main = createMainWindow();
  tray = createTray();
  installWindowBehavior();
});

app.on('will-quit', () => {
  if (tray && !tray.isDestroyed()) tray.destroy();
});

module.exports = { app, mainWindow, splashWindow, tray, API_URL };
