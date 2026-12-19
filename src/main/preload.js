const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sparkdots', {
  listBots: () => ipcRenderer.invoke('bots:list'),
  createBot: (data) => ipcRenderer.invoke('bots:create', data),
  updateBot: (id, patch) => ipcRenderer.invoke('bots:update', id, patch),
  deleteBot: (id) => ipcRenderer.invoke('bots:delete', id),
  chat: (botId, message) => ipcRenderer.invoke('bots:chat', botId, message),
  clearChat: (botId) => ipcRenderer.invoke('bots:clearChat', botId),
  addMemory: (botId, note) => ipcRenderer.invoke('bots:addMemory', botId, note),
  deleteMemory: (botId, idx) => ipcRenderer.invoke('bots:deleteMemory', botId, idx),

  listTasks: (botId) => ipcRenderer.invoke('tasks:list', botId),
  createTask: (botId, task) => ipcRenderer.invoke('tasks:create', botId, task),
  toggleTask: (botId, taskId) => ipcRenderer.invoke('tasks:toggle', botId, taskId),
  runTaskNow: (botId, taskId) => ipcRenderer.invoke('tasks:runNow', botId, taskId),
  deleteTask: (botId, taskId) => ipcRenderer.invoke('tasks:delete', botId, taskId),

  listActivity: (botId) => ipcRenderer.invoke('activity:list', botId),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),

  computerInfo: (botId) => ipcRenderer.invoke('computer:info', botId),
  listFiles: (botId, relPath) => ipcRenderer.invoke('computer:listFiles', botId, relPath),
  readFile: (botId, relPath) => ipcRenderer.invoke('computer:readFile', botId, relPath),
  writeFile: (botId, relPath, content) => ipcRenderer.invoke('computer:writeFile', botId, relPath, content),
  deleteFile: (botId, relPath) => ipcRenderer.invoke('computer:deleteFile', botId, relPath),
  execInComputer: (botId, cmd) => ipcRenderer.invoke('computer:exec', botId, cmd),
  openComputerFolder: (botId) => ipcRenderer.invoke('computer:openFolder', botId),

  pcStats: () => ipcRenderer.invoke('pc:stats'),
  clipboardRead: () => ipcRenderer.invoke('pc:clipboardRead'),
  clipboardWrite: (text) => ipcRenderer.invoke('pc:clipboardWrite', text),
  openExternal: (target) => ipcRenderer.invoke('pc:openExternal', target),
  runPCCommand: (botId, command) => ipcRenderer.invoke('pc:runCommand', botId, command),

  listConnectors: () => ipcRenderer.invoke('connectors:list'),
  saveConnector: (id, config) => ipcRenderer.invoke('connectors:save', id, config),
  disconnectConnector: (id) => ipcRenderer.invoke('connectors:disconnect', id),
  testConnector: (id) => ipcRenderer.invoke('connectors:test', id),
  addCustomConnector: (payload) => ipcRenderer.invoke('connectors:addCustom', payload),

  onEngineUpdate: (cb) => {
    const listener = (_e, data) => cb(data);
    ipcRenderer.on('engine:update', listener);
    return () => ipcRenderer.removeListener('engine:update', listener);
  }
});
