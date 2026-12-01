'use strict';
// 集計・連続日数・CSV・無料版の上限・ライセンス判定など（Electron に依存しない純粋な関数）。
// 日付は「パソコンの地域の時刻（ローカル時刻）」で区切る。

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const FREE_PROJECT_LIMIT = 3;
const FREE_STATS_DAYS = 7;
const LICENSE_GRACE_MS = 30 * DAY_MS; // 最後に確認できてから 30 日はオフラインでも Pro
const LICENSE_RECHECK_MS = 3 * DAY_MS;
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

const PROJECT_COLORS = ['#e8664f', '#3a8fd6', '#3aa57a', '#c08a1e', '#8a63d2', '#d1508f', '#2b9aa0', '#6b7a8f'];

// ---------- 日付 ----------
function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function addDays(ts, n) {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() + n);
  return d.getTime();
}
/** 月曜始まりの週の最初の日 */
function startOfWeek(ts) {
  const d = new Date(startOfDay(ts));
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d.getTime();
}
function startOfMonth(ts) {
  const d = new Date(startOfDay(ts));
  d.setDate(1);
  return d.getTime();
}
function addMonths(ts, n) {
  const d = new Date(startOfMonth(ts));
  d.setMonth(d.getMonth() + n);
  return d.getTime();
}
function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fmtDate(ts, withDow = true) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}${withDow ? `(${WEEKDAYS[d.getDay()]})` : ''}`;
}

/** 範囲 [from, to) を返す。view = 'day' | 'week' | 'month' */
function rangeFor(view, anchor) {
  if (view === 'day') { const from = startOfDay(anchor); return { from, to: addDays(from, 1) }; }
  if (view === 'week') { const from = startOfWeek(anchor); return { from, to: addDays(from, 7) }; }
  const from = startOfMonth(anchor);
  return { from, to: addMonths(from, 1) };
}

/** 記録を [start, end] の区間に分け、区切り（時間・日）ごとの重なりを返す。休止中の時間は除いてある前提で、終わりから逆算する。 */
function sessionInterval(s) {
  const end = s.end;
  const start = Math.max(s.start || 0, end - s.durationMs);
  return { start, end };
}

/** 区間 [a, b) と [c, d) の重なり（ms） */
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));

/** 区間をローカル時刻の 1 時間ごとに分けて fn(segStart, segEnd, hourStart) を呼ぶ */
function eachHour(s, fn) {
  const { start, end } = sessionInterval(s);
  let t = start;
  for (let guard = 0; t < end && guard < 10_000; guard++) {
    const d = new Date(t);
    d.setMinutes(0, 0, 0);
    const hs = d.getTime();
    const he = hs + HOUR_MS;
    const segEnd = Math.min(end, he);
    if (segEnd > t) fn(t, segEnd, hs);
    t = he;
  }
}

/** 範囲内に入る分だけの集中時間 */
function focusedWithin(s, from, to) {
  const { start, end } = sessionInterval(s);
  return overlap(start, end, from, to);
}

// ---------- 無料版の上限 ----------
/** 無料版で見られる最初の時刻（今日を含めて直近 7 日） */
function freeStatsFrom(now) {
  return addDays(now, -(FREE_STATS_DAYS - 1));
}
function canAddProject(projects, pro) {
  return pro || projects.filter((p) => !p.archived).length < FREE_PROJECT_LIMIT;
}

// ---------- 集計 ----------
/**
 * 画面の「記録」タブの中身をまとめて作る。
 * 戻り値: { view, from, to, total, bars:[{label, ms, from, locked}], projects:[{id,name,color,ms,rate,amount}], tasks:[...],
 *          heatmap: 7x24 (月〜日 × 0〜23 時の分), goal, streak, locked, lockedFrom }
 */
function buildStats({ sessions, tasks = [], projects = [], view = 'week', anchor, now, pro = false, goalMin = 0 }) {
  const { from, to } = rangeFor(view, anchor);
  const lockedFrom = pro ? -Infinity : freeStatsFrom(now);
  const visible = sessions.filter((s) => s.end > Math.max(from, lockedFrom) && sessionInterval(s).start < to);
  const effFrom = Math.max(from, lockedFrom);
  const within = (s) => focusedWithin(s, effFrom, to);

  // 棒グラフ
  const bars = [];
  if (view === 'day') {
    for (let h = 0; h < 24; h++) {
      const bf = from + h * HOUR_MS; // 夏時間の日はずれるが日本では使われないので簡略化
      const bt = bf + HOUR_MS;
      bars.push({ label: `${h}`, from: bf, ms: visible.reduce((a, s) => a + focusedWithin(s, Math.max(bf, lockedFrom), bt), 0), locked: bt <= lockedFrom });
    }
  } else {
    for (let d = from; d < to; d = addDays(d, 1)) {
      const dt = addDays(d, 1);
      const label = view === 'week' ? `${WEEKDAYS[new Date(d).getDay()]}` : `${new Date(d).getDate()}`;
      bars.push({ label, from: d, key: dayKey(d), ms: visible.reduce((a, s) => a + focusedWithin(s, Math.max(d, lockedFrom), dt), 0), locked: dt <= lockedFrom });
    }
  }
  const total = visible.reduce((a, s) => a + within(s), 0);

  // プロジェクト別・タスク別
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const projById = new Map(projects.map((p) => [p.id, p]));
  const byProj = new Map();
  const byTask = new Map();
  for (const s of visible) {
    const ms = within(s);
    if (!ms) continue;
    const pid = s.projectId ?? taskById.get(s.taskId)?.projectId ?? '';
    byProj.set(pid, (byProj.get(pid) || 0) + ms);
    const tid = s.taskId || '';
    byTask.set(tid, (byTask.get(tid) || 0) + ms);
  }
  const projRows = [...byProj.entries()].map(([id, ms]) => {
    const p = projById.get(id);
    const rate = p?.rate || 0;
    return { id, name: p?.name || 'プロジェクトなし', color: p?.color || '#9aa3ad', ms, rate, amount: Math.round((ms / HOUR_MS) * rate) };
  }).sort((a, b) => b.ms - a.ms);
  const taskRows = [...byTask.entries()].map(([id, ms]) => {
    const t = taskById.get(id);
    const p = projById.get(t?.projectId);
    return { id, title: t?.title || (id ? '（削除したタスク）' : 'タスクなし'), color: p?.color || '#9aa3ad', ms, estimateMin: t?.estimateMin || 0 };
  }).sort((a, b) => b.ms - a.ms);

  return {
    view, from, to, total, bars, projects: projRows, tasks: taskRows,
    heatmap: heatmap(visible, effFrom, to),
    goal: goalProgress(sessions, now, goalMin),
    streak: streaks(sessions, now),
    locked: !pro && from < lockedFrom,
    lockedFrom: pro ? null : lockedFrom,
    sessionCount: visible.filter((s) => within(s) > 0).length,
  };
}

/** 曜日（月=0 … 日=6）× 時（0〜23）の集中した分 */
function heatmap(sessions, from = -Infinity, to = Infinity) {
  const grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const s of sessions) {
    eachHour(s, (a, b, hs) => {
      const part = overlap(a, b, from, to);
      if (!part) return;
      const d = new Date(hs);
      grid[(d.getDay() + 6) % 7][d.getHours()] += part / 60_000;
    });
  }
  return grid.map((row) => row.map((m) => Math.round(m * 10) / 10));
}

/** 日ごとの合計（ms）。key は YYYY-MM-DD */
function dailyTotals(sessions) {
  const m = new Map();
  for (const s of sessions) {
    const { start, end } = sessionInterval(s);
    for (let d = startOfDay(start); d < end; d = addDays(d, 1)) {
      const ms = overlap(start, end, d, addDays(d, 1));
      if (ms > 0) m.set(dayKey(d), (m.get(dayKey(d)) || 0) + ms);
    }
  }
  return m;
}

/**
 * 連続日数。1 分以上集中した日を「やった日」とする。
 * 今日まだやっていなくても、昨日まで続いていれば途切れていない（current に数える）。
 */
function streaks(sessions, now, minMs = 60_000) {
  const totals = dailyTotals(sessions);
  const did = (ts) => (totals.get(dayKey(ts)) || 0) >= minMs;
  let current = 0;
  let d = startOfDay(now);
  if (!did(d)) d = addDays(d, -1);
  while (did(d)) { current++; d = addDays(d, -1); }
  const keys = [...totals.entries()].filter(([, ms]) => ms >= minMs).map(([k]) => k).sort();
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    const [y, mo, da] = k.split('-').map(Number);
    const ts = new Date(y, mo - 1, da).getTime();
    run = prev != null && dayKey(addDays(prev, 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = ts;
  }
  return { current, best: Math.max(best, current), today: did(startOfDay(now)) };
}

/** 1 日の目標に対する今日の達成率と、直近 7 日で達成した日数 */
function goalProgress(sessions, now, goalMin) {
  const totals = dailyTotals(sessions);
  const todayMs = totals.get(dayKey(now)) || 0;
  const goalMs = goalMin * 60_000;
  let achievedDays = 0;
  for (let i = 0; i < 7; i++) if (goalMs > 0 && (totals.get(dayKey(addDays(now, -i))) || 0) >= goalMs) achievedDays++;
  return { goalMin, todayMs, rate: goalMs > 0 ? Math.min(999, Math.round((todayMs / goalMs) * 100)) : 0, achieved: goalMs > 0 && todayMs >= goalMs, achievedDays };
}

/** タスクの実績（集中した合計 ms） */
function taskActuals(sessions) {
  const m = new Map();
  for (const s of sessions) if (s.taskId) m.set(s.taskId, (m.get(s.taskId) || 0) + s.durationMs);
  return m;
}

// ---------- 表示用 ----------
function fmtDuration(ms) {
  const totalMin = Math.round(ms / 60_000);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  if (!h) return `${m}分`;
  return m ? `${h}時間${m}分` : `${h}時間`;
}
const hoursDecimal = (ms) => (Math.round((ms / HOUR_MS) * 100) / 100).toFixed(2);

// ---------- CSV ----------
function csvCell(v) {
  const s = v == null ? '' : String(v);
  // 表計算ソフトで式として読まれないようにする
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
function toCsv(rows) {
  // Excel で文字化けしないよう BOM を付け、改行は CRLF
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** 請求用: プロジェクト別の合計時間 × 時給 */
function billingCsv({ sessions, tasks, projects, from, to, currency = '円' }) {
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const projById = new Map(projects.map((p) => [p.id, p]));
  const byProj = new Map();
  for (const s of sessions) {
    const ms = focusedWithin(s, from, to);
    if (!ms) continue;
    const pid = s.projectId ?? taskById.get(s.taskId)?.projectId ?? '';
    byProj.set(pid, (byProj.get(pid) || 0) + ms);
  }
  const rows = [['期間', `${dayKey(from)}〜${dayKey(to - 1)}`], [], ['プロジェクト', '時間(h)', '時間(時:分)', `時給(${currency})`, `金額(${currency})`]];
  let totalMs = 0, totalAmount = 0;
  const ordered = [...byProj.entries()].sort((a, b) => (projById.get(a[0])?.name || '￿').localeCompare(projById.get(b[0])?.name || '￿', 'ja'));
  for (const [pid, ms] of ordered) {
    const p = projById.get(pid);
    const rate = p?.rate || 0;
    const amount = Math.round(Number(hoursDecimal(ms)) * rate);
    totalMs += ms; totalAmount += amount;
    rows.push([p?.name || 'プロジェクトなし', hoursDecimal(ms), hm(ms), rate, amount]);
  }
  rows.push(['合計', hoursDecimal(totalMs), hm(totalMs), '', totalAmount]);
  return toCsv(rows);
}
function hm(ms) {
  const m = Math.round(ms / 60_000);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** すべての記録（1 行 1 回の集中） */
function sessionsCsv({ sessions, tasks, projects, from, to }) {
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const projById = new Map(projects.map((p) => [p.id, p]));
  const rows = [['日付', '開始', '終了', '分', 'タスク', 'プロジェクト', '種類', '最後まで']];
  const pad = (n) => String(n).padStart(2, '0');
  const time = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const sorted = sessions.filter((s) => s.end > from && s.end <= to).sort((a, b) => a.end - b.end);
  for (const s of sorted) {
    const { start, end } = sessionInterval(s);
    const t = taskById.get(s.taskId);
    const p = projById.get(s.projectId ?? t?.projectId);
    rows.push([dayKey(start), time(start), time(end), Math.round(s.durationMs / 60_000), t?.title || '', p?.name || '', { pomodoro: 'ポモドーロ', free: '自由な時間', stopwatch: 'カウントアップ' }[s.mode] || '', s.completed ? 'はい' : 'いいえ']);
  }
  return toCsv(rows);
}

// ---------- 休憩のストレッチ ----------
const STRETCHES = [
  { title: '遠くを見る', body: '窓の外や部屋の奥など、6 メートル以上先を 20 秒見つめましょう。目のピントの筋肉がゆるみます。' },
  { title: 'まばたき 10 回', body: 'ゆっくり、しっかりまぶたを閉じるまばたきを 10 回。乾いた目がうるおいます。' },
  { title: '目をぎゅっと閉じて開く', body: '3 秒ぎゅっと閉じて、ぱっと開く。これを 5 回くり返しましょう。' },
  { title: '目を回す', body: '顔は動かさず、目だけで大きく円を描くように右回り・左回りを 3 周ずつ。' },
  { title: '肩をすくめて落とす', body: '息を吸いながら肩を耳に近づけ、3 秒止めて、吐きながらストンと落とす。5 回。' },
  { title: '肩回し', body: '指先を肩に置き、ひじで大きく円を描くように後ろへ 10 回、前へ 10 回。' },
  { title: '首をゆっくり倒す', body: '右手で頭の左側を軽く持ち、右へ倒して 15 秒。反対側も。強く引っぱらないように。' },
  { title: '胸を開く', body: '背中の後ろで手を組み、胸を張りながら腕を下へ伸ばして 15 秒。猫背がリセットされます。' },
  { title: '手首と指を伸ばす', body: '腕を前に伸ばし、もう片方の手で指先を手前に引いて 15 秒。反対側も。' },
  { title: '立ち上がって伸び', body: '立ち上がって両手を組み、頭の上へぐーっと伸び。ついでに水を一杯飲みましょう。' },
  { title: '背中を丸める', body: '両手を前で組み、おへそをのぞき込むように背中を丸めて 15 秒。' },
  { title: '深呼吸', body: '4 秒吸って、4 秒止めて、6 秒かけて吐く。これを 4 回。気持ちが切り替わります。' },
];
function stretchFor(n) {
  return STRETCHES[((n % STRETCHES.length) + STRETCHES.length) % STRETCHES.length];
}

// ---------- ID ----------
let seq = 0;
function makeId(prefix = '') {
  return `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ---------- ライセンス（Gumroad） ----------
