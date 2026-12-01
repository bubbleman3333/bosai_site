'use strict';
// Komado のメイン画面。状態は main プロセスが持ち、ここは表示と操作だけ。
const api = window.komado;
const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let S = null; // 最新の状態
let tab = 'timer';
let statsView = 'week';
let statsAnchor = null;
let projectFilter = 'all';
let capturing = null;
let guideStep = 0;
let soundWanted = 'none';

const LABEL = { focus: '集中', short: '休憩', long: '長い休憩' };
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

function fmtDur(ms) {
  const totalMin = Math.round(ms / 60_000);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  if (!h) return `${m}分`;
  return m ? `${h}時間${m}分` : `${h}時間`;
}
const fmtMoney = (n) => `${Math.round(n).toLocaleString('ja-JP')}${S?.settings.currency || '円'}`;
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const mdw = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`; };
const isoDate = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 3200);
}

// ---------- タブ ----------
function showTab(name) {
  tab = name;
  for (const b of $$('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  for (const p of $$('.panel')) p.hidden = p.id !== `panel-${name}`;
  if (name === 'stats') loadStats();
}

// ---------- 描画 ----------
function render() {
  if (!S) return;
  const s = S.settings;
  document.documentElement.dataset.theme = s.theme === 'system' ? '' : s.theme;
  $('pro-badge').hidden = !S.pro;
  $('version').textContent = `v${S.version}`;
  renderToday();
  renderTimer(S.timer);
  renderTaskSelect();
  renderTasks();
  renderProjects();
  renderSettings();
  renderLicense();
  $('toggle-mini').textContent = s.miniVisible ? '小窓を隠す' : '小窓を出す';
  syncSound();
}

function renderToday() {
  const g = S.today.goal;
  $('today-total').textContent = fmtDur(S.today.ms);
  $('today-goal').textContent = g.goalMin ? `目標 ${fmtDur(g.goalMin * 60_000)}` : '目標なし';
  $('today-rate').textContent = g.goalMin ? `${g.rate}%` : '';
  $('today-goal-bar').style.width = `${Math.min(100, g.rate)}%`;
  $('today-streak').textContent = `${S.today.streak.current}日`;
}

function renderTimer(t) {
  const dial = $('dial');
  dial.className = `dial ${t.status} ${t.phase}`;
  let label = t.mode === 'stopwatch' && t.phase === 'focus' ? 'カウントアップ' : LABEL[t.phase];
  if (t.status === 'paused') label += '（一時停止中）';
  if (t.status === 'idle' && t.phase !== 'focus') label += 'の準備ができました';
  $('phase-label').textContent = label;
  $('clock').textContent = t.clock;
  const p = t.durationMs ? t.progress : (t.elapsedMs % 3_600_000) / 3_600_000;
  $('dial-arc').setAttribute('stroke-dashoffset', String(t.status === 'idle' ? 100 : 100 - p * 100));
  const btn = $('btn-toggle');
  btn.textContent = t.status === 'running' ? '一時停止' : t.status === 'paused' ? '再開' : t.phase === 'focus' ? '開始' : '休憩を始める';
  $('btn-stop').disabled = t.status === 'idle';
  $('btn-skip').disabled = t.status === 'idle' && t.phase === 'focus';
  $('btn-skip').title = t.phase === 'focus' ? (t.mode === 'pomodoro' ? '集中を終えて休憩へ（K）' : '止めて記録（K）') : '休憩を飛ばす（K）';
  const longEvery = S?.settings.longEvery || 4;
  const done = t.phase === 'long' ? longEvery : t.cycle;
  $('cycle-dots').innerHTML = t.mode === 'pomodoro' ? Array.from({ length: longEvery }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('') : '';
  for (const b of $$('.modes button')) b.setAttribute('aria-checked', String(b.dataset.mode === t.mode));
  $('free-min-row').hidden = t.mode !== 'free';
  const brk = t.phase !== 'focus';
  $('break-card').hidden = !(brk && S?.settings.stretch);
  if (S) { $('stretch-title').textContent = S.stretch.title; $('stretch-body').textContent = S.stretch.body; }
  $('timer-hint').textContent = t.status === 'running' ? 'Space で一時停止・X で止める・K で次へ' : 'Space で開始';
  document.title = t.status === 'idle' ? 'Komado' : `${t.clock} ${LABEL[t.phase]} — Komado`;
  if (S) S.timer = t;
  syncSound();
}

function projectOf(id) { return S.projects.find((p) => p.id === id); }

function taskOptions(selected, { includeNone = true, includeDone = false } = {}) {
  const tasks = S.tasks.filter((t) => includeDone || !t.done || t.id === selected);
  const groups = new Map();
  for (const t of tasks) {
    const key = t.projectId || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  let html = includeNone ? `<option value="">（タスクを選ばずに測る）</option>` : '';
  for (const [pid, list] of groups) {
    const p = projectOf(pid);
    html += `<optgroup label="${esc(p ? p.name : 'プロジェクトなし')}">`;
    for (const t of list) html += `<option value="${esc(t.id)}" ${t.id === selected ? 'selected' : ''}>${esc(t.title)}${t.estimateMin ? `（見積 ${t.estimateMin}分）` : ''}</option>`;
    html += '</optgroup>';
  }
  return html;
}

function renderTaskSelect() {
  const sel = $('task-select');
  if (document.activeElement !== sel) sel.innerHTML = taskOptions(S.currentTaskId);
  const t = S.tasks.find((x) => x.id === S.currentTaskId);
  const info = $('current-task-info');
  if (!t) { info.textContent = 'タスクを選ぶと、時間がタスクとプロジェクトに記録されます。'; return; }
  const p = projectOf(t.projectId);
  const pct = t.estimateMin ? Math.min(100, Math.round((t.actualMs / (t.estimateMin * 60_000)) * 100)) : 0;
  info.innerHTML = `<span class="dot" style="background:${esc(p?.color || '#9aa3ad')}"></span> ${esc(p?.name || 'プロジェクトなし')}・実績 ${fmtDur(t.actualMs)}${t.estimateMin ? ` / 見積 ${fmtDur(t.estimateMin * 60_000)}` : ''}${t.estimateMin ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}${t.notes ? `<div class="muted small">${esc(t.notes.split('\n')[0])}</div>` : ''}`;
}

function projectSelect(sel, selected) {
  sel.innerHTML = `<option value="">プロジェクトなし</option>` + S.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === selected ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
}

function renderTasks() {
  const tp = $('task-project');
  const prev = tp.value || (projectFilter !== 'all' ? projectFilter : S.projects[0]?.id || '');
  if (document.activeElement !== tp) projectSelect(tp, prev);
  // 絞り込み
  const f = $('project-filter');
  f.innerHTML = [`<button role="radio" data-pf="all" aria-checked="${projectFilter === 'all'}">すべて</button>`]
    .concat(S.projects.map((p) => `<button role="radio" data-pf="${esc(p.id)}" aria-checked="${projectFilter === p.id}"><span class="dot" style="background:${esc(p.color)}"></span> ${esc(p.name)}</button>`)).join('');
  const showDone = $('show-done').checked;
  const list = S.tasks.filter((t) => (showDone || !t.done) && (projectFilter === 'all' || t.projectId === projectFilter));
  const ul = $('task-list');
  const focusedId = document.activeElement?.closest?.('.task')?.dataset.id;
  ul.innerHTML = list.map((t) => {
    const p = projectOf(t.projectId);
    const ratio = t.estimateMin ? t.actualMs / (t.estimateMin * 60_000) : 0;
    return `<li class="task ${t.done ? 'done' : ''} ${t.id === S.currentTaskId ? 'current' : ''}" tabindex="0" data-id="${esc(t.id)}" aria-label="${esc(t.title)}">
      <input type="checkbox" class="t-done" ${t.done ? 'checked' : ''} aria-label="完了" tabindex="-1">
      <span class="dot" style="background:${esc(p?.color || '#9aa3ad')}"></span>
      <span class="t-title">${esc(t.title)}<span class="t-sub">${esc(p?.name || 'プロジェクトなし')}${t.notes ? '・📝 ' + esc(t.notes.split('\n')[0].slice(0, 40)) : ''}</span></span>
      <span class="t-time">${fmtDur(t.actualMs)}${t.estimateMin ? ` / ${fmtDur(t.estimateMin * 60_000)}` : ''}${t.estimateMin ? `<div class="bar"><i class="${ratio > 1 ? 'over' : ''}" style="width:${Math.min(100, ratio * 100)}%"></i></div>` : ''}</span>
      <span class="t-actions">
        <button class="play" data-act="start" title="このタスクで開始（Enter）" aria-label="このタスクで開始" tabindex="-1">▶</button>
        <button data-act="edit" title="編集（E）" aria-label="編集" tabindex="-1">✎</button>
        <button data-act="remove" title="削除（Delete）" aria-label="削除" tabindex="-1">🗑</button>
      </span>
    </li>`;
  }).join('');
  $('task-empty').hidden = list.length > 0;
  if (focusedId) ul.querySelector(`.task[data-id="${CSS.escape(focusedId)}"]`)?.focus();
  $('manual-task').innerHTML = taskOptions('', { includeDone: true }).replace('（タスクを選ばずに測る）', 'タスクなし');
}

function renderProjects() {
  const limit = S.limits.projects;
  $('project-limit').textContent = limit ? `（無料版は ${limit} つまで・今 ${S.projects.length} つ）` : '';
  const ul = $('project-list');
  if (ul.contains(document.activeElement)) return; // 入力中は描き直さない
  ul.innerHTML = S.projects.map((p) => `<li class="project" data-id="${esc(p.id)}">
    <input type="color" value="${esc(p.color)}" data-pfield="color" aria-label="${esc(p.name)} の色">
    <input value="${esc(p.name)}" data-pfield="name" aria-label="プロジェクト名">
    <input type="number" min="0" step="100" value="${p.rate || ''}" placeholder="時給" data-pfield="rate" aria-label="${esc(p.name)} の時給">
    <span class="muted small">${p.rate ? `${fmtMoney(p.rate)}/時` : ''}</span>
    <button class="ghost small-btn" data-premove="${esc(p.id)}">削除</button>
  </li>`).join('');
}

function renderSettings() {
  const s = S.settings;
  for (const el of $$('[data-setting]')) {
    if (el === document.activeElement) continue;
    const k = el.dataset.setting;
    const v = k === 'goalHours' ? s.goalMin / 60 : s[k];
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
  }
  $('mini-size-out').textContent = `${s.miniSize}px`;
  $('mini-opacity-out').textContent = `${Math.round(s.miniOpacity * 100)}%`;
  $('dim-out').textContent = `${Math.round(s.dimLevel * 100)}%`;
  const showAccel = (a) => a.replace('CommandOrControl', S.platform === 'darwin' ? '⌘' : 'Ctrl').replace(/\+/g, ' + ');
  if (capturing !== 'shortcutToggle') $('sc-toggle').textContent = showAccel(s.shortcutToggle) + (S.shortcutStatus.toggle ? '' : '（登録できません）');
  if (capturing !== 'shortcutMini') $('sc-mini').textContent = showAccel(s.shortcutMini) + (S.shortcutStatus.mini ? '' : '（登録できません）');
  $('help-sc-toggle').textContent = showAccel(s.shortcutToggle);
  $('help-sc-mini').textContent = showAccel(s.shortcutMini);
  // タイマー画面の環境音
  for (const b of $$('.sounds button')) b.setAttribute('aria-checked', String(b.dataset.sound === s.sound));
  if (document.activeElement !== $('volume')) $('volume').value = String(s.soundVolume);
  $('sound-only-focus').checked = s.soundOnlyFocus;
  if (document.activeElement !== $('free-min')) $('free-min').value = String(s.customMin);
}

function renderLicense() {
  const box = $('license-area');
  if (box.contains(document.activeElement)) return;
  if (S.pro) {
    box.innerHTML = `<p class="small">✅ Pro 版を使っています${S.license.email ? `（${esc(S.license.email)}）` : ''}。キー: ${esc(S.license.key)}</p>
      <div class="row"><button class="ghost small-btn" id="lic-recheck">ライセンスを確認し直す</button><button class="ghost small-btn" id="lic-remove">このパソコンから外す</button></div>`;
  } else if (!S.licenseReady) {
    box.innerHTML = `<p class="small muted">Pro 版の販売は準備中です。もうしばらくお待ちください。</p>`;
  } else {
    box.innerHTML = `<div class="license-row"><input id="lic-key" placeholder="ライセンスキー（XXXXXXXX-XXXXXXXX-…）" aria-label="ライセンスキー"><button class="primary small-btn" id="lic-activate">有効にする</button></div>
      ${S.purchaseReady ? '<button class="link" id="lic-buy">Pro 版を購入する</button>' : ''}
      ${S.license.status === 'invalid' ? `<p class="error">${esc(S.license.message || 'ライセンスが無効になりました')}</p>` : ''}`;
  }
}

// ---------- 環境音 ----------
function syncSound() {
  if (!S || !window.komadoAudio) return;
  const s = S.settings;
  const t = S.timer;
  const active = !s.soundOnlyFocus || (t.status === 'running' && t.phase === 'focus');
  soundWanted = active ? s.sound : 'none';
  window.komadoAudio.setVolume(s.soundVolume);
  window.komadoAudio.play(soundWanted);
}

// ---------- 記録 ----------
let lastStats = null;
let statsSeq = 0;
async function loadStats() {
  const seq = ++statsSeq;
  const st = await api.getStats({ view: statsView, anchor: statsAnchor ?? S?.now });
  if (seq !== statsSeq) return; // 古い応答は捨てる
  lastStats = st;
  renderStats(st);
}

function rangeLabel(st) {
  if (st.view === 'day') return mdw(st.from);
  if (st.view === 'week') return `${mdw(st.from)} 〜 ${mdw(st.to - 1)}`;
  const d = new Date(st.from);
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

function renderStats(st) {
  for (const b of $$('.seg button')) b.setAttribute('aria-checked', String(b.dataset.view === st.view));
  $('stats-range').textContent = rangeLabel(st);
  $('stats-next').disabled = st.to > st.now;
  $('stats-lock').hidden = !st.locked;
  $('st-total').textContent = fmtDur(st.total);
  $('st-count').textContent = `${st.sessionCount} 回`;
  const days = st.view === 'day' ? 1 : Math.max(1, Math.min(st.bars.filter((b) => !b.locked && b.from <= st.now).length, st.bars.length));
  $('st-avg').textContent = st.view === 'day' ? fmtDur(st.total) : fmtDur(st.total / days);
  $('st-avg-note').textContent = st.view === 'day' ? 'この日' : `${days} 日で割った値`;
  $('st-streak').textContent = `${st.streak.current}日`;
  $('st-best').textContent = `最長 ${st.streak.best}日${st.streak.today ? '・今日もできました' : ''}`;
  $('st-goal').textContent = st.goal.goalMin ? `${st.goal.rate}%` : '—';
  $('st-goal-note').textContent = st.goal.goalMin ? `${fmtDur(st.goal.todayMs)} / ${fmtDur(st.goalMin * 60_000)}・直近7日で${st.goal.achievedDays}日達成` : '設定で目標を決められます';
  renderBars(st);
  renderBreakdown(st);
  renderHeatmap(st);
  $('csv-pro').hidden = st.pro;
  $('csv-billing').disabled = !st.pro;
  $('csv-sessions').disabled = !st.pro;
  $('csv-msg').textContent = st.pro ? '' : 'CSV の書き出しは Pro 版の機能です。';
  $('st-list').innerHTML = st.list.length ? st.list.map((s) => `<li data-sid="${esc(s.id)}">
      <span class="dot" style="background:${esc(s.color)}"></span>
      <span class="muted">${mdw(s.end - s.durationMs)} ${hhmm(s.end - s.durationMs)}</span>
      <span>${esc(s.title)}${s.manual ? ' <span class="muted small">（手入力）</span>' : s.completed ? '' : ' <span class="muted small">（途中まで）</span>'}</span>
      <strong>${fmtDur(s.durationMs)}</strong>
      <button data-sremove="${esc(s.id)}" aria-label="この記録を消す" title="この記録を消す">✕</button>
    </li>`).join('') : '<li class="muted">この期間の記録はありません</li>';
  if (!$('manual-date').value) $('manual-date').value = isoDate(st.now);
}

function renderBars(st) {
  const W = 600, H = 200, padL = 34, padB = 20, padT = 10;
  const max = Math.max(st.view === 'day' ? 60 * 60_000 : (st.goalMin || 60) * 60_000 * 1.15, ...st.bars.map((b) => b.ms)) || 1;
  const n = st.bars.length;
  const bw = (W - padL - 6) / n;
  const y = (ms) => H - padB - ((H - padB - padT) * ms) / max;
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">`;
  // 目盛り（時間）
  const stepMs = st.view === 'day' ? 15 * 60_000 : max > 6 * 3_600_000 ? 2 * 3_600_000 : 3_600_000;
  for (let v = stepMs; v < max; v += stepMs) {
    svg += `<line class="grid" x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}"></line><text class="axis" x="${padL - 4}" y="${y(v) + 3}" text-anchor="end">${st.view === 'day' ? `${v / 60_000}分` : `${v / 3_600_000}h`}</text>`;
  }
  st.bars.forEach((b, i) => {
    const x = padL + i * bw + bw * 0.15;
    const h = Math.max(b.ms ? 1.5 : 0, H - padB - y(b.ms));
    const met = st.view !== 'day' && st.goalMin && b.ms >= st.goalMin * 60_000;
    svg += `<rect class="bar ${b.locked ? 'locked' : ''} ${met ? 'met' : ''}" x="${x}" y="${H - padB - h}" width="${bw * 0.7}" height="${h}" rx="2"><title>${esc(b.label)}: ${fmtDur(b.ms)}</title></rect>`;
    const show = st.view !== 'month' || i % 2 === 0 || n < 20;
    if (show) svg += `<text class="axis" x="${x + bw * 0.35}" y="${H - 6}" text-anchor="middle">${esc(b.label)}</text>`;
  });
  if (st.view !== 'day' && st.goalMin) svg += `<line class="goal" x1="${padL}" x2="${W}" y1="${y(st.goalMin * 60_000)}" y2="${y(st.goalMin * 60_000)}"></line>`;
  svg += '</svg>';
  const chart = $('chart-bars');
  chart.innerHTML = svg;
  chart.setAttribute('aria-label', st.bars.filter((b) => b.ms).map((b) => `${b.label} ${fmtDur(b.ms)}`).join('、') || '記録なし');
}

