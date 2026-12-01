'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('hikidashi', {
  getState: call('get-state'),
  deliver: call('deliver'), // ({kind:'text', text} | {kind:'image', id}, {paste})
  useTemplate: call('use-template'),
  imageData: call('image-data'),
  togglePin: call('toggle-pin'),
  setPinFolder: call('set-pin-folder'),
  removeHistory: call('remove-history'),
  clearHistory: call('clear-history'),
  saveTemplate: call('save-template'),
  removeTemplate: call('remove-template'),
  moveTemplate: call('move-template'),
  moveTemplateBy: call('move-template-by'),
  exportTemplates: call('export-templates'),
  importTemplates: call('import-templates'),
  updateSettings: call('update-settings'),
  setShortcut: call('set-shortcut'),
  captureShortcut: call('capture-shortcut'),
  activateLicense: call('activate-license'),
  recheckLicense: call('recheck-license'),
  deactivateLicense: call('deactivate-license'),
  openPurchase: call('open-purchase'),
  requestAccessibility: call('request-accessibility'),
  hide: call('hide'),
  contact: call('contact'),
  retention: call('retention'), // (action, arg) 新しい版のお知らせ・ヒント・ご意見
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onShown: (fn) => ipcRenderer.on('shown', (_e, tab) => fn(tab)),
});
