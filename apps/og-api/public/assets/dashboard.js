// Kumihan OG — ダッシュボード（ビルド不要の素の JS）
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const STORE = 'kumihan-og:key';

  const store = {
    get() {
      try {
        return localStorage.getItem(STORE);
      } catch {
        return null;
      }
    },
    set(v) {
      try {
        if (v) localStorage.setItem(STORE, v);
        else localStorage.removeItem(STORE);
      } catch {}
    },
  };

  function showError(el, msg) {
    el.textContent = msg;
    el.classList.toggle('show', !!msg);
  }

  async function api(path, { key, method = 'GET', body } = {}) {
    const headers = {};
    if (key) headers.Authorization = `Bearer ${key}`;
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error?.message ?? `HTTP ${res.status}`);
    return j;
  }

  // コピー
  document.querySelectorAll('[data-copy]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById(btn.dataset.copy).textContent);
      } catch {}
      btn.textContent = 'コピーしました';
      setTimeout(() => (btn.textContent = 'コピー'), 1500);
    }),
  );

  // 1. キー発行
  $('#issue-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#issue-error');
    showError(err, '');
    try {
      const j = await api('/api/keys', { method: 'POST', body: { email: $('#issue-email').value.trim() } });
      $('#issued-key').textContent = j.key;
      $('#issued-secret').textContent = j.secret;
      $('#issued').hidden = false;
      $('#usage-key').value = j.key;
      $('#settings-key').value = j.key;
      $('#sign-secret').value = j.secret;
      $('#issued-key').focus?.();
    } catch (ex) {
      showError(err, ex.message);
    }
  });

  // 2. 使用量
  const remember = $('#usage-remember');
  const saved = store.get();
  if (saved) {
    $('#usage-key').value = saved;
    $('#settings-key').value = saved;
    remember.checked = true;
  }
  remember.addEventListener('change', () => store.set(remember.checked ? $('#usage-key').value.trim() : null));

  function chart(daily) {
    const W = 600;
    const H = 160;
    const pad = 22;
    const max = Math.max(1, ...daily.map((d) => d.renders + d.hits + d.errors));
    const bw = (W - pad) / daily.length;
    const bars = daily
      .map((d, i) => {
        const x = pad + i * bw + 1;
        let y = H - 16;
        const seg = (n, cls) => {
          if (!n) return '';
          const h = ((H - 24) * n) / max;
          y -= h;
          return `<rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}"><title>${d.date}: ${n}</title></rect>`;
        };
        return seg(d.renders, 'b-render') + seg(d.hits, 'b-hit') + seg(d.errors, 'b-error');
      })
      .join('');
    const label = (i) => `<text x="${(pad + i * bw + bw / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle">${daily[i].date.slice(5)}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="直近 30 日の日別件数のグラフ">
      <text x="0" y="12">${max}</text><line x1="${pad}" y1="${H - 16}" x2="${W}" y2="${H - 16}" class="axis"/>
      ${bars}${label(0)}${label(14)}${label(daily.length - 1)}</svg>`;
  }

  async function loadUsage() {
    const key = $('#usage-key').value.trim();
    const err = $('#usage-error');
    showError(err, '');
    if (remember.checked) store.set(key);
    try {
      const u = await api('/api/usage', { key });
      $('#u-plan').textContent = u.plan;
      $('#u-used').textContent = `${u.used.toLocaleString('ja-JP')} / ${u.limit.toLocaleString('ja-JP')} 枚`;
      $('#u-remaining').textContent = `${u.remaining.toLocaleString('ja-JP')} 枚`;
      $('#u-reset').textContent = new Date(u.resetAt).toLocaleDateString('ja-JP');
      const total = u.cache.hit + u.cache.miss;
      $('#u-cache').textContent = total ? `${Math.round((u.cache.hit / total) * 100)}%（${u.cache.hit} / ${total}）` : '–';
      $('#u-chart').innerHTML = chart(u.daily);
      const tpl = Object.entries(u.byTemplate).sort((a, b) => b[1] - a[1]);
      $('#u-templates').innerHTML = tpl.length ? tpl.map(([k, v]) => `<li><code>${esc(k)}</code> ${v}</li>`).join('') : '<li>まだありません</li>';
      $('#usage').hidden = false;
    } catch (ex) {
      $('#usage').hidden = true;
      showError(err, ex.message);
    }
  }
  $('#usage-form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadUsage();
  });

  // 3. 署名ツール（Web Crypto。secret はサーバに送らない）
  function canonical(search) {
    const seen = new Map();
    for (const part of search.replace(/^\?/, '').split('&')) {
      if (!part) continue;
      const i = part.indexOf('=');
      const dec = (s) => decodeURIComponent(s.replace(/\+/g, ' '));
      const name = dec(i < 0 ? part : part.slice(0, i)).replace(/^(amp;)+/, '');
      const value = i < 0 ? '' : dec(part.slice(i + 1));
      if (name === 'sig' || seen.has(name)) continue;
      seen.set(name, value);
    }
    return [...seen.entries()]
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
  }
  async function hmac(secret, text) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
    let s = '';
    for (const b of mac) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
  }
  $('#sign-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#sign-error');
    showError(err, '');
    $('#sign-check').textContent = '';
    try {
      const u = new URL($('#sign-url').value.trim().replace(/&amp;/g, '&'), location.origin);
      if (!u.searchParams.get('key')) throw new Error('URL に key が含まれていません。');
      const days = $('#sign-exp').value.trim();
      if (days) {
        if (!/^\d{1,4}$/.test(days)) throw new Error('有効期限は日数（整数）で入力してください。');
        u.searchParams.set('exp', String(Math.floor(Date.now() / 1000) + Number(days) * 86400));
      } else {
        u.searchParams.delete('exp');
      }
      u.searchParams.delete('sig');
      const c = canonical(u.search);
      const sig = await hmac($('#sign-secret').value.trim(), c);
      const out = `${u.origin}${u.pathname}?${c}&sig=${sig}`;
      $('#sign-out').textContent = out;
      $('#sign-out-box').hidden = false;
      // 同じオリジンなら実際に検証してみる
      if (u.origin === location.origin) {
        const r = await fetch(out, { method: 'HEAD' });
        $('#sign-check').textContent = r.ok ? `確認: ${r.status} OK（この URL で画像を取得できます）` : `確認: HTTP ${r.status}（キー・secret を確認してください）`;
      }
    } catch (ex) {
      showError(err, ex.message);
    }
  });

  // 4. キーの設定
  let settingsKey = '';
  $('#settings-load').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#settings-error');
    showError(err, '');
    settingsKey = $('#settings-key').value.trim();
    try {
      const me = await api('/api/keys/me', { key: settingsKey });
      $('#settings-form').hidden = false;
      $('#set-require').checked = me.requireSignature;
      $('#set-origins').value = me.allowedOrigins.join('\n');
      $('#set-require').disabled = !me.canRestrict;
      $('#set-origins').disabled = !me.canRestrict;
      $('#settings-save').disabled = !me.canRestrict;
      $('#settings-plan-note').innerHTML = me.canRestrict
        ? `プラン: ${esc(me.plan)}`
        : `プラン: ${esc(me.plan)} — 署名の必須化と許可ドメインは Pro 以上で使えます（<a href="/#pricing">事前登録</a>）。secret の再発行はどのプランでもできます。`;
      $('#settings-done').hidden = true;
    } catch (ex) {
      $('#settings-form').hidden = true;
      showError(err, ex.message);
    }
  });
  $('#settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#settings-error');
    showError(err, '');
    try {
      const origins = $('#set-origins').value.split(/\s+/).map((s) => s.trim()).filter(Boolean);
      await api('/api/keys/me', { key: settingsKey, method: 'PATCH', body: { requireSignature: $('#set-require').checked, allowedOrigins: origins } });
      $('#settings-done').textContent = '保存しました。';
      $('#settings-done').hidden = false;
    } catch (ex) {
      showError(err, ex.message);
    }
  });
  $('#rotate-secret').addEventListener('click', async () => {
    const err = $('#settings-error');
    showError(err, '');
    if (!confirm('secret を再発行します。今の secret で作った署名付き URL はすぐに使えなくなります。続けますか？')) return;
    try {
      const j = await api('/api/keys/me/rotate-secret', { key: settingsKey, method: 'POST' });
      $('#rotated-secret').textContent = j.secret;
      $('#rotated-box').hidden = false;
    } catch (ex) {
      showError(err, ex.message);
    }
  });
})();