function renderBreakdown(st) {
  const max = Math.max(1, ...st.projects.map((p) => p.ms));
  $('st-projects').innerHTML = st.projects.length ? st.projects.map((p) => `<li>
      <span class="dot" style="background:${esc(p.color)}"></span><span>${esc(p.name)}</span>
      <span><strong>${fmtDur(p.ms)}</strong>${p.rate ? `<span class="amount">${fmtMoney(p.amount)}</span>` : ''}</span>
      <span class="meter"><i style="width:${(p.ms / max) * 100}%;background:${esc(p.color)}"></i></span>
    </li>`).join('') : '<li class="muted">記録はまだありません</li>';
  const tmax = Math.max(1, ...st.tasks.map((t) => t.ms));
  $('st-tasks').innerHTML = st.tasks.length ? st.tasks.slice(0, 12).map((t) => `<li>
      <span class="dot" style="background:${esc(t.color)}"></span><span>${esc(t.title)}</span>
      <span><strong>${fmtDur(t.ms)}</strong>${t.estimateMin ? `<span class="amount">見積 ${fmtDur(t.estimateMin * 60_000)}</span>` : ''}</span>
      <span class="meter"><i style="width:${(t.ms / tmax) * 100}%;background:${esc(t.color)}"></i></span>
    </li>`).join('') : '<li class="muted">記録はまだありません</li>';
}