/** Gumroad の /v2/licenses/verify の応答を判定する。 */
function evaluateLicenseResponse(json, { maxUses = 0 } = {}) {
  if (!json || json.success !== true) return { valid: false, reason: json?.message || 'ライセンスキーが見つかりません' };
  const p = json.purchase || {};
  if (p.refunded) return { valid: false, reason: '返金済みのライセンスです' };
  if (p.chargebacked || p.disputed) return { valid: false, reason: 'このライセンスは無効になっています' };
  if (p.subscription_ended_at || p.subscription_cancelled_at || p.subscription_failed_at) return { valid: false, reason: '定期購読が終了しています' };
  if (maxUses > 0 && Number(json.uses) > maxUses) return { valid: false, reason: `このライセンスは ${maxUses} 台まで使えます` };
  return { valid: true, email: p.email || '' };
}
function isProActive(license, now = Date.now()) {
  if (!license || license.status !== 'active' || !license.key) return false;
  return now - (license.lastOkAt || 0) <= LICENSE_GRACE_MS;
}
function needsRecheck(license, now = Date.now()) {
  return !!license && license.status === 'active' && now - (license.lastCheckAt || license.lastOkAt || 0) >= LICENSE_RECHECK_MS;
}

module.exports = {
  DAY_MS, HOUR_MS, FREE_PROJECT_LIMIT, FREE_STATS_DAYS, PROJECT_COLORS, WEEKDAYS, STRETCHES,
  startOfDay, addDays, startOfWeek, startOfMonth, addMonths, dayKey, fmtDate, rangeFor,
  freeStatsFrom, canAddProject, buildStats, heatmap, dailyTotals, streaks, goalProgress, taskActuals,
  fmtDuration, hoursDecimal, csvCell, toCsv, billingCsv, sessionsCsv, stretchFor, makeId,
  evaluateLicenseResponse, isProActive, needsRecheck,
};
