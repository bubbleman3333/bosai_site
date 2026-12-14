// OGP 画像（1200×630。実際のゲーム画面を使うので JPEG）・アプリアイコン・ポスターと画面の例を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）。日本語フォント
// 使い方:
//   npm run gen:assets              アイコンと OGP 画像（public/poster.jpg があれば背景に使う）
//   npm run gen:assets -- --shots   先に、ビルド済みの dist/ のゲームを動かして、ポスターと画面の例を撮りなおす
//                                   （GPU のない環境ではソフトウェア描画になるので、数分かかる）
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => resolve(root, 'public', f);
const svg = readFileSync(pub('favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const SHOTS = process.argv.includes('--shots');
const PORT = 4398;
const PREFIX = '/bosai_site/nerau/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** dist/ のゲームを動かして、決めた場面の画面を撮る */
async function captureShots() {
  if (!existsSync(resolve(root, 'dist/index.html'))) throw new Error('dist/ がありません。先に npm run build を実行してください');
  const server = spawn(process.execPath, [resolve(root, 'scripts/serve-dist.mjs'), '--port', String(PORT), '--prefix', PREFIX], { stdio: 'ignore' });
  const url = `http://localhost:${PORT}${PREFIX}`;
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  try {
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(url)).ok) break;
      } catch {
        // まだ起動していない
      }
      await sleep(200);
    }
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'ja-JP' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('[pageerror]', e.message));
    await page.addInitScript(() => {
      localStorage.setItem('nerau:settings', JSON.stringify({ quality: 'high', difficulty: 'normal', master: 0, fov: 64 }));
      localStorage.setItem('nerau:records', JSON.stringify({ runs: 3, kills: 0, best: {} }));
    });
    // debug=shot: テスト用の窓口を出し、解像度を自動で下げず、こま数の表示を出さない
    await page.goto(`${url}?debug=shot`, { waitUntil: 'load' });
    await page.getByTestId('play').click();
    await page.waitForSelector('.nr-title', { timeout: 180_000 });
    await page.click('.nr-primary');
    await page.waitForFunction(() => window.__nerau.state().phase === 'fight', null, { timeout: 180_000 });

    /** ゲームの中の時間で待つ（ソフトウェア描画ではゆっくり進むため） */
    const waitWorld = async (sec) => {
      const t0 = await page.evaluate(() => window.__nerau.world().time);
      await page.waitForFunction((t) => window.__nerau.world().time >= t, t0 + sec, { timeout: 300_000, polling: 100 });
    };
    /** 場面を作る: 敵を並べ、プレイヤーの位置・向き・武器・表示の数字を決める */
    const stage = (o) =>
      page.evaluate((o) => {
        const N = window.__nerau;
        const w = N.world();
        const p = w.player;
        w.queue.length = 0;
        for (const e of w.enemies) e.alive = false;
        for (const pr of w.projectiles) pr.alive = false;
        // ウェーブが終わらないように、出番の来ない敵を 1 体置いておく
        w.queue.push({ kind: 'drone', at: 1e9 });
        w.waveN = o.wave;
        w.score = o.score;
        w.combo = o.combo;
        w.comboT = 4.5;
        for (const id of ['rifle', 'scatter', 'launcher', 'rail']) p.weapons[id].unlocked = true;
        p.pos.x = o.at[0];
        p.pos.y = o.at[1];
        p.pos.z = o.at[2];
        p.vel.x = p.vel.y = p.vel.z = 0;
        p.hp = o.hp ?? 100;
        p.shield = o.shield ?? 50;
        p.od = o.od ?? 60;
        p.invuln = 1e9;
        for (const [kind, x, y, z, set] of o.enemies) {
          const e = w.spawnEnemy(kind, { x, y, z });
          e.spawnT = 0;
          e.cd = 0.25;
          Object.assign(e, set ?? {});
        }
        // 出現の演出（光の柱）は出さない: たまった出来事を、画面に渡る前に捨てる
        w.drain();
        // 前の場面のお知らせ（WAVE 1 など）を消す
        document.querySelector('.nr-announce')?.classList.remove('on');
        const toasts = document.querySelector('.nr-toasts');
        if (toasts) toasts.textContent = '';
        N.setInput({ yaw: o.yaw, pitch: o.pitch, weapon: o.weapon });
      }, o);
    /** いちばん近い敵（kind を指定すればその種類）の弱点へ向く。fire を付ければ撃つ */
    const aim = (kind, extra) =>
      page.evaluate(
        ([kind, extra]) => {
          const N = window.__nerau;
          const w = N.world();
          const p = w.player;
          let best = null;
          let bd = 1e9;
          for (const e of w.enemies) {
            if (!e.alive || (kind && e.kind !== kind)) continue;
            const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
            if (d < bd) {
              bd = d;
              best = e;
            }
          }
          if (!best) return;
          const ex = best.pos.x - Math.sin(best.yaw) * best.def.critF;
          const ez = best.pos.z - Math.cos(best.yaw) * best.def.critF;
          const ey = best.pos.y + (best.def.critR > 0 ? best.def.critY : best.def.bodyY);
          const dx = ex - p.pos.x;
          const dz = ez - p.pos.z;
          const dy = ey - (p.pos.y + 1.56);
          N.setInput({ yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), ...extra });
        },
        [kind, extra],
      );
    // 撮った画面は、あとでまとめて JPEG にする（別のページを開くと、ゲームのページが裏に回って止まるため）
    const taken = [];
    const snap = async (file, w, h, quality) => {
      if ((await page.evaluate(() => window.__nerau.state().scene)) === 'pause') throw new Error(`${file}: ゲームが止まっています`);
      taken.push({ file, w, h, quality, png: await page.screenshot({ type: 'png' }) });
    };

    // 1) ポスター: 炉心を背に迫る敵の群れ。パルスライフルで撃っている
    await stage({
      wave: 7,
      score: 46120,
      combo: 12,
      od: 72,
      at: [3, 0, 17.5],
      yaw: 0.17,
      pitch: 0.1,
      weapon: 'rifle',
      enemies: [
        ['drone', 1.5, 2.7, 8.7],
        ['drone', -4, 6, 8],
        ['drone', 9, 5, 9],
        ['gunner', -4.5, 0, 10.5],
        ['gunner', 8.5, 0, 9],
        // cd2 を大きくして、撮るまでのあいだは飛びかからせない
        ['crawler', -2.5, 0, 9.5, { cd2: 9 }],
        ['crawler', 7, 0, 11, { cd2: 9 }],
        ['tank', -9, 0, 3],
        ['sniper', 14, 0, -2],
      ],
    });
    await waitWorld(0.3);
    await aim('drone', { fire: true });
    await waitWorld(0.35);
    await snap('poster.jpg', 1280, 720, 80);

    // 2) 戦い: プラズマランチャーの爆発に巻きこむ
    await stage({
      wave: 7,
      score: 46120,
      combo: 12,
      od: 100,
      at: [-20, 0, 10],
      yaw: -1.1,
      pitch: 0.03,
      weapon: 'launcher',
      enemies: [
        ['gunner', -8, 0, 4],
        ['gunner', -7.5, 0, 7.6],
        ['gunner', -9.5, 0, 0.5],
        ['tank', -2, 0, 12],
        ['drone', -9, 4.5, 6],
        ['drone', -5, 6, 1],
        ['drone', -12, 5, -2],
        ['bomber', 2, 6, -6],
      ],
    });
    await waitWorld(0.5);
    await aim('gunner', { fire: true });
    await waitWorld(0.1);
    await aim('gunner', {});
    await waitWorld(0.32);
    await snap('shot-fight.jpg', 800, 450, 78);

    // 3) ボス: 装甲を開いて回転レーザーを撃つタイタン・コア
    await stage({
      wave: 5,
      score: 27800,
      combo: 3,
      od: 85,
      at: [4, 0, 21],
      yaw: 0.2,
      pitch: 0.34,
      weapon: 'rail',
      enemies: [
        ['boss', 1, 7, 6, { state: 3, t: 1.4, seq: 3, cd: 9, laser: 1.2, laserOn: 1, open: 1, tell: 1 }],
        ['drone', -8, 5, 11],
        ['drone', 10, 6, 9],
      ],
    });
    await waitWorld(0.7);
    await aim('boss', { fire: true });
    await waitWorld(0.12);
    await snap('shot-boss.jpg', 800, 450, 78);

    // 4) 強化カードを選ぶ画面（ノーマルの多くを取り終えたことにして、レアやエピックも並ぶようにする）
    await page.evaluate(() => {
      const w = window.__nerau.world();
      window.__nerau.setInput(null);
      w.waveN = 6;
      Object.assign(w.taken, { damage: 8, firerate: 6, reload: 4, mag: 4, hp: 6, speed: 4, orbs: 3 });
      window.__nerau.clearWave();
    });
    await page.waitForFunction(() => window.__nerau.state().scene === 'choose', null, { timeout: 300_000 });
    await sleep(1500);
    await snap('shot-cards.jpg', 800, 450, 78);
    await page.close();

    const view = await ctx.newPage();
    for (const t of taken) {
      await view.setViewportSize({ width: t.w, height: t.h });
      await view.setContent(`<body style="margin:0"><img src="data:image/png;base64,${t.png.toString('base64')}" style="display:block;width:${t.w}px;height:${t.h}px"></body>`, { waitUntil: 'load' });
      writeFileSync(pub(t.file), await view.screenshot({ type: 'jpeg', quality: t.quality }));
      console.log('wrote public/' + t.file);
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

if (SHOTS) await captureShots();

const poster = existsSync(pub('poster.jpg')) ? `data:image/jpeg;base64,${readFileSync(pub('poster.jpg')).toString('base64')}` : '';
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0b0e17;font-family:'Hiragino Sans','Noto Sans JP','Noto Sans CJK JP',IPAGothic,sans-serif;color:#f2f6ff;overflow:hidden;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(120% 90% at 70% 30%,#1b2a4d 0%,#0b1020 55%,#05070d 100%)}
.bg img{position:absolute;right:0;top:0;height:630px;width:1120px;object-fit:cover}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,#05070d 0%,rgba(5,7,13,.94) 30%,rgba(5,7,13,.55) 56%,rgba(5,7,13,.08) 100%)}
.in{position:absolute;inset:0;padding:64px 70px}
.brand{display:flex;align-items:center;gap:18px;font-weight:800;font-size:54px;letter-spacing:.06em}.brand img{width:84px;height:84px;border-radius:20px}
.brand small{font-size:24px;border:2px solid #45e0ff;border-radius:99px;padding:2px 16px;color:#bff3ff;font-weight:700;letter-spacing:.1em}
h1{font-size:66px;line-height:1.25;margin:54px 0 18px;letter-spacing:.02em}h1 em{font-style:normal;color:#45e0ff}
.sub{font-size:30px;margin:0;font-weight:700;color:#dbe6ff}
.tags{position:absolute;left:70px;bottom:62px;display:flex;gap:14px}
.tags span{font-size:24px;font-weight:800;color:#04121c;background:#45e0ff;border-radius:99px;padding:6px 22px}
.tags span + span{background:#f2f6ff}
</style></head><body><div class="bg">${poster ? `<img src="${poster}">` : ''}</div><div class="shade"></div>
<div class="in"><div class="brand"><img src="${svgUrl}">Nerau<small>ねらう</small></div>
<h1>ねらって、よけて、<br><em>生きのびろ。</em></h1>
<p class="sub">ブラウザで遊べる 3D シューティング（FPS）</p></div>
<div class="tags"><span>無料</span><span>インストール不要</span><span>登録なし</span></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0b0e17"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const shot = async (html, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(pub(file), await page.screenshot(file.endsWith('.jpg') ? { type: 'jpeg', quality: 86 } : { type: 'png' }));
    await page.close();
    console.log('wrote public/' + file);
  };
  await shot(og, 1200, 630, 'og.jpg');
  await shot(icon(192, 12), 192, 192, 'icon-192.png');
  await shot(icon(512, 40), 512, 512, 'icon-512.png');
  await shot(icon(180, 6), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
