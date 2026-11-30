// ドキュメントのパラメータ表・テンプレ表を /api/templates から描画する（二重管理しない）
(async () => {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // 例の URL を実際のオリジンに置き換える
  document.querySelectorAll('pre code, code.origin').forEach((el) => {
    el.innerHTML = el.innerHTML.replaceAll('http://localhost:8787', esc(location.origin));
  });
  // 横スクロールする表はキーボードでも操作できるように
  document.querySelectorAll('.table-wrap').forEach((w, i) => {
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', w.closest('article')?.querySelectorAll('h2')[0] ? `表 ${i + 1}` : '表');
  });
  // コードブロックにコピーボタン
  document.querySelectorAll('article pre').forEach((pre, i) => {
    // 横スクロールする領域はキーボードでもスクロールできるように
    pre.tabIndex = 0;
    const wrap = document.createElement('div');
    wrap.className = 'code-copy';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-small';
    btn.textContent = 'コピー';
    btn.setAttribute('aria-label', `コード例 ${i + 1} をコピー`);
    btn.addEventListener('click', async () => {
      const text = pre.textContent;
      try {
        await navigator.clipboard.writeText(text);
      } catch {}
      btn.textContent = 'コピーしました';
      setTimeout(() => (btn.textContent = 'コピー'), 1500);
    });
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(btn);
    wrap.appendChild(pre);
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
    const pj = await (await fetch('/api/plans')).json();
    const ps = pj.plans;
    const num = (n) => (n === null ? '–' : n.toLocaleString('ja-JP'));
    document.getElementById('plan-head').innerHTML = `<tr><th>項目</th>${ps.map((p) => `<th>${esc(p.name)}</th>`).join('')}</tr>`;
    const row = (label, f) => `<tr><th scope="row">${label}</th>${ps.map((p) => `<td>${f(p)}</td>`).join('')}</tr>`;
    const rows = [
      row('月額（税込）', (p) => (p.priceJpy === null ? '–' : `¥${num(p.priceJpy)}`)),
      row('枚数', (p) => (p.monthly !== null ? `${num(p.monthly)} / 月` : `${num(p.daily)} / 日`)),
      row('分間レート', (p) => `${p.perMinute}`),
      row('透かし', (p) => (p.watermark ? 'あり' : 'なし')),
      ...Object.entries(pj.features).map(([k, f]) =>
        row(esc(f.label) + (f.implemented ? '' : '（近日）'), (p) => (p.features[k] ? (f.implemented ? '✔' : '近日') : '–')),
      ),
    ];
    document.getElementById('plan-rows').innerHTML = rows.join('');
    document.getElementById('plan-notes').innerHTML = pj.notes.map((n) => `<li>${esc(n)}</li>`).join('');
  } catch {
    document.getElementById('param-rows').innerHTML = '<tr><td colspan="4">読み込みに失敗しました。</td></tr>';
  }
})();
