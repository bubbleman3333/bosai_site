'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hikidashi', {
  getState: () => ipcRenderer.invoke('get-state'),
  copyText: (text) => ipcRenderer.invoke('copy-text', text),
  expandTemplate: (id, inputs) => ipcRenderer.invoke('expand-template', id, inputs),
  togglePin: (id) => ipcRenderer.invoke('toggle-pin', id),
  removeHistory: (id) => ipcRenderer.invoke('remove-history', id),
  clearHistory: () => ipcRenderer.invoke('clear-history'),
  saveTemplate: (tpl) => ipcRenderer.invoke('save-template', tpl),
  removeTemplate: (id) => ipcRenderer.invoke('remove-template', id),
  updateSettings: (patch) => ipcRenderer.invoke('update-settings', patch),
  hide: () => ipcRenderer.invoke('hide'),
  contact: () => ipcRenderer.invoke('contact'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onFocusSearch: (fn) => ipcRenderer.on('focus-search', () => fn()),
});
