'use strict';
// userData/shotdana.json に設定・整理済みの一覧・今日の件数を保存する。壊れていたら既定値で始める。
const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_NAME_RULE, DEFAULT_FOLDER_RULE } = require('./core');

const MAX_ITEMS = 10000;

function defaults({ watchDir = '', outputDir = '' } = {}) {
  return {
    schemaVersion: 1,
    items: [],
    ops: [],
    usage: null,
    settings: {
      watchDir,
      outputDir,
      nameRule: DEFAULT_NAME_RULE,
      folderRule: DEFAULT_FOLDER_RULE,
      titleLength: 20,
      onlyScreenshots: true,
      duplicateCheck: true,
      notify: true,
      theme: 'system',
      shortcut: 'CommandOrControl+Alt+S',
      onboarded: false,
      paused: false,
      pro: false,
      launched: false,
    },
  };
}

function load(file, defaultDirs) {
  const base = defaults(defaultDirs);
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const settings = { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) };
    if (!settings.watchDir) settings.watchDir = base.settings.watchDir;
    if (!settings.outputDir) settings.outputDir = base.settings.outputDir;
    return {
      ...base,
      items: Array.isArray(raw.items) ? raw.items.filter((i) => i && typeof i.path === 'string' && typeof i.id === 'string').slice(-MAX_ITEMS) : [],
      ops: Array.isArray(raw.ops) ? raw.ops.filter((o) => o && Array.isArray(o.entries)).slice(-300) : [],
      usage: raw.usage && typeof raw.usage.day === 'string' ? raw.usage : null,
      retention: raw.retention && typeof raw.retention === 'object' ? raw.retention : undefined, // 新しい版のお知らせ・ヒント（retention.js で形をそろえる）
      settings,
    };
  } catch {
    return base;
  }
}

function save(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ ...data, items: data.items.slice(-MAX_ITEMS) }, null, 2));
  fs.renameSync(tmp, file);
}

module.exports = { defaults, load, save, MAX_ITEMS };
