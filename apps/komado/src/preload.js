'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('komado', {
  getState: call('get-state'),
  start: call('timer-start'), // ({mode, taskId, customMin, phase})
  toggle: call('timer-toggle'),
  stop: call('timer-stop'),
  skip: call('timer-skip'),
  setMode: call('timer-set-mode'),
  selectTask: call('select-task'),
  saveTask: call('save-task'),
  removeTask: call('remove-task'),
  toggleDone: call('toggle-task-done'),
  moveTask: call('move-task'),
  clearDone: call('clear-done'),
  saveProject: call('save-project'),
  removeProject: call('remove-project'),
  getStats: call('get-stats'),
  addSession: call('add-session'),
  removeSession: call('remove-session'),
  exportCsv: call('export-csv'),
  backup: call('backup'),
  restore: call('restore'),
  updateSettings: call('update-settings'),
  suspendShortcuts: call('suspend-shortcuts'),
  setMini: call('set-mini'),
  nextStretch: call('next-stretch'),
  activateLicense: call('activate-license'),
  recheckLicense: call('recheck-license'),
  deactivateLicense: call('deactivate-license'),
  openPurchase: call('open-purchase'),
  contact: call('contact'),
  retention: call('retention'), // (action, arg) 新しい版のお知らせ・ヒント・ご意見
  hide: call('hide'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onTick: (fn) => ipcRenderer.on('tick', (_e, s) => fn(s)),
  onShowTab: (fn) => ipcRenderer.on('show-tab', (_e, tab) => fn(tab)),
  onChime: (fn) => ipcRenderer.on('chime', (_e, kind) => fn(kind)),
});
