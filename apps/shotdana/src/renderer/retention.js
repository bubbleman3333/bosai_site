// リピーター化の画面側: 新しい版のお知らせ・使い方のヒント・設定（版の確認のオンオフ・ご意見を送る）。
// 要素は各アプリの index.html に置き（id で探す）、ここでは中身と表示を切り替えるだけ。
// <script src="retention.js" data-api="<preload の名前>"></script> で読み込む。Hikidashi・Shotdana・Komado で同じ。
(() => {
  'use strict';
  const api = window[document.currentScript.dataset.api];
  if (!api || !api.retention) return;
  const $ = (id) => document.getElementById(id);
  const send = (action, arg) => api.retention(action, arg);

  function render(s) {
    const r = s && s.retention;
    if (!r) return;
    const upd = $('rt-update');
    if (upd) {
      upd.hidden = !r.update;
      if (r.update) $('rt-update-text').textContent = `新しい版 v${r.update.version} があります（今お使いの版は v${s.version}）。`;
    }
    const tip = $('rt-tip');
    if (tip) {
      tip.hidden = !r.tip;
      if (r.tip) $('rt-tip-text').textContent = r.tip;
    }
    const check = $('rt-update-check');
    if (check) check.checked = r.updateCheck;
  }

  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('rt-update-open', () => send('open-update'));
  on('rt-update-skip', () => send('skip-update'));
  on('rt-tip-close', () => send('close-tip'));
  on('rt-tip-off', () => send('tips-off'));
  on('rt-feedback', () => send('feedback'));
  const check = $('rt-update-check');
  if (check) check.addEventListener('change', () => send('set-update-check', check.checked));

  (api.onState || api.onChanged)(render);
  api.getState().then(render).catch(() => {});
})();
