'use strict';
// 新しい版のお知らせ・ヒント・ご意見（src/retention.js）の純粋な部分
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/retention');
const { TIPS } = require('../src/tips');

const DAY = R.DAY;
const T0 = new Date(2026, 11, 1, 10, 0).getTime();
const rel = (tag, extra = {}) => ({ tag_name: tag, html_url: `https://github.com/x/y/releases/tag/${tag}`, draft: false, prerelease: false, ...extra });

test('版の読み取りと比較', () => {
  assert.deepEqual(R.parseVersion('v1.2.3'), [1, 2, 3]);
  assert.equal(R.parseVersion('1.2'), null);
  assert.ok(R.compareVersions('0.10.0', '0.9.9') > 0);
  assert.ok(R.compareVersions('1.0.0', '1.0.1') < 0);
  assert.equal(R.compareVersions('v1.0.0', '1.0.0'), 0);
});

test('Releases から、このアプリの最新の正式版だけを選ぶ（下書き・プレリリース・ほかのアプリは除く）', () => {
  const list = [
    rel('hikidashi-v0.2.0'),
    rel('hikidashi-v0.10.0'),
    rel('hikidashi-v0.11.0', { prerelease: true }),
    rel('hikidashi-v0.12.0', { draft: true }),
    rel('komado-v9.0.0'),
    rel('hikidashi-vX'),
    { tag_name: 'hikidashi-v0.13.0', html_url: 'javascript:alert(1)' },
    null,
  ];
  assert.deepEqual(R.latestRelease(list, 'hikidashi'), { version: '0.10.0', url: 'https://github.com/x/y/releases/tag/hikidashi-v0.10.0' });
  assert.equal(R.latestRelease([], 'hikidashi'), null);
  assert.equal(R.latestRelease({ message: 'rate limited' }, 'hikidashi'), null);
});

test('確認は設定がオンで、前回から 24 時間以上たっているときだけ', () => {
  const s = R.normalizeState({});
  assert.equal(s.updateCheck, true);
  assert.equal(R.shouldCheck(s, T0), true);
  assert.equal(R.shouldCheck({ ...s, lastCheckAt: T0 - DAY + 1000 }, T0), false);
  assert.equal(R.shouldCheck({ ...s, lastCheckAt: T0 - DAY }, T0), true);
  assert.equal(R.shouldCheck({ ...s, updateCheck: false }, T0), false);
  // 時計が戻ったときは確かめ直す
  assert.equal(R.shouldCheck({ ...s, lastCheckAt: T0 + DAY }, T0), true);
});

test('お知らせは今の版より新しく、「この版は通知しない」にしていないときだけ', () => {
  const s = R.normalizeState({ latest: { version: '0.3.0', url: 'https://example.com/r' } });
  assert.deepEqual(R.updateNotice(s, '0.2.0'), { version: '0.3.0', url: 'https://example.com/r' });
  assert.equal(R.updateNotice(s, '0.3.0'), null);
  assert.equal(R.updateNotice({ ...s, skipVersion: '0.3.0' }, '0.2.0'), null);
  assert.equal(R.updateNotice({ ...s, updateCheck: false }, '0.2.0'), null);
  // 壊れた保存値は捨てる
  assert.equal(R.normalizeState({ latest: { version: '0.3.0', url: 'file:///x' } }).latest, null);
});

test('問い合わせで送るのは Accept と User-Agent だけ', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return { ok: true, json: async () => [rel('hikidashi-v1.0.0')] };
  };
  const r = await R.fetchLatest({ url: 'https://api.example/releases', tag: 'hikidashi', userAgent: 'Hikidashi-update-check', fetchImpl });
  assert.equal(r.version, '1.0.0');
  assert.equal(seen.url, 'https://api.example/releases');
  assert.deepEqual(Object.keys(seen.init.headers).sort(), ['Accept', 'User-Agent']);
  assert.equal(seen.init.method, undefined);
  assert.equal(seen.init.body, undefined);
  await assert.rejects(R.fetchLatest({ tag: 'x', userAgent: 'x', fetchImpl: async () => ({ ok: false, status: 403 }) }));
});

test('ヒントは初回起動から 3 日たってから、1 日 1 つ。閉じたらその日は出さず、止めたら出さない', () => {
  const tips = ['a', 'b', 'c'];
  let s = R.markLaunch(R.normalizeState({}), T0);
  assert.equal(R.markLaunch(s, T0 + DAY).firstLaunchAt, T0);
  assert.equal(R.tipOfDay(s, tips, T0 + 2 * DAY).tip, null);
  let r = R.tipOfDay(s, tips, T0 + 3 * DAY);
  assert.equal(r.tip, 'a');
  // 同じ日は同じヒント
  assert.equal(R.tipOfDay(r.state, tips, T0 + 3 * DAY + 3_600_000).tip, 'a');
  // 次の日は次のヒント
  r = R.tipOfDay(r.state, tips, T0 + 4 * DAY);
  assert.equal(r.tip, 'b');
  s = { ...r.state, tipClosedDay: R.dayKey(T0 + 4 * DAY) };
  assert.equal(R.tipOfDay(s, tips, T0 + 4 * DAY).tip, null);
  assert.equal(R.tipOfDay(s, tips, T0 + 5 * DAY).tip, 'c');
  assert.equal(R.tipOfDay(R.tipOfDay(s, tips, T0 + 5 * DAY).state, tips, T0 + 6 * DAY).tip, 'a');
  assert.equal(R.tipOfDay({ ...s, tipsOff: true }, tips, T0 + 9 * DAY).tip, null);
});

test('ご意見の mailto は件名にアプリ名・版・OS を入れる', () => {
  const u = R.feedbackUrl('a@example.com', 'Hikidashi', '0.2.0', 'win32');
  assert.ok(u.startsWith('mailto:a@example.com?subject='));
  assert.equal(new URL(u).searchParams.get('subject'), '【ご意見】Hikidashi 0.2.0（Windows）');
});

test('このアプリのヒントは 5 個前後', () => {
  assert.ok(TIPS.length >= 4 && TIPS.length <= 8);
  for (const t of TIPS) assert.ok(typeof t === 'string' && t.length > 10);
});
