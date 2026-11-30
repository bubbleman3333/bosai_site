// Kumihan OG — LP の動き（ビルド不要の素の JS）
(() => {
  'use strict';
  const $ = (sel) => document.querySelector(sel);
  const origin = location.origin;

  const form = $('#demo-form');
  const preview = $('#preview');
  const frame = $('#preview-frame');
  const meta = $('#preview-meta');
  const errBox = $('#preview-error');
  const urlOut = $('#url-out');
  const metaOut = $('#meta-out');
  const accentOn = $('#f-accent-on');
  const accent = $('#f-accent');

  let templates = [];
  let timer = 0;
  let seq = 0;
  let lastObjectUrl = '';

  function params() {
    const fd = new FormData(form);
    const p = new URLSearchParams();
    for (const name of ['template', 'title', 'subtitle', 'site', 'author', 'date', 'tag', 'theme', 'font']) {
      const v = String(fd.get(name) ?? '').trim();
      if (v && !(name === 'template' && v === 'blog')) p.set(name, v);
    }
    if (accentOn.checked) p.set('accent', accent.value.replace('#', ''));
    return p;
  }

  function apiUrl(p) {
    return `${origin}/api/og?${p.toString()}`;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }

  async function update() {
    const p = params();
    const url = apiUrl(p);
    urlOut.textContent = url;
    metaOut.textContent = `<meta property="og:image" content="${escapeHtml(url)}">\n<meta name="twitter:card" content="summary_large_image">`;
    const my = ++seq;
    frame.classList.add('loading');
    try {
      const t0 = performance.now();
      const res = await fetch(url);
      if (my !== seq) return;
      if (!res.ok) {
        let msg = `エラー（HTTP ${res.status}）`;
        try {
          const j = await res.json();
          msg = j.error?.message ?? msg;
        } catch {}
        errBox.textContent = msg;
        errBox.classList.add('show');
        return;
      }
      const blob = await res.blob();
      if (my !== seq) return;
      if (lastObjectUrl) URL.revokeObjectURL(lastObjectUrl);
      lastObjectUrl = URL.createObjectURL(blob);
      preview.src = lastObjectUrl;
      errBox.classList.remove('show');
      const fs = res.headers.get('x-og-font-size');
      const ms = res.headers.get('x-og-render-ms');
      const cache = res.headers.get('x-og-cache');
      const rem = res.headers.get('x-ratelimit-remaining');
      meta.innerHTML = [
        `font-size <b>${fs}px</b>`,
        `render <b>${ms}ms</b>`,
        `cache <b>${cache}</b>`,
        `total <b>${Math.round(performance.now() - t0)}ms</b>`,
        rem !== null ? `本日のデモ残り <b>${rem}</b>` : '',
      ]
        .filter(Boolean)
        .join('<span aria-hidden="true">·</span>');
    } catch (e) {
      if (my !== seq) return;
      errBox.textContent = '通信に失敗しました。サーバが起動しているか確認してください。';
      errBox.classList.add('show');
    } finally {
      if (my === seq) frame.classList.remove('loading');
    }
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(update, 300);
  }

  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', (e) => e.preventDefault());
  accentOn.addEventListener('change', () => {
    accent.disabled = !accentOn.checked;
  });

  // コピー
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = document.getElementById(btn.dataset.copy).textContent;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      const old = btn.textContent;
      btn.textContent = 'コピーしました';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = old;
        btn.classList.remove('copied');
      }, 1500);
    });
  });

  // ヒーローの URL 表示
  const heroImg = $('#hero-img');
  const heroText = $('#hero-url-text');
  if (heroImg && heroText) {
    const u = new URL(heroImg.getAttribute('src'), origin);
    const parts = [...u.searchParams.entries()].map(
      ([k, v]) => `<span class="k">${escapeHtml(k)}</span>=<span class="v">${escapeHtml(v)}</span>`,
    );
    heroText.innerHTML = `curl '${escapeHtml(origin)}/api/og?${parts.join('&amp;')}'`;
  }

  // 組版の比較
  const cmpTitle = '日本語の文字組みは、禁則処理や文節単位の改行、行のバランス調整など気を配るべき点が多い。「Next.js」や「2026年」も途中で切りたくない。この長いタイトルでも枠に収まるでしょうか？';
  const cmp = new URLSearchParams({ title: cmpTitle, site: 'kumihan.dev', tag: '比較' });
  $('#cmp-good').src = `/api/og?${cmp}`;
  cmp.set('_naive', '1');
  $('#cmp-naive').src = `/api/og?${cmp}`;

  // テンプレ一覧（/api/templates から描画）
  async function loadTemplates() {
    const sel = $('#f-template');
    const list = $('#template-list');
    try {
      const j = await (await fetch('/api/templates')).json();
      templates = j.templates;
    } catch {
      templates = [{ id: 'blog', name: 'ブログ', description: '' }];
    }
    sel.innerHTML = templates.map((t) => `<option value="${t.id}">${escapeHtml(t.name)}（${t.id}）</option>`).join('');
    list.innerHTML = templates
      .map((t) => {
        const q = new URLSearchParams({
          template: t.id,
          title: 'Next.js 15 と React で作る、日本語に強いブログの OGP 画像',
          subtitle: '禁則処理と自動縮小を URL ひとつで。',
          site: 'kumihan.dev',
          author: '山田 太郎',
          date: '2026-11-30',
          tag: '組版',
        });
        return `<button type="button" class="tpl" data-template="${t.id}">
          <img loading="lazy" width="1200" height="630" src="/api/og?${q}" alt="${escapeHtml(t.name)}テンプレートの例">
          <span><b>${escapeHtml(t.name)}</b><code>template=${t.id}</code><br>${escapeHtml(t.description)}</span>
        </button>`;
      })
      .join('');
    list.querySelectorAll('.tpl').forEach((b) =>
      b.addEventListener('click', () => {
        sel.value = b.dataset.template;
        $('#demo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        update();
        $('#f-title').focus({ preventScroll: true });
      }),
    );
    update();
  }
  loadTemplates();

  // 事前登録
  const dlg = $('#waitlist-dialog');
  const wlForm = $('#waitlist-form');
  const wlErr = $('#wl-error');
  const wlOk = $('#wl-success');
  const wlSubmit = $('#wl-submit');
  const PLAN_NAMES = { hobby: 'Hobby', pro: 'Pro', business: 'Business' };
  document.querySelectorAll('[data-waitlist]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const plan = btn.dataset.waitlist;
      $('#wl-plan').value = plan;
      $('#wl-plan-name').textContent = PLAN_NAMES[plan];
      wlErr.classList.remove('show');
      wlOk.hidden = true;
      wlSubmit.hidden = false;
      $('#wl-email').disabled = false;
      dlg.showModal();
      $('#wl-email').focus();
    }),
  );
  $('#wl-cancel').addEventListener('click', () => dlg.close());
  wlForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#wl-email').value.trim();
    const plan = $('#wl-plan').value;
    wlSubmit.disabled = true;
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, plan }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error?.message ?? '登録に失敗しました。');
      wlErr.classList.remove('show');
      wlOk.hidden = false;
      wlSubmit.hidden = true;
      $('#wl-email').disabled = true;
    } catch (err) {
      wlErr.textContent = err.message;
      wlErr.classList.add('show');
    } finally {
      wlSubmit.disabled = false;
    }
  });
})();
