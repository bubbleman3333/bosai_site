'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shotdana', {
  getState: () => ipcRenderer.invoke('get-state'),
  list: (q) => ipcRenderer.invoke('list', q),
  openItem: (id) => ipcRenderer.invoke('open-item', id),
  showItem: (id) => ipcRenderer.invoke('show-item', id),
  copyItem: (id) => ipcRenderer.invoke('copy-item', id),
  copyText: (id) => ipcRenderer.invoke('copy-text', id),
  undo: (id) => ipcRenderer.invoke('undo', id),
  undoLast: () => ipcRenderer.invoke('undo-last'),
  organizeExisting: () => ipcRenderer.invoke('organize-existing'),
  chooseFolder: (kind) => ipcRenderer.invoke('choose-folder', kind),
  openFolder: (kind) => ipcRenderer.invoke('open-folder', kind),
  updateSettings: (patch) => ipcRenderer.invoke('update-settings', patch),
  previewName: (rules) => ipcRenderer.invoke('preview-name', rules),
  contact: () => ipcRenderer.invoke('contact'),
  onChanged: (fn) => ipcRenderer.on('changed', (_e, s) => fn(s)),
  onOrganized: (fn) => ipcRenderer.on('organized', (_e, item) => fn(item)),
});