function renderHeatmap(st) {
  const max = Math.max(1, ...st.heatmap.flat());
  const days = ['月', '火', '水', '木', '金', '土', '日'];
  let html = '<span></span>' + Array.from({ length: 24 }, (_, h) => `<span class="hlabel">${h % 3 === 0 ? h : ''}</span>`).join('');
  st.heatmap.forEach((row, d) => {
    html += `<span>${days[d]}</span>`;
    html += row.map((m, h) => `<span class="cell" title="${days[d]} ${h}時台: ${Math.round(m)}分" style="${m ? `background:rgba(var(--heat),${(0.18 + 0.82 * (m / max)).toFixed(2)})` : ''}"></span>`).join('');
  });
  $('heatmap').innerHTML = html;
  const top = st.heatmap.flatMap((row, d) => row.map((m, h) => ({ m, d, h }))).sort((a, b) => b.m - a.m)[0];
  $('heatmap').setAttribute('aria-label', top && top.m ? `いちばん集中した時間帯: ${days[top.d]}曜 ${top.h}時台` : '記録なし');
}

function shiftStats(dir) {
  const base = new Date(statsAnchor ?? S.now);
  if (statsView === 'day') base.setDate(base.getDate() + dir);
  else if (statsView === 'week') base.setDate(base.getDate() + dir * 7);
  else { base.setDate(1); base.setMonth(base.getMonth() + dir); }
  statsAnchor = base.getTime();
  loadStats();
}

