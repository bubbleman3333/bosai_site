'use strict';
const { ipcRenderer } = require('electron');

ipcRenderer.on('dim', (_e, level) => document.documentElement.style.setProperty('--dim', String(level)));
