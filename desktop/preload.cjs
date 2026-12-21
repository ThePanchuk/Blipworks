'use strict';
// Schmale Brücke zwischen Web-App und Desktop-Hülle. Gegenstück und Typen: src/app/desktop.ts.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('blipworksDesktop', {
  minimize: () => ipcRenderer.send('win:minimize'),
  toggleMaximize: () => ipcRenderer.send('win:toggle-maximize'),
  close: () => ipcRenderer.send('win:close'),
  /** Meldet { maximized, focused } sofort und bei jeder Änderung. */
  onWindowState: (fn) => {
    const on = (_e, state) => fn(state);
    ipcRenderer.on('win:state', on);
    ipcRenderer.send('win:state?');
    return () => ipcRenderer.removeListener('win:state', on);
  },
  /** Vor dem Schließen: `fn` darf noch speichern, danach geht das Fenster zu. */
  onClosing: (fn) => {
    ipcRenderer.on('win:closing', async () => {
      try {
        await fn();
      } finally {
        ipcRenderer.send('win:closed');
      }
    });
  },
  saveFile: (name, data) => ipcRenderer.invoke('file:save', name, data),
  folders: () => ipcRenderer.invoke('folder:list'),
  chooseFolder: (project, name) => ipcRenderer.invoke('folder:choose', project, name),
  forgetFolder: (project) => ipcRenderer.invoke('folder:forget', project),
  openFolder: (project) => ipcRenderer.invoke('folder:open', project),
  writeToFolder: (project, sound, files, replace) => ipcRenderer.invoke('folder:write', project, sound, files, replace),
});