// ---------- ガイド ----------
const GUIDE = [
  { art: '◴', title: 'Komado へようこそ', body: '画面の隅の小さな丸い窓（小窓）で、集中タイマーを動かしながら作業を記録するアプリです。記録はこのパソコンの中だけに保存されます。' },
  { art: '☰', title: 'やることを選んでスタート', body: 'タスクとプロジェクト（色分け）を作り、「今やること」を選んで開始。時間はタスクとプロジェクトに自動で積み上がります。' },
  { art: '●', title: '小窓はどこにでも', body: '小窓はドラッグで好きな場所へ。クリックで一時停止、右クリックで大きさ・透明度などのメニュー。どのアプリからでも Ctrl+Alt+Space（Mac は ⌘+Option+Space）で開始/停止できます。' },
  { art: '☕', title: '休憩もちゃんと', body: '25 分集中したら 5 分休憩。休憩のときは目や肩のストレッチを提案します。設定で画面を少し暗くしたり、雨やカフェの環境音を流したりもできます。' },
  { art: '▥', title: '記録を見返す', body: '日・週・月のグラフ、プロジェクト別の時間、集中しやすい時間帯、連続日数と目標の達成率。Pro 版なら時給をかけた請求用 CSV も作れます。' },
];
function openGuide() {
  guideStep = 0;
  renderGuide();
  $('guide').hidden = false;
  $('guide-next').focus();
}
function renderGuide() {
  const g = GUIDE[guideStep];
  $('guide-steps').innerHTML = `<div class="g-art" aria-hidden="true">${g.art}</div><h2 id="guide-title">${esc(g.title)}</h2><p>${esc(g.body)}</p>`;
  $('guide-pos').textContent = `${guideStep + 1} / ${GUIDE.length}`;
  $('guide-next').textContent = guideStep === GUIDE.length - 1 ? 'はじめる' : '次へ';
}
function closeGuide() {
  $('guide').hidden = true;
  api.updateSettings({ onboarded: true });
  $('btn-toggle').focus();
}

