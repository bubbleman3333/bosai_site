'use strict';
// リピーター化: 新しい版のお知らせ・使い方のヒント・ご意見の送り先。
// 純粋な関数だけ（Electron に依存しない）。Hikidashi・Shotdana・Komado に同じものを置いている。
//
// 新しい版の確認は、設定がオンのときだけ 1 日 1 回、GitHub Releases の公開 API を読む。
// 送るのはリクエストだけ（Accept と固定の User-Agent）で、設定・履歴・ライセンスなど利用者の情報は送らない。

const RELEASES_URL = 'https://api.github.com/repos/bubbleman3333/bosai_site/releases?per_page=30';
const DAY = 24 * 60 * 60 * 1000;
/** 初回起動からこの日数がたってからヒントを出す */
const TIP_AFTER_DAYS = 3;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const str = (v, d = '') => (typeof v === 'string' ? v : d);

/** 保存されていた値（壊れていても）を正しい形にする */
function normalizeState(raw) {
  const r = isObj(raw) ? raw : {};
  const latest = isObj(r.latest) && parseVersion(r.latest.version) && /^https:\/\//.test(str(r.latest.url)) ? { version: r.latest.version, url: r.latest.url } : null;
  return {
    updateCheck: r.updateCheck !== false,
    lastCheckAt: num(r.lastCheckAt),
    latest,
    skipVersion: str(r.skipVersion),
    firstLaunchAt: num(r.firstLaunchAt),
    tipsOff: r.tipsOff === true,
    tipDay: str(r.tipDay),
    tipIndex: Math.max(0, Math.floor(num(r.tipIndex))),
    tipClosedDay: str(r.tipClosedDay),
  };
}

/** "1.2.3" / "v1.2.3" → [1, 2, 3]。読めなければ null */
function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** a が新しければ正、同じなら 0、古ければ負 */
function compareVersions(a, b) {
  const x = parseVersion(a) || [0, 0, 0];
  const y = parseVersion(b) || [0, 0, 0];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** Releases の一覧から、このアプリ（タグ <tag>-v<版>）の最新の正式版を選ぶ */
function latestRelease(releases, tag) {
  if (!Array.isArray(releases)) return null;
  const prefix = `${tag}-v`;
  let best = null;
  for (const r of releases) {
    if (!isObj(r) || r.draft || r.prerelease) continue;
    const name = str(r.tag_name);
    if (!name.startsWith(prefix)) continue;
    const version = name.slice(prefix.length);
    if (!parseVersion(version) || !/^https:\/\//.test(str(r.html_url))) continue;
    if (!best || compareVersions(version, best.version) > 0) best = { version, url: r.html_url };
  }
  return best;
}

/** 今、確認してよいか（オンで、前回から 24 時間以上たっている） */
function shouldCheck(state, now) {
  return state.updateCheck && (now - state.lastCheckAt >= DAY || state.lastCheckAt > now);
}

/** 画面に出す「新しい版があります」。出さないときは null */
function updateNotice(state, current) {
  const l = state.latest;
  if (!state.updateCheck || !l || compareVersions(l.version, current) <= 0 || l.version === state.skipVersion) return null;
  return { version: l.version, url: l.url };
}

/** GitHub に 1 回だけ問い合わせる（失敗したら例外。呼ぶ側で黙って無視する） */
async function fetchLatest({ url = RELEASES_URL, tag, userAgent, fetchImpl = fetch, timeoutMs = 10_000 }) {
  const res = await fetchImpl(url, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': userAgent },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return latestRelease(await res.json(), tag);
}

/** ローカル時刻の YYYY-MM-DD */
function dayKey(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 初回起動日を記録する（まだなら） */
function markLaunch(state, now) {
  return state.firstLaunchAt > 0 ? state : { ...state, firstLaunchAt: now };
}

/**
 * 今日のヒント。初回起動から 3 日たってから、1 日 1 つ（日が変わると次のヒント）。
 * 返す state は「今日はこれを出した」を記録したもの（同じ日に何度呼んでも同じヒント）。
 */
function tipOfDay(state, tips, now) {
  if (state.tipsOff || !tips.length || !state.firstLaunchAt || now - state.firstLaunchAt < TIP_AFTER_DAYS * DAY) return { tip: null, state };
  const today = dayKey(now);
  let next = state;
  if (state.tipDay !== today) next = { ...state, tipDay: today, tipIndex: state.tipDay ? (state.tipIndex + 1) % tips.length : 0 };
  if (next.tipClosedDay === today) return { tip: null, state: next };
  return { tip: tips[next.tipIndex % tips.length], state: next };
}

const OS_NAME = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };

/** ご意見の mailto。件名にアプリ名・版・OS を入れる（ほかの情報は入れない） */
function feedbackUrl(email, appName, version, platform) {
  const subject = `【ご意見】${appName} ${version}（${OS_NAME[platform] || platform}）`;
  const body = 'ご意見・ご要望・不具合の内容:\n\n';
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

module.exports = {
  RELEASES_URL, DAY, TIP_AFTER_DAYS,
  normalizeState, parseVersion, compareVersions, latestRelease, shouldCheck, updateNotice, fetchLatest,
  dayKey, markLaunch, tipOfDay, feedbackUrl,
};
