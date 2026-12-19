const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const BotEngine = require('./botEngine');
const ComputerManager = require('./computerManager');
const PCControl = require('./pcControl');
const ConnectorHub = require('./connectorHub');
const LLMClient = require('./llmClient');

let mainWindow = null;
let tray = null;
let isQuitting = false;

let botEngine;
let computerManager;
let pcControl;
let connectorHub;
let llmClient;

function createTray() {
  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="14" fill="#4e8cff"/>
    <circle cx="12" cy="15" r="2.2" fill="#0f111a"/>
    <circle cx="20" cy="15" r="2.2" fill="#0f111a"/>
    <path d="M12.5 20 Q16 23 19.5 20" stroke="#0f111a" stroke-width="2" fill="none" stroke-linecap="round"/>
  </svg>`;
  const icon = nativeImage.createFromDataURL(
    'data:image/svg+xml;base64,' + Buffer.from(svgIcon).toString('base64')
  );
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('SparkDots — Your bots are running 24/7');
  const menu = Menu.buildFromTemplate([
    { label: 'Open SparkDots', click: () => mainWindow && mainWindow.show() },
    { type: 'separator' },
    {
      label: 'Quit Completely',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow) mainWindow.show();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1020,
    minHeight: 680,
    backgroundColor: '#0f1117',
    title: 'SparkDots',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('close', (event) => {
    if (!isQuitting && botEngine && botEngine.getSettings().runInBackground !== false) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function initServices() {
  const userDataDir = app.getPath('userData');
  fs.mkdirSync(userDataDir, { recursive: true });

  computerManager = new ComputerManager(userDataDir);
  pcControl = new PCControl();
  connectorHub = new ConnectorHub(userDataDir);
  llmClient = new LLMClient();
  botEngine = new BotEngine(userDataDir, computerManager, connectorHub, llmClient);

  botEngine.on('update', (payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('engine:update', payload);
    }
  });

  botEngine.startScheduler();
}

function registerIPC() {
  ipcMain.handle('bots:list', () => botEngine.getBots());
  ipcMain.handle('bots:create', (_e, botData) => botEngine.createBot(botData));
  ipcMain.handle('bots:update', (_e, id, patch) => botEngine.updateBot(id, patch));
  ipcMain.handle('bots:delete', (_e, id) => botEngine.deleteBot(id));
  ipcMain.handle('bots:chat', (_e, botId, message) => botEngine.sendMessage(botId, message));
  ipcMain.handle('bots:clearChat', (_e, botId) => botEngine.clearMessages(botId));
  ipcMain.handle('bots:addMemory', (_e, botId, note) => botEngine.addMemory(botId, note));
  ipcMain.handle('bots:deleteMemory', (_e, botId, idx) => botEngine.deleteMemory(botId, idx));

  ipcMain.handle('tasks:list', (_e, botId) => botEngine.getTasks(botId));
  ipcMain.handle('tasks:create', (_e, botId, task) => botEngine.createTask(botId, task));
  ipcMain.handle('tasks:toggle', (_e, botId, taskId) => botEngine.toggleTask(botId, taskId));
  ipcMain.handle('tasks:runNow', (_e, botId, taskId) => botEngine.runTaskNow(botId, taskId));
  ipcMain.handle('tasks:delete', (_e, botId, taskId) => botEngine.deleteTask(botId, taskId));

  ipcMain.handle('activity:list', (_e, botId) => botEngine.getActivity(botId));

  ipcMain.handle('settings:get', () => botEngine.getSettings());
  ipcMain.handle('settings:save', (_e, patch) => botEngine.saveSettings(patch));

  ipcMain.handle('computer:info', (_e, botId) => computerManager.getInfo(botId));
  ipcMain.handle('computer:listFiles', (_e, botId, relPath) => computerManager.listFiles(botId, relPath || ''));
  ipcMain.handle('computer:readFile', (_e, botId, relPath) => computerManager.readFile(botId, relPath));
  ipcMain.handle('computer:writeFile', (_e, botId, relPath, content) => computerManager.writeFile(botId, relPath, content));
  ipcMain.handle('computer:deleteFile', (_e, botId, relPath) => computerManager.deleteFile(botId, relPath));
  ipcMain.handle('computer:exec', (_e, botId, command) => computerManager.runCommand(botId, command));
  ipcMain.handle('computer:openFolder', (_e, botId) => computerManager.openInExplorer(botId));

  ipcMain.handle('pc:stats', () => pcControl.getSystemStats());
  ipcMain.handle('pc:clipboardRead', () => pcControl.readClipboard());
  ipcMain.handle('pc:clipboardWrite', (_e, text) => pcControl.writeClipboard(text));
  ipcMain.handle('pc:openExternal', (_e, target) => pcControl.openTarget(target));
  ipcMain.handle('pc:runCommand', async (_e, botId, command) => {
    const bot = botEngine.getBot(botId);
    if (!bot || !bot.pcAccess) {
      return { ok: false, error: 'Local PC control is turned off for this bot. Enable it in Bot Settings.' };
    }
    if (bot.actionPolicy !== 'auto') {
      const choice = await dialog.showMessageBox(mainWindow, {
        type: 'question',
        buttons: ['Allow Once', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        title: `${bot.name} wants to run a PC command`,
        message: `${bot.name} requests permission to execute a local command:`,
        detail: command
      });
      if (choice.response !== 0) {
        return { ok: false, error: 'Cancelled by user.' };
      }
    }
    return pcControl.runHostCommand(command);
  });

  ipcMain.handle('connectors:list', () => connectorHub.list());
  ipcMain.handle('connectors:save', (_e, id, config) => connectorHub.save(id, config));
  ipcMain.handle('connectors:disconnect', (_e, id) => connectorHub.disconnect(id));
  ipcMain.handle('connectors:test', (_e, id) => connectorHub.test(id));
  ipcMain.handle('connectors:addCustom', (_e, payload) => connectorHub.addCustom(payload));
}

app.whenReady().then(() => {
  initServices();
  registerIPC();
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else if (mainWindow) mainWindow.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (botEngine) botEngine.stopScheduler();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) app.quit();
});
