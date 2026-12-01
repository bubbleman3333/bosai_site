'use strict';
// 切り抜き・注釈（枠・矢印・ぼかし）の編集画面。元の画像は変えず、新しい PNG を作る。
// ShotEditor.open(id) → Promise<{ action: 'save' | 'copy' | 'cancel', dataUrl? }>
(function () {
  const $ = (s) => document.querySelector(s);
  const HINTS = {
    crop: 'ドラッグで残す範囲を選びます。もう一度ドラッグすると選び直せます。',
    rect: 'ドラッグで枠を描きます。',
    arrow: 'ドラッグした向きに矢印を描きます（終わりの側に矢じり）。',
    blur: 'ドラッグした範囲をモザイクでぼかします（名前・メールアドレス・番号などを隠す）。',
  };

  let img = null;
  let tool = 'rect';
  let color = '#E5484D';
  let shapes = [];
  let crop = null;
  let undoStack = [];
  let redoStack = [];
  let drag = null;
  let resolver = null;

  const canvas = () => $('#ed-canvas');
  const lineWidth = () => Math.max(3, Math.round(Math.min(img.naturalWidth, img.naturalHeight) / 160));
  const snapshot = () => JSON.stringify({ shapes, crop });
  const restore = (s) => { const o = JSON.parse(s); shapes = o.shapes; crop = o.crop; };

  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 100) undoStack.shift();
    redoStack = [];
  }

  function norm(r) {
    return { x: Math.min(r.x1, r.x2), y: Math.min(r.y1, r.y2), w: Math.abs(r.x2 - r.x1), h: Math.abs(r.y2 - r.y1) };
  }

  function drawMosaic(ctx, r) {
    const { x, y, w, h } = norm(r);
    if (w < 2 || h < 2) return;
    const cell = Math.max(6, Math.round(Math.min(img.naturalWidth, img.naturalHeight) / 60));
    const sw = Math.max(1, Math.ceil(w / cell)), sh = Math.max(1, Math.ceil(h / cell));
    const small = document.createElement('canvas');
    small.width = sw; small.height = sh;
    const sc = small.getContext('2d');
    sc.drawImage(img, x, y, w, h, 0, 0, sw, sh);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function drawShape(ctx, s) {
    if (s.type === 'blur') return drawMosaic(ctx, s);
    const lw = lineWidth();
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (s.type === 'rect') {
      const { x, y, w, h } = norm(s);
      ctx.strokeRect(x, y, w, h);
    } else if (s.type === 'arrow') {
      const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      const head = lw * 4.5;
      const bx = s.x2 - Math.cos(ang) * head * 0.8, by = s.y2 - Math.sin(ang) * head * 0.8;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(bx, by); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.x2, s.y2);
      ctx.lineTo(s.x2 - head * Math.cos(ang - 0.45), s.y2 - head * Math.sin(ang - 0.45));
      ctx.lineTo(s.x2 - head * Math.cos(ang + 0.45), s.y2 - head * Math.sin(ang + 0.45));
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // 画像 + 注釈（ぼかしを先に、枠・矢印を上に）
  function paint(ctx, list) {
    ctx.drawImage(img, 0, 0);
    for (const s of list) if (s.type === 'blur') drawShape(ctx, s);
    for (const s of list) if (s.type !== 'blur') drawShape(ctx, s);
  }

  function render() {
    const c = canvas();
    const ctx = c.getContext('2d');
    const live = drag && drag.shape ? [...shapes, drag.shape] : shapes;
    paint(ctx, live);
    const cr = drag && drag.crop ? norm(drag.crop) : crop;
    if (cr && cr.w > 1 && cr.h > 1) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.beginPath();
      ctx.rect(0, 0, c.width, c.height);
      ctx.rect(cr.x, cr.y, cr.w, cr.h);
      ctx.fill('evenodd');
      ctx.setLineDash([lineWidth() * 2, lineWidth() * 1.5]);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(1, lineWidth() / 2);
      ctx.strokeRect(cr.x, cr.y, cr.w, cr.h);
      ctx.restore();
    }
    $('#ed-undo').disabled = !undoStack.length;
    $('#ed-redo').disabled = !redoStack.length;
  }

  function exportPng() {
    const out = document.createElement('canvas');
    const full = document.createElement('canvas');
    full.width = img.naturalWidth; full.height = img.naturalHeight;
    paint(full.getContext('2d'), shapes);
    const r = crop && crop.w > 1 && crop.h > 1 ? crop : { x: 0, y: 0, w: full.width, h: full.height };
    out.width = Math.round(r.w); out.height = Math.round(r.h);
    out.getContext('2d').drawImage(full, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  function point(e) {
    const c = canvas();
    const b = c.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * c.width;
    const y = ((e.clientY - b.top) / b.height) * c.height;
    return { x: Math.max(0, Math.min(c.width, x)), y: Math.max(0, Math.min(c.height, y)) };
  }

  function onDown(e) {
    if (e.button !== 0) return;
    const p = point(e);
    canvas().setPointerCapture?.(e.pointerId);
    if (tool === 'crop') drag = { crop: { x1: p.x, y1: p.y, x2: p.x, y2: p.y } };
    else drag = { shape: { type: tool, color, x1: p.x, y1: p.y, x2: p.x, y2: p.y } };
    render();
  }
  function onMove(e) {
    if (!drag) return;
    const p = point(e);
    const t = drag.crop || drag.shape;
    t.x2 = p.x; t.y2 = p.y;
    render();
  }
  function onUp() {
    if (!drag) return;
    const d = drag;
    drag = null;
    const t = d.crop || d.shape;
    const big = Math.hypot(t.x2 - t.x1, t.y2 - t.y1) > 4;
    if (big) {
      pushUndo();
      if (d.crop) crop = norm(d.crop);
      else shapes.push(d.shape);
    }
    render();
  }

  function setTool(t) {
    tool = t;
    for (const b of document.querySelectorAll('#editor .tool')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
    $('#ed-hint').textContent = HINTS[t];
  }
  function setColor(c) {
    color = c;
    for (const b of document.querySelectorAll('#editor .swatch')) b.setAttribute('aria-pressed', String(b.dataset.color === c));
  }
  function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); render(); }
  function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); render(); }

  // 小さな画像は拡大し、大きな画像は縮めて、作業場いっぱいに見せる
  function fit() {
    if (!img || $('#editor').hidden) return;
    const st = $('#ed-stage');
    const scale = Math.min((st.clientWidth - 32) / img.naturalWidth, (st.clientHeight - 32) / img.naturalHeight, 2.5);
    canvas().style.width = `${Math.max(1, Math.floor(img.naturalWidth * scale))}px`;
    canvas().style.height = `${Math.max(1, Math.floor(img.naturalHeight * scale))}px`;
  }

  function close(result) {
    $('#editor').hidden = true;
    document.removeEventListener('keydown', onKey, true);
    if (img?.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    const r = resolver;
    resolver = null;
    r?.(result);
  }

  function onKey(e) {
    if ($('#editor').hidden) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    let handled = true;
    if (e.key === 'Escape') close({ action: 'cancel' });
    else if (mod && k === 'z' && e.shiftKey) redo();
    else if (mod && (k === 'z')) undo();
    else if (mod && k === 'y') redo();
    else if (mod && k === 's') close({ action: 'save', dataUrl: exportPng() });
    else if (!mod && k === 'k') setTool('crop');
    else if (!mod && k === 'r') setTool('rect');
    else if (!mod && k === 'a') setTool('arrow');
    else if (!mod && k === 'b') setTool('blur');
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }

  let bound = false;
  function bindOnce() {
    if (bound) return;
    bound = true;
    const c = canvas();
    c.addEventListener('pointerdown', onDown);
    c.addEventListener('pointermove', onMove);
    c.addEventListener('pointerup', onUp);
    c.addEventListener('pointercancel', onUp);
    for (const b of document.querySelectorAll('#editor .tool')) b.addEventListener('click', () => setTool(b.dataset.tool));
    for (const b of document.querySelectorAll('#editor .swatch')) { b.style.background = b.dataset.color; b.addEventListener('click', () => setColor(b.dataset.color)); }
    $('#ed-undo').addEventListener('click', undo);
    $('#ed-redo').addEventListener('click', redo);
    $('#ed-cancel').addEventListener('click', () => close({ action: 'cancel' }));
    $('#ed-save').addEventListener('click', () => close({ action: 'save', dataUrl: exportPng() }));
    $('#ed-copy').addEventListener('click', () => close({ action: 'copy', dataUrl: exportPng() }));
    window.addEventListener('resize', fit);
  }

  async function open(id) {
    bindOnce();
    // 別スキームの画像をそのまま canvas に描くと書き出せないので、blob にしてから読む
    const res = await fetch(`shotdana://full/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error('画像を読み込めませんでした');
    const url = URL.createObjectURL(await res.blob());
    img = new Image();
    await new Promise((ok, ng) => { img.onload = ok; img.onerror = ng; img.src = url; });
    const c = canvas();
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    shapes = []; crop = null; undoStack = []; redoStack = []; drag = null;
    setTool('rect');
    setColor('#E5484D');
    $('#editor').hidden = false;
    fit();
    render();
    document.addEventListener('keydown', onKey, true);
    $('#ed-save').focus();
    return new Promise((r) => { resolver = r; });
  }

  window.ShotEditor = { open, isOpen: () => !$('#editor').hidden };
})();
