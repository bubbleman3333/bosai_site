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

// フォルダ直下の対象画像（フルパス）
function listImages(dir, filter = () => true) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && core.isImageFile(d.name) && filter(d.name))
      .map((d) => path.join(dir, d.name));
  } catch {
    return [];
  }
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
  function existing() { return listImages(dir, filter); }

  return { start, stop, scan, ignore, existing, get dir() { return dir; } };
}

// 整理役。data（store の中身）を直接更新し、変わったら onChange を呼ぶ。
// すべての移動・改名は「操作」として data.ops に記録し、操作ごとに元に戻せる。
const MAX_OPS = 300;

function createOrganizer({ data, ocr, now = () => new Date(), fingerprint = () => ({}), onChange = () => {}, onOrganized = () => {}, watcher }) {
  const busy = new Set();
  if (!Array.isArray(data.ops)) data.ops = [];

  const byId = (id) => data.items.find((i) => i.id === id);

  function record(kind, label, entries) {
    if (!entries.length) return null;
    const op = { id: core.makeId(), kind, label, at: now().getTime(), entries, undone: false };
    data.ops.push(op);
    if (data.ops.length > MAX_OPS) data.ops.splice(0, data.ops.length - MAX_OPS);
    return op;
  }

  function placeItem(item, dest) {
    moveFile(item.path, dest);
    const oldDir = path.dirname(item.path);
    item.path = dest;
    item.name = path.basename(dest);
    pruneEmptyDirs(oldDir, data.settings.outputDir);
  }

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
      let fp = {};
      try { fp = fingerprint(file) || {}; } catch { fp = {}; }
      const originalName = path.basename(file);
      const date = core.parseDateFromName(originalName) || new Date(st.birthtimeMs > 0 ? Math.min(st.birthtimeMs, st.mtimeMs) : st.mtimeMs);
      const title = core.pickTitle(text, { maxLength: s.titleLength || 20 });
      const tags = core.detectTags(text);
      const dup = s.duplicateCheck === false ? null : core.findDuplicate(data.items, fp);
      if (dup) tags.push('重複');
      const ctx = { date, title, originalName, tags };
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
        tags,
        hash: fp.hash || '',
        dhash: fp.dhash || '',
        duplicateOf: dup ? dup.id : null,
        favorite: false,
        takenAt: date.getTime(),
        organizedAt: now().getTime(),
        size: st.size,
        manual,
      };
      data.items.push(item);
      data.usage = core.consumeQuota(data.usage, now());
      record('organize', `「${item.name}」に整理`, [{ itemId: item.id, from: file, to: dest }]);
      onChange();
      onOrganized(item);
      return { ok: true, item };
    } finally {
      busy.delete(file);
    }
  }

  // 1 つの項目を、整理する前の場所・名前に戻す（一覧からは消える）
  function returnToOriginal(item) {
    const dir = path.dirname(item.originalPath);
    const back = uniquePathIn(dir, item.originalName);
    if (watcher && watcher.dir && path.resolve(dir) === path.resolve(watcher.dir)) watcher.ignore(path.basename(back));
    const oldDir = path.dirname(item.path);
    moveFile(item.path, back);
    data.items.splice(data.items.indexOf(item), 1);
    pruneEmptyDirs(oldDir, data.settings.outputDir);
    return back;
  }

  function undo(id) {
    const item = byId(id);
    if (!item) return { ok: false, error: '見つかりません' };
    if (!fs.existsSync(item.path)) {
      data.items.splice(data.items.indexOf(item), 1);
      onChange();
      return { ok: false, error: '整理後のファイルが見つかりません（移動または削除されています）' };
    }
    const back = returnToOriginal(item);
    for (const op of data.ops) if (op.entries.every((e) => !byId(e.itemId))) op.undone = true;
    onChange();
    return { ok: true, path: back };
  }

  // 操作をまとめて元に戻す。戻せなかった分は数える
  function undoOp(opId) {
    const op = data.ops.find((o) => o.id === opId);
    if (!op || op.undone) return { ok: false, error: '戻せる操作がありません' };
    let done = 0, failed = 0;
    for (const e of [...op.entries].reverse()) {
      const item = byId(e.itemId);
      try {
        if (!item || item.path !== e.to || !fs.existsSync(e.to)) { failed++; continue; }
        if (op.kind === 'organize') {
          returnToOriginal(item);
        } else if (op.kind === 'edit') {
          fs.unlinkSync(item.path);
          data.items.splice(data.items.indexOf(item), 1);
        } else {
          placeItem(item, uniquePathIn(path.dirname(e.from), path.basename(e.from)));
        }
        done++;
      } catch {
        failed++;
      }
    }
    op.undone = true;
    onChange();
    return { ok: done > 0, done, failed, error: done ? undefined : '元のファイルが見つからないため戻せませんでした' };
  }

  function undoLast() {
    const op = [...data.ops].reverse().find((o) => !o.undone);
    return op ? { ...undoOp(op.id), label: op.label } : { ok: false, error: '戻せるものがありません' };
  }

  // 一括リネーム: 今の規則（またはプレビューした規則）で名前とフォルダを付け直す
  function applyRules(ids, rules = data.settings) {
    const entries = [];
    for (const id of ids) {
      const item = byId(id);
      if (!item || !fs.existsSync(item.path)) continue;
      const rel = core.plannedRelPath(rules, item);
      const destDir = path.join(data.settings.outputDir, ...rel.slice(0, -1));
      const wanted = path.join(destDir, rel[rel.length - 1]);
      if (path.resolve(wanted) === path.resolve(item.path)) continue;
      const from = item.path;
      placeItem(item, uniquePathIn(destDir, rel[rel.length - 1]));
      entries.push({ itemId: id, from, to: item.path });
    }
    const op = record('rename', `${entries.length} 枚の名前を付け直し`, entries);
    onChange();
    return { ok: true, count: entries.length, opId: op?.id };
  }

  // 一括移動: 指定のフォルダへ（名前はそのまま）
  function moveTo(ids, dir) {
    const entries = [];
    for (const id of ids) {
      const item = byId(id);
      if (!item || !fs.existsSync(item.path) || path.resolve(path.dirname(item.path)) === path.resolve(dir)) continue;
      const from = item.path;
      placeItem(item, uniquePathIn(dir, item.name));
      entries.push({ itemId: id, from, to: item.path });
    }
    const op = record('move', `${entries.length} 枚を「${path.basename(dir)}」へ移動`, entries);
    onChange();
    return { ok: true, count: entries.length, opId: op?.id };
  }

  // 1 枚の名前を手で変える
  function rename(id, newBase) {
    const item = byId(id);
    if (!item || !fs.existsSync(item.path)) return { ok: false, error: '見つかりません' };
    const base = core.sanitizeFileName(newBase, { maxLength: 120 });
    if (!base) return { ok: false, error: '名前を入れてください' };
    const name = base + core.extOf(item.name);
    if (name === item.name) return { ok: true };
    const from = item.path;
    placeItem(item, uniquePathIn(path.dirname(item.path), name));
    record('rename', `「${item.name}」に名前を変更`, [{ itemId: id, from, to: item.path }]);
    onChange();
    return { ok: true, name: item.name };
  }

  // 編集（切り抜き・注釈）した画像を、元の隣に新しい項目として追加する
  async function addEdited(srcId, buffer) {
    const src = byId(srcId);
    if (!src) return { ok: false, error: '見つかりません' };
    const base = src.name.replace(/\.[^.]+$/, '');
    const dest = uniquePathIn(path.dirname(src.path), `${base}_編集.png`);
    fs.writeFileSync(dest, buffer);
    let text = '';
    try { text = await ocr.recognize(dest); } catch { text = ''; }
    const item = {
      ...src,
      id: core.makeId(),
      path: dest,
      name: path.basename(dest),
      originalPath: dest,
      originalName: path.basename(dest),
      ocrText: String(text).slice(0, 5000),
      tags: core.detectTags(text),
      hash: '', dhash: '', duplicateOf: null, favorite: false,
      organizedAt: now().getTime(),
      editedFrom: src.id,
      size: buffer.length,
    };
    data.items.push(item);
    record('edit', `「${item.name}」を保存`, [{ itemId: item.id, from: '', to: dest }]);
    onChange();
    return { ok: true, item };
  }

  function setFavorite(ids, value) {
    for (const id of ids) { const it = byId(id); if (it) it.favorite = !!value; }
    onChange();
  }

  function setTags(id, tags) {
    const it = byId(id);
    if (!it) return;
    it.tags = [...new Set(tags.map((t) => String(t).trim().slice(0, 20)).filter(Boolean))].slice(0, 12);
    onChange();
  }

  // ゴミ箱へ（trash は OS のゴミ箱に入れる関数）。一覧からも消す
  async function trash(ids, trashFn) {
    let count = 0;
    for (const id of ids) {
      const it = byId(id);
      if (!it) continue;
      try {
        if (fs.existsSync(it.path)) await trashFn(it.path);
        const oldDir = path.dirname(it.path);
        data.items.splice(data.items.indexOf(it), 1);
        pruneEmptyDirs(oldDir, data.settings.outputDir);
        count++;
      } catch { /* 残す */ }
    }
    onChange();
    return { ok: true, count };
  }

  // 処理中のファイル（見張りと一括処理が同じファイルを二重に扱わないように）
  const isBusy = (file) => busy.has(file);

  return { organize, isBusy, undo, undoOp, undoLast, applyRules, moveTo, rename, addEdited, setFavorite, setTags, trash };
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

module.exports = { createWatcher, createOrganizer, listImages, moveFile, pruneEmptyDirs };
