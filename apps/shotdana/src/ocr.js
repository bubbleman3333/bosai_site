'use strict';
// 画像の文字を tesseract.js（WebAssembly）でローカルに読み取る。画像は外部に送らない。
// 言語データ（日本語+英語）は初回だけ取得し、cacheDir に保存して以後はそれを使う。
// テスト用: SHOTDANA_OCR_MOCK=<JSON ファイル> なら、{ "画像の sha256 か、ファイル名の一部": "読み取り結果" } で差し替える。
const fs = require('node:fs');
const path = require('node:path');

const LANGS = ['jpn', 'eng'];

function unpacked(p) {
  // パッケージ版では worker（worker_threads）とその依存・wasm を asar の外（app.asar.unpacked）から読む
  return p.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
}

function createMockOcr(mockFile) {
  return {
    mode: 'mock',
    async recognize(file) {
      let map = {};
      try { map = JSON.parse(fs.readFileSync(mockFile, 'utf8')); } catch { /* 空 */ }
      const base = path.basename(file);
      const hash = require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      const key = map[hash] != null ? hash : Object.keys(map).find((k) => base.includes(k));
      await new Promise((r) => setTimeout(r, Number(process.env.SHOTDANA_OCR_DELAY) || 50)); // 遅い PC の再現用に変えられる
      return key ? map[key] : '';
    },
    languagesReady: () => true,
    async terminate() {},
  };
}

function createTesseractOcr({ cacheDir, langPath, onStatus = () => {} }) {
  let workerPromise = null;
  let queue = Promise.resolve();

  const languagesReady = () => LANGS.every((l) => fs.existsSync(path.join(cacheDir, `${l}.traineddata`)));

  async function getWorker() {
    if (!workerPromise) {
      workerPromise = (async () => {
        const Tesseract = require('tesseract.js');
        fs.mkdirSync(cacheDir, { recursive: true });
        const firstTime = !languagesReady();
        onStatus(firstTime ? 'downloading' : 'loading');
        const opts = {
          cachePath: cacheDir,
          workerPath: unpacked(require.resolve('tesseract.js/src/worker-script/node/index.js')),
        };
        if (langPath) opts.langPath = langPath;
        const worker = await Tesseract.createWorker(LANGS.join('+'), 1, opts);
        onStatus('ready');
        return worker;
      })().catch((err) => {
        workerPromise = null;
        onStatus('error', err);
        throw err;
      });
    }
    return workerPromise;
  }

  // 1 枚ずつ順番に読む（同時に何枚も読むと重い）
  function recognize(file) {
    const job = queue.then(async () => {
      const worker = await getWorker();
      const { data } = await worker.recognize(fs.readFileSync(file));
      return data.text || '';
    });
    queue = job.catch(() => {});
    return job;
  }

  async function terminate() {
    if (!workerPromise) return;
    try { (await workerPromise).terminate(); } catch { /* 無視 */ }
    workerPromise = null;
  }

  return { mode: 'tesseract', recognize, languagesReady, terminate, warmUp: () => getWorker().catch(() => {}) };
}

function createOcr(opts) {
  if (process.env.SHOTDANA_OCR_MOCK) return createMockOcr(process.env.SHOTDANA_OCR_MOCK);
  return createTesseractOcr({ ...opts, langPath: process.env.SHOTDANA_LANG_PATH || opts.langPath });
}

module.exports = { createOcr, LANGS };
