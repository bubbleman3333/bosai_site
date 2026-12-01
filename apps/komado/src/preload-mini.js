'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('mini', {
  getState: call('get-mini-state'),
  toggle: call('timer-toggle'),
  dragStart: call('mini-drag-start'),
  drag: call('mini-drag'),
  dragEnd: call('mini-drag-end'),
  menu: call('mini-menu'),
  openMain: call('open-main'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  onTick: (fn) => ipcRenderer.on('tick', (_e, s) => fn(s)),
});
