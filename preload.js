const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sortifyAPI', {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  getLogs: () => ipcRenderer.invoke('get-logs'),
  clearLogs: () => ipcRenderer.invoke('clear-logs'),
  getUndoHistory: () => ipcRenderer.invoke('get-undo-history'),
  undoMove: (undoId) => ipcRenderer.invoke('undo-move', undoId),
  getWatcherStatus: () => ipcRenderer.invoke('get-watcher-status'),
  toggleWatcher: () => ipcRenderer.invoke('toggle-watcher'),
  selectFolder: (defaultPath) => ipcRenderer.invoke('select-folder', defaultPath),
  triggerManualScan: () => ipcRenderer.invoke('trigger-manual-scan'),
  openTrackerFile: () => ipcRenderer.invoke('open-tracker-file'),
  openPath: (targetPath) => ipcRenderer.invoke('open-path', targetPath),
  openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
  exportLogs: (format) => ipcRenderer.invoke('export-logs', format),
  onActivityLogUpdate: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('activity-log-update', (_event, logs) => callback(logs));
  },
  onWatcherStatusChanged: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('watcher-status-changed', (_event, isActive) => callback(isActive));
  }
});