// ---------- タスクの編集 ----------
let editingId = null;
function openEditor(id) {
  const t = S.tasks.find((x) => x.id === id);
  if (!t) return;
  editingId = id;
  $('te-name').value = t.title;
  projectSelect($('te-project'), t.projectId);
  $('te-estimate').value = t.estimateMin || '';
  $('te-notes').value = t.notes || '';
  $('task-editor').hidden = false;
  $('te-name').focus();
}
function closeOverlays() {
  let closed = false;
  for (const id of ['help', 'task-editor']) if (!$(id).hidden) { $(id).hidden = true; closed = true; }
  if (!$('guide').hidden) { closeGuide(); closed = true; }
  return closed;
}

async function startTask(id) {
  await api.start({ taskId: id, phase: 'focus' });
  showTab('timer');
}

// ---------- ショートカットの変更 ----------
function accelFromEvent(e) {
  const keyMap = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc', '+': 'Plus' };
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (!mods.length || (mods.length === 1 && mods[0] === 'Shift')) return '';
  let key = keyMap[e.key] || (e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : /^F\d+$/.test(e.key) ? e.key : '');
  if (!key) return '';
  return [...mods, key].join('+');
}

async function startCapture(key) {
  capturing = key;
  await api.suspendShortcuts(true);
  const kbd = key === 'shortcutToggle' ? $('sc-toggle') : $('sc-mini');
  kbd.textContent = '新しいキーを押してください（Esc でやめる）';
  kbd.classList.add('capturing');
  $('sc-msg').textContent = '';
}
async function endCapture(accel) {
  const key = capturing;
  capturing = null;
  $$('.shortcut-row kbd').forEach((k) => k.classList.remove('capturing'));
  if (accel) await api.updateSettings({ [key]: accel });
  else await api.suspendShortcuts(false);
  const st = await api.getState();
  S = st;
  render();
  const ok = key === 'shortcutToggle' ? st.shortcutStatus.toggle : st.shortcutStatus.mini;
  $('sc-msg').textContent = accel ? (ok ? '変更しました。' : 'このキーはほかのアプリが使っているため登録できませんでした。別のキーを選んでください。') : '';
}

