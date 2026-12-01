'use strict';
// 監視フォルダの見張りと、1 枚の画像の整理（OCR → 名前を決める → 年/月フォルダへ移動）と元に戻す処理。
// Electron に依存しないので node:test から直接テストできる。
const fs = require('node:fs');
const path = require('node:path');
const core = require('./core');

function moveFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  try {
    fs.renameSync(src, dest);
  } catch (err) {
    if (err.code !== 'EXDEV') throw err;
    // 別ドライブへの移動はコピーして消す
    fs.copyFileSync(src, dest, fs.constants.COPYFILE_EXCL);
    fs.unlinkSync(src);
  }
}

function uniquePathIn(dir, name) {
  return path.join(dir, core.uniqueName(name, (n) => fs.existsSync(path.join(dir, n))));
}

// 監視: 一定間隔でフォルダを見て、新しく現れた画像を（書き込みが終わってから）知らせる。
// 起動時にすでにあるファイルは対象外（「今あるファイルを整理」で明示的に整理する）。
function createWatcher({ intervalMs = 800, onFile, filter = () => true }) {
  let dir = null;
  let timer = null;
  let fsWatcher = null;
  const known = new Set(); // フォルダ内で見たことのあるファイル名
  const pending = new Map(); // 名前 → 直前のサイズ（書き込み中の判定用）

  function list() {
    try {
      return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name);
    } catch {
      return [];
    }
  }

  function scan() {
    if (!dir) return;
    const names = list();
    const present = new Set(names);
    for (const n of [...known]) if (!present.has(n)) known.delete(n);
    for (const n of [...pending.keys()]) if (!present.has(n)) pending.delete(n);
    for (const name of names) {
      if (known.has(name)) continue;
      if (!core.isImageFile(name) || !filter(name)) continue;
      let st;
      try { st = fs.statSync(path.join(dir, name)); } catch { continue; }
      const sig = `${st.size}:${st.mtimeMs}`;
      if (st.size > 0 && pending.get(name) === sig) {
        pending.delete(name);
        known.add(name);
        onFile(path.join(dir, name));
      } else {
        pending.set(name, sig);
      }
    }
  }

  function start(newDir) {
    stop();
    dir = newDir;
    known.clear();
    pending.clear();
    for (const n of list()) known.add(n);
    timer = setInterval(scan, intervalMs);
    try {
      fsWatcher = fs.watch(dir, () => setTimeout(scan, 150));
      fsWatcher.on('error', () => {});
    } catch { /* 監視できなくても定期確認で拾う */ }
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    try { fsWatcher?.close(); } catch { /* 無視 */ }
    fsWatcher = null;
  }

  // 自分で戻したファイルなどを「新しいファイル」として拾わないようにする
  function ignore(name) { known.add(name); }
  function existing() { return list().filter((n) => core.isImageFile(n) && filter(n)).map((n) => path.join(dir, n)); }

  return { start, stop, scan, ignore, existing, get dir() { return dir; } };
}

// 整理役。data（store の中身）を直接更新し、変わったら onChange を呼ぶ。
function createOrganizer({ data, ocr, now = () => new Date(), onChange = () => {}, onOrganized = () => {}, watcher }) {
  const busy = new Set();

  async function organize(file, { manual = false } = {}) {
    if (busy.has(file)) return { ok: false, reason: 'busy' };
    const s = data.settings;
    const q = core.quotaState(data.usage, now(), s.pro);
    if (q.remaining <= 0) {
      data.skippedToday = { day: q.day, count: (data.skippedToday?.day === q.day ? data.skippedToday.count : 0) + 1 };
      onChange();
      return { ok: false, reason: 'quota' };
    }
    busy.add(file);
    try {
      let st;
      try { st = fs.statSync(file); } catch { return { ok: false, reason: 'missing' }; }
      let text = '';
      try {
        text = await ocr.recognize(file);
      } catch (err) {
        text = '';
        data.lastOcrError = String(err?.message || err);
      }
      if (!fs.existsSync(file)) return { ok: false, reason: 'missing' };
      const originalName = path.basename(file);
      const date = core.parseDateFromName(originalName) || new Date(st.birthtimeMs > 0 ? Math.min(st.birthtimeMs, st.mtimeMs) : st.mtimeMs);
      const title = core.pickTitle(text, { maxLength: s.titleLength || 20 });
      const ctx = { date, title, originalName };
      const destDir = path.join(s.outputDir, ...core.buildFolderParts(s.folderRule, ctx));
      const dest = uniquePathIn(destDir, core.buildFileName(s.nameRule, ctx, core.extOf(originalName)));
      moveFile(file, dest);
      const item = {
        id: core.makeId(),
        path: dest,
        name: path.basename(dest),
        originalPath: file,
        originalName,
        ocrText: String(text).slice(0, 5000),
        title,
        takenAt: date.getTime(),
        organizedAt: now().getTime(),
        size: st.size,
        manual,
      };
      data.items.push(item);
      data.usage = core.consumeQuota(data.usage, now());
      onChange();
      onOrganized(item);
      return { ok: true, item };
    } finally {
      busy.delete(file);
    }
  }

  // 元の場所・元の名前に戻す（同名があれば番号付き）。一覧からは消える。
  function undo(id) {
    const idx = data.items.findIndex((i) => i.id === id);
    if (idx < 0) return { ok: false, error: '見つかりません' };
    const item = data.items[idx];
    if (!fs.existsSync(item.path)) {
      data.items.splice(idx, 1);
      onChange();
      return { ok: false, error: '整理後のファイルが見つかりません（移動または削除されています）' };
    }
    const dir = path.dirname(item.originalPath);
    const back = uniquePathIn(dir, item.originalName);
    if (watcher && watcher.dir && path.resolve(dir) === path.resolve(watcher.dir)) watcher.ignore(path.basename(back));
    moveFile(item.path, back);
    data.items.splice(idx, 1);
    // 空になった年/月フォルダは片付ける（出力先の中だけ）
    pruneEmptyDirs(path.dirname(item.path), data.settings.outputDir);
    onChange();
    return { ok: true, path: back };
  }

  function undoLast() {
    const last = [...data.items].sort((a, b) => b.organizedAt - a.organizedAt)[0];
    return last ? undo(last.id) : { ok: false, error: '戻せるものがありません' };
  }

  return { organize, undo, undoLast };
}

function pruneEmptyDirs(dir, root) {
  const r = path.resolve(root);
  let d = path.resolve(dir);
  while (d.startsWith(r + path.sep)) {
    try {
      if (fs.readdirSync(d).length) break;
      fs.rmdirSync(d);
    } catch { break; }
    d = path.dirname(d);
  }
}

module.exports = { createWatcher, createOrganizer, moveFile, pruneEmptyDirs };
