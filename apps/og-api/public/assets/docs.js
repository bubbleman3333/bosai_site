// ドキュメントのパラメータ表・テンプレ表を /api/templates から描画する（二重管理しない）
(async () => {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // 例の URL を実際のオリジンに置き換える
  document.querySelectorAll('pre code, code.origin').forEach((el) => {
    el.innerHTML = el.innerHTML.replaceAll('http://localhost:8787', esc(location.origin));
  });
  try {
    const j = await (await fetch('/api/templates')).json();
    document.getElementById('param-rows').innerHTML = j.params
      .map((p) => {
        const parts = [];
        if (p.values) parts.push(p.values.map((v) => `<code>${esc(v)}</code>`).join(' | '));
        if (p.max) parts.push(`〜${p.max} 文字`);
        parts.push(esc(p.desc));
        return `<tr><td><code>${esc(p.name)}</code></td><td>${p.required ? '✔' : '–'}</td><td>${p.default ? `<code>${esc(p.default)}</code>` : '–'}</td><td>${parts.join('。')}</td></tr>`;
      })
      .join('');
    document.getElementById('template-rows').innerHTML = j.templates
      .map(
        (t) =>
          `<tr><td><code>${esc(t.id)}</code></td><td>${esc(t.name)}<br><small>${esc(t.description)}</small></td><td>${esc(t.defaults.theme)} / ${esc(t.defaults.font)} / ${esc(t.defaults.align)} / <code>${esc(t.defaults.accent)}</code></td><td>${t.supports.map((s) => `<code>${esc(s)}</code>`).join(' ')}</td></tr>`,
      )
      .join('');
  } catch {
    document.getElementById('param-rows').innerHTML = '<tr><td colspan="4">読み込みに失敗しました。</td></tr>';
  }
})();