// ---------- イベント ----------
function bind() {
  for (const b of $$('.tabs button')) b.addEventListener('click', () => showTab(b.dataset.tab));
  $('btn-toggle').addEventListener('click', () => api.toggle());
  $('btn-stop').addEventListener('click', () => api.stop());
  $('btn-skip').addEventListener('click', () => api.skip());
  for (const b of $$('.modes button')) b.addEventListener('click', async () => {
    const mode = b.dataset.mode;
    if (S.timer.status !== 'idle' && S.timer.mode !== mode) {
      if (!confirm('今のタイマーを止めて切り替えますか？（1 分以上なら記録に残ります）')) return;
      await api.stop();
    }
    await api.setMode(mode);
  });
  $('free-min').addEventListener('change', () => api.updateSettings({ customMin: Number($('free-min').value) || 50 }));
  for (const b of $$('.presets button')) b.addEventListener('click', () => api.updateSettings({ customMin: Number(b.dataset.min) }));
  $('task-select').addEventListener('change', (e) => api.selectTask(e.target.value));
  $('quick-task').addEventListener('keydown', async (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const title = e.target.value.trim();
    if (!title) return;
    const r = await api.saveTask({ title, projectId: projectFilter !== 'all' ? projectFilter : S.projects[0]?.id || '', select: true });
    if (r.error) toast(r.error);
    else { e.target.value = ''; toast(`「${title}」を今やることにしました`); }
  });
  $('next-stretch').addEventListener('click', () => api.nextStretch());
  for (const b of $$('.sounds button')) b.addEventListener('click', () => api.updateSettings({ sound: b.dataset.sound }));
  $('volume').addEventListener('input', (e) => { window.komadoAudio.setVolume(Number(e.target.value)); });
  $('volume').addEventListener('change', (e) => api.updateSettings({ soundVolume: Number(e.target.value) }));
  $('sound-only-focus').addEventListener('change', (e) => api.updateSettings({ soundOnlyFocus: e.target.checked }));
  $('toggle-mini').addEventListener('click', () => api.setMini(!S.settings.miniVisible));
  $('open-help').addEventListener('click', () => { $('help').hidden = false; $('help').querySelector('[data-close]').focus(); });

  // タスク
  $('task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api.saveTask({ title: $('task-title').value, projectId: $('task-project').value, estimateMin: Number($('task-estimate').value) || 0 });
    if (r.error) return toast(r.error);
    $('task-title').value = '';
    $('task-estimate').value = '';
    $('task-title').focus();
  });
  $('project-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pf]');
    if (!b) return;
    projectFilter = b.dataset.pf;
    renderTasks();
  });
  $('show-done').addEventListener('change', renderTasks);
  $('clear-done').addEventListener('click', () => { if (confirm('完了したタスクを一覧から消しますか？（記録は残ります）')) api.clearDone(); });
  $('task-list').addEventListener('click', (e) => {
    const li = e.target.closest('.task');
    if (!li) return;
    const id = li.dataset.id;
    if (e.target.classList.contains('t-done')) { api.toggleDone(id); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'start') startTask(id);
    else if (act === 'edit') openEditor(id);
    else if (act === 'remove') { if (confirm('このタスクを削除しますか？（記録は残ります）')) api.removeTask(id); }
  });
  $('task-list').addEventListener('dblclick', (e) => { const li = e.target.closest('.task'); if (li && !e.target.closest('button,input')) openEditor(li.dataset.id); });
  $('task-list').addEventListener('keydown', (e) => {
    const li = e.target.closest('.task');
    if (!li || e.target !== li) return;
    const id = li.dataset.id;
    const items = $$('.task', $('task-list'));
    const i = items.indexOf(li);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      if (e.altKey) api.moveTask(id, d);
      else items[Math.max(0, Math.min(items.length - 1, i + d))]?.focus();
    } else if (e.key === 'Enter') { e.preventDefault(); startTask(id); }
    else if (e.key.toLowerCase() === 'c' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); api.toggleDone(id); }
    else if (e.key.toLowerCase() === 'e') { e.preventDefault(); openEditor(id); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (confirm('このタスクを削除しますか？（記録は残ります）')) { items[i + 1]?.focus() || items[i - 1]?.focus(); api.removeTask(id); } }
  });
  $('te-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api.saveTask({ id: editingId, title: $('te-name').value, projectId: $('te-project').value, estimateMin: Number($('te-estimate').value) || 0, notes: $('te-notes').value });
    if (r.error) return toast(r.error);
    $('task-editor').hidden = true;
    $('task-list').querySelector(`[data-id="${CSS.escape(editingId)}"]`)?.focus();
  });
  for (const b of $$('[data-close]')) b.addEventListener('click', () => { b.closest('.overlay').hidden = true; });

  // プロジェクト
  $('project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api.saveProject({ name: $('project-name').value, color: $('project-color').value, rate: Number($('project-rate').value) || 0 });
    $('project-error').innerHTML = r.error ? `${esc(r.error)}${r.limit ? ' <button class="link" data-go-pro>Pro 版について</button>' : ''}` : '';
    if (!r.error) { $('project-name').value = ''; $('project-rate').value = ''; $('project-color').value = ['#3a8fd6', '#3aa57a', '#c08a1e', '#8a63d2', '#d1508f'][S.projects.length % 5]; }
  });
  $('project-list').addEventListener('change', (e) => {
    const li = e.target.closest('.project');
    if (!li) return;
    const p = S.projects.find((x) => x.id === li.dataset.id);
    const val = (f) => li.querySelector(`[data-pfield="${f}"]`).value;
    api.saveProject({ id: p.id, name: val('name') || p.name, color: val('color'), rate: Number(val('rate')) || 0 });
  });
  $('project-list').addEventListener('click', (e) => {
    const id = e.target.closest('[data-premove]')?.dataset.premove;
    if (id && confirm('このプロジェクトを削除しますか？（タスクと記録は「プロジェクトなし」になります）')) api.removeProject(id);
  });

  // 記録
  for (const b of $$('.seg button')) b.addEventListener('click', () => { statsView = b.dataset.view; loadStats(); });
  $('stats-prev').addEventListener('click', () => shiftStats(-1));
  $('stats-next').addEventListener('click', () => shiftStats(1));
  $('stats-today').addEventListener('click', () => { statsAnchor = null; loadStats(); });
  const doCsv = async (kind) => {
    const r = await api.exportCsv({ kind, view: statsView, anchor: lastStats?.from });
    $('csv-msg').textContent = r.ok ? `書き出しました: ${r.path}` : r.error || '';
  };
  $('csv-billing').addEventListener('click', () => doCsv('billing'));
  $('csv-sessions').addEventListener('click', () => doCsv('sessions'));
  $('st-list').addEventListener('click', async (e) => {
    const id = e.target.closest('[data-sremove]')?.dataset.sremove;
    if (id && confirm('この記録を消しますか？')) { await api.removeSession(id); loadStats(); }
  });
  $('manual-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api.addSession({ date: $('manual-date').value, startTime: $('manual-time').value, minutes: Number($('manual-min').value), taskId: $('manual-task').value });
    $('manual-msg').textContent = r.error || '';
    if (r.ok) { $('manual-min').value = ''; toast('記録を追加しました'); loadStats(); }
  });

  // 設定
  for (const el of $$('[data-setting]')) {
    const ev = el.type === 'range' ? 'input' : 'change';
    el.addEventListener(ev, () => {
      const k = el.dataset.setting;
      let v = el.type === 'checkbox' ? el.checked : el.type === 'number' || el.type === 'range' ? Number(el.value) : el.value;
      if (k === 'goalHours') return api.updateSettings({ goalMin: Math.round(v * 60) });
      api.updateSettings({ [k]: v });
    });
  }
  $('mini-reset').addEventListener('click', () => api.updateSettings({ miniX: -1, miniY: -1, miniVisible: true }).then(() => toast('次に小窓を出すときは右下の隅に表示します')));
  for (const b of $$('[data-capture]')) b.addEventListener('click', () => startCapture(b.dataset.capture));
  $('show-guide').addEventListener('click', openGuide);
  $('backup').addEventListener('click', async () => {
    const r = await api.backup();
    $('data-msg').textContent = r.ok ? `書き出しました: ${r.path}` : r.error || '';
  });
  $('restore').addEventListener('click', async () => {
    if (!confirm('バックアップの内容で、今のタスク・記録・設定を置き換えます。よろしいですか？（今のデータも念のため保存しておきます）')) return;
    const r = await api.restore();
    $('data-msg').textContent = r.ok ? `戻しました（タスク ${r.tasks} 件・記録 ${r.sessions} 件・プロジェクト ${r.projects} 件）` : r.error || '';
  });
  $('contact').addEventListener('click', () => api.contact());
  $('license-area').addEventListener('click', async (e) => {
    const id = e.target.id;
    if (id === 'lic-activate') {
      $('license-msg').textContent = '確認しています…';
      const r = await api.activateLicense($('lic-key').value);
      $('license-msg').textContent = r.ok ? 'Pro 版を有効にしました。ありがとうございます！' : r.error;
    } else if (id === 'lic-recheck') {
      await api.recheckLicense();
      $('license-msg').textContent = '確認しました。';
    } else if (id === 'lic-remove') {
      if (confirm('このパソコンでの Pro 版を外しますか？')) { await api.deactivateLicense(); $('license-msg').textContent = '外しました。'; }
    } else if (id === 'lic-buy') api.openPurchase();
  });
  $('license-area').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'lic-key') $('lic-activate').click(); });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-go-pro]')) { showTab('settings'); $('pro-box').scrollIntoView({ behavior: 'smooth' }); }
  });

  // ガイド
  $('guide-next').addEventListener('click', () => {
    if (guideStep < GUIDE.length - 1) { guideStep++; renderGuide(); } else closeGuide();
  });
  $('guide-skip').addEventListener('click', closeGuide);

  // キーボード
  document.addEventListener('keydown', onKey, true);
}

