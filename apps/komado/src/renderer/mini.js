'use strict';
// 小窓: クリックで開始/一時停止、ドラッグで移動、右クリックでメニュー。
const $ = (id) => document.getElementById(id);
const disc = $('disc');
let longEvery = 4;

const LABEL = { focus: '集中', short: '休憩', long: '長い休憩' };

function renderTimer(t) {
  disc.className = `${t.status} ${t.phase}`;
  let label = t.mode === 'stopwatch' && t.phase === 'focus' ? '計測' : LABEL[t.phase];
  if (t.status === 'paused') label = '一時停止';
  if (t.status === 'idle') label = t.phase === 'focus' ? 'クリックで開始' : `${LABEL[t.phase]}を始める`;
  $('label').textContent = label;
  $('clock').textContent = t.clock;
  const p = t.durationMs ? t.progress : (t.elapsedMs % 3_600_000) / 3_600_000;
  $('arc').setAttribute('stroke-dashoffset', String(100 - p * 100));
  $('hint').textContent = t.status === 'running' ? 'Ⅱ' : '▶';
  const dots = $('dots');
  if (t.mode === 'pomodoro') {
    const done = t.phase === 'focus' ? t.cycle : t.phase === 'long' ? longEvery : t.cycle;
    dots.innerHTML = Array.from({ length: longEvery }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('');
  } else {
    dots.innerHTML = '';
  }
  document.title = `Komado ${t.clock}`;
}

function render(s) {
  longEvery = s.longEvery;
  document.documentElement.dataset.theme = s.theme === 'system' ? '' : s.theme;
  document.documentElement.style.setProperty('--size', `${s.size}px`);
  document.documentElement.style.setProperty('--opacity', String(s.opacity));
  document.body.classList.toggle('small', s.size < 130);
  $('task').textContent = s.task;
  disc.title = s.task ? `${s.task}\nクリック: 開始/一時停止　右クリック: メニュー` : 'クリック: 開始/一時停止　右クリック: メニュー';
  if (s.color) disc.style.setProperty('--focus', s.color);
  else disc.style.removeProperty('--focus');
  renderTimer(s.timer);
}

// ドラッグで移動。ほとんど動かさずに離したらクリック（開始/一時停止）
let drag = null;
disc.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  drag = { x: e.screenX, y: e.screenY, moved: false };
  try { disc.setPointerCapture(e.pointerId); } catch { /* 合成イベントなど */ }
  window.mini.dragStart();
});
disc.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.screenX - drag.x, dy = e.screenY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true;
  window.mini.drag(dx, dy);
});
disc.addEventListener('pointerup', () => {
  if (!drag) return;
  const moved = drag.moved;
  drag = null;
  if (moved) window.mini.dragEnd();
  else window.mini.toggle();
});
disc.addEventListener('contextmenu', (e) => { e.preventDefault(); window.mini.menu(); });
disc.addEventListener('dblclick', (e) => e.preventDefault());
disc.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); window.mini.toggle(); }
  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); window.mini.menu(); }
});

window.mini.onState(render);
window.mini.onTick((s) => renderTimer(s.timer));
window.mini.getState().then(render);
