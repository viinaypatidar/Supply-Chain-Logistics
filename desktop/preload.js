const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  saveMongoUri: (uri) => ipcRenderer.invoke('save-mongo-uri', uri)
});
