const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('modstack', {
  platform: process.platform,
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  pickModsFolder: () => ipcRenderer.invoke('mods:pick-folder'),
  openModsFolder: (folder) => ipcRenderer.invoke('mods:open-folder', folder),
 pickGameFolder: (game, current) => ipcRenderer.invoke('games:pick-folder', game, current),
 detectGames: () => ipcRenderer.invoke('games:detect'),
 openGameFolder: (folder) => ipcRenderer.invoke('games:open-folder', folder),
 getStorageInfo: (target) => ipcRenderer.invoke('system:storage', target),
 getSystemInfo: () => ipcRenderer.invoke('system:info'),
 getAppPaths: () => ipcRenderer.invoke('app:paths'),
 openDataFolder: () => ipcRenderer.invoke('app:open-data'),
 getSessionToken: () => ipcRenderer.invoke('session:get'),
 setSessionToken: (token) => ipcRenderer.invoke('session:set', token),
 saveConfigFile: (name, data) => ipcRenderer.invoke('market:save-file', { name, data }),
  pickCloudFolder: () => ipcRenderer.invoke('cloud:pick-folder'),
  defaultCloudFolder: () => ipcRenderer.invoke('cloud:default-folder'),
  scanCloudFolder: (folder) => ipcRenderer.invoke('cloud:scan-folder', folder),
  readCloudFile: (target) => ipcRenderer.invoke('cloud:read-file', target),
  openCloudFolder: (folder) => ipcRenderer.invoke('cloud:open-folder', folder),
  watchCloudFolder: (folder) => ipcRenderer.invoke('cloud:watch-folder', folder),
  onCloudChanged: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('cloud:changed', handler);
    return () => ipcRenderer.removeListener('cloud:changed', handler);
  },
  saveCloudFile: (name, data) => ipcRenderer.invoke('cloud:save-file', { name, data }),
  onMaximized: (callback) => {
    const handler = (_event, value) => callback(Boolean(value));
    ipcRenderer.on('window:maximized', handler);
    return () => ipcRenderer.removeListener('window:maximized', handler);
  },
});
