'use strict';
// userData/hikidashi.json に設定・履歴・定型文を保存する。壊れていたら既定値で始める。
const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_TEMPLATES } = require('./core');

const DEFAULTS = Object.freeze({
  schemaVersion: 1,
  history: [],
  templates: DEFAULT_TEMPLATES,
  settings: { halfWidthOnCopy: false, paused: false, shortcut: 'CommandOrControl+Shift+V', pro: false },
});

function load(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      ...structuredClone(DEFAULTS),
      ...raw,
      history: Array.isArray(raw.history) ? raw.history.filter((h) => h && typeof h.text === 'string') : [],
      templates: Array.isArray(raw.templates) ? raw.templates.filter((t) => t && typeof t.body === 'string') : structuredClone(DEFAULTS.templates),
      settings: { ...DEFAULTS.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function save(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

module.exports = { DEFAULTS, load, save };
