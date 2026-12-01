'use strict';
// userData/hikidashi.json に設定・履歴・定型文を保存する。
// 壊れていたら既定値で始める（壊れたファイルは .broken-日時.json として残す）。
// 古い版のデータは、移行する前の内容を hikidashi.v<版>.bak.json として一度だけ残してから最新の形にする。
const fs = require('node:fs');
const path = require('node:path');
const { CURRENT_SCHEMA, defaults, migrate, needsMigration } = require('./migrate');

const DEFAULTS = Object.freeze(defaults());

function load(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return defaults();
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    try { fs.copyFileSync(file, file.replace(/\.json$/, '') + `.broken-${Date.now()}.json`); } catch { /* 残せなくても続ける */ }
    return defaults();
  }
  if (needsMigration(raw)) {
    const from = Number.isInteger(raw?.schemaVersion) ? raw.schemaVersion : 1;
    if (from < CURRENT_SCHEMA) {
      const bak = path.join(path.dirname(file), `hikidashi.v${from}.bak.json`);
      try { if (!fs.existsSync(bak)) fs.writeFileSync(bak, text); } catch { /* 残せなくても続ける */ }
    }
  }
  return migrate(raw);
}

function save(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

module.exports = { DEFAULTS, load, save };
