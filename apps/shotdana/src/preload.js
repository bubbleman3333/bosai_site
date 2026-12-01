'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('shotdana', {
  getState: call('get-state'),
  list: call('list'),
  getItem: call('get-item'),
  openItem: call('open-item'),
  showItem: call('show-item'),
  copyItem: call('copy-item'),
  copyText: call('copy-text'),
  copyLatest: call('copy-latest'),
  copyPng: call('copy-png'),
  undo: call('undo'),
  undoOp: call('undo-op'),
  undoLast: call('undo-last'),
  history: call('history'),
  applyRules: call('apply-rules'),
  previewRules: call('preview-rules'),
  dryRun: call('dry-run'),
  moveTo: call('move-to'),
  rename: call('rename'),
  setFavorite: call('set-favorite'),
  setTags: call('set-tags'),
  trash: call('trash'),
  saveEdited: call('save-edited'),
  startDrag: (id) => ipcRenderer.send('start-drag', id),
  organizeExisting: call('organize-existing'),
  detectFolders: call('detect-folders'),
  chooseFolder: call('choose-folder'),
  setFolder: call('set-folder'),
  openFolder: call('open-folder'),
  updateSettings: call('update-settings'),
  previewName: call('preview-name'),
  contact: call('contact'),
  retention: call('retention'), // (action, arg) 新しい版のお知らせ・ヒント・ご意見
  onChanged: (fn) => ipcRenderer.on('changed', (_e, s) => fn(s)),
  onOrganized: (fn) => ipcRenderer.on('organized', (_e, item) => fn(item)),
  onBatchProgress: (fn) => ipcRenderer.on('batch-progress', (_e, p) => fn(p)),
  onSummonLatest: (fn) => ipcRenderer.on('summon-latest', () => fn()),
});