function onKey(e) {
  if (capturing) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { endCapture(null); return; }
    const a = accelFromEvent(e);
    if (a === null) return;
    if (!a) { $('sc-msg').textContent = 'Ctrl・Alt・⌘ のどれかと一緒に押してください。'; return; }
    endCapture(a);
    return;
  }
  if (e.key === 'Escape') {
    if (closeOverlays()) { e.preventDefault(); return; }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { document.activeElement.blur(); return; }
    api.hide();
    return;
  }
  const overlayOpen = !$('help').hidden || !$('task-editor').hidden || !$('guide').hidden;
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range';
  if (overlayOpen || typing || e.ctrlKey || e.metaKey || e.altKey) return;
  const onTask = document.activeElement?.classList?.contains('task');
  const k = e.key;
  if (k === ' ' && !onTask && !['BUTTON'].includes(document.activeElement?.tagName)) { e.preventDefault(); api.toggle(); return; }
  if (onTask && ['Enter', 'c', 'C', 'e', 'E', 'Delete', 'Backspace', ' ', 'ArrowUp', 'ArrowDown'].includes(k)) return; // タスクの行で処理
  if (['1', '2', '3', '4'].includes(k)) { e.preventDefault(); showTab(['timer', 'tasks', 'stats', 'settings'][Number(k) - 1]); return; }
  const lower = k.toLowerCase();
  if (lower === 'x') { e.preventDefault(); api.stop(); }
  else if (lower === 'k') { e.preventDefault(); api.skip(); }
  else if (lower === 'm') { e.preventDefault(); api.setMini(!S.settings.miniVisible); }
  else if (lower === 'n') { e.preventDefault(); showTab('tasks'); $('task-title').focus(); }
  else if (lower === 't') { e.preventDefault(); showTab('timer'); $('task-select').focus(); }
  else if (k === '?') { e.preventDefault(); $('help').hidden = false; $('help').querySelector('[data-close]').focus(); }
  else if (tab === 'stats') {
    if (k === 'ArrowLeft') { e.preventDefault(); shiftStats(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); if (!$('stats-next').disabled) shiftStats(1); }
    else if (lower === 'd' || lower === 'w' || lower === 'o') { statsView = { d: 'day', w: 'week', o: 'month' }[lower]; loadStats(); }
  } else if (tab === 'tasks' && (k === 'ArrowDown' || k === 'ArrowUp')) {
    e.preventDefault();
    $('task-list').querySelector('.task')?.focus();
  }
}

// ---------- 起動 ----------
bind();
api.onState((s) => {
  const prevSessions = S?.sessionCount;
  S = s;
  render();
  if (tab === 'stats' && prevSessions !== s.sessionCount) loadStats();
});
api.onTick(({ timer, now }) => {
  if (!S) return;
  S.now = now;
  renderTimer(timer);
});
api.onShowTab((t) => showTab(t));
api.onChime((kind) => window.komadoAudio.chime(kind));
api.getState().then((s) => {
  S = s;
  render();
  document.body.dataset.ready = '1';
  if (!s.settings.onboarded && !new URLSearchParams(location.search).has('noguide')) openGuide();
});
