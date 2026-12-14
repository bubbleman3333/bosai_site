/**
 * 戦いのあいだの画面表示（体力・弾・スコア・レーダー・お知らせ・ダメージの数字）。
 * DOM で作り、値が変わったときだけ書きかえる。飾りなので読み上げの対象にはしない。
 */
import { ENEMIES } from '../sim/defs.ts';
import { WEAPONS, WEAPON_ORDER, type WeaponId } from '../sim/weapons.ts';
import { COMBO_TIME, DASH_CD, type Enemy, type Ev, type World } from '../sim/world.ts';

export type Projector = (x: number, y: number, z: number, out: { x: number; y: number }) => boolean;

type Num = { el: HTMLElement; life: number; max: number; x: number; y: number; z: number; rise: number };
type Dir = { el: HTMLElement; life: number; yaw: number };
type Note = { title: string; sub: string; time: number; cls: string };

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

const fmt = (n: number) => Math.round(n).toLocaleString('ja-JP');
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export class Hud {
  readonly root: HTMLElement;
  showNumbers = true;
  private readonly score = el('b');
  private readonly combo = el('span', 'nr-combo');
  private readonly comboBar = el('i');
  private readonly wave = el('b');
  private readonly remain = el('small');
  private readonly radar = el('canvas', 'nr-radar');
  private readonly rctx: CanvasRenderingContext2D;
  private readonly boss = el('div', 'nr-boss');
  private readonly bossBar = el('i');
  private readonly cross = el('div', 'nr-cross');
  private readonly marker = el('div', 'nr-marker');
  private readonly reload = el('div', 'nr-reload');
  private readonly reloadBar = el('i');
  private readonly target = el('div', 'nr-target');
  private readonly targetName = el('span');
  private readonly targetBar = el('i');
  private readonly announce = el('div', 'nr-announce');
  private readonly annTitle = el('b');
  private readonly annSub = el('span');
  private readonly toasts = el('div', 'nr-toasts');
  private readonly hp = el('div', 'nr-bar nr-hp');
  private readonly hpBar = el('i');
  private readonly hpText = el('span');
  private readonly sh = el('div', 'nr-bar nr-sh');
  private readonly shBar = el('i');
  private readonly dash = el('div', 'nr-dash');
  private readonly od = el('div', 'nr-od');
  private readonly odBar = el('i');
  private readonly odText = el('span');
  private readonly wname = el('span', 'nr-wname');
  private readonly ammo = el('b');
  private readonly mag = el('small');
  private readonly slots = el('div', 'nr-slots');
  private readonly slotEls = {} as Record<WeaponId, HTMLElement>;
  private readonly nums: Num[] = [];
  private readonly dirs: Dir[] = [];
  private readonly numLayer = el('div', 'nr-nums');
  private readonly dirLayer = el('div', 'nr-dirs');
  private readonly hint = el('div', 'nr-hint');
  private readonly fps = el('div', 'nr-fps');
  private readonly queue: Note[] = [];
  private noteT = 0;
  private markerT = 0;
  private hintT = 0;
  private hints: string[] = [];
  private readonly cache: Record<string, string | number> = {};
  private readonly pt = { x: 0, y: 0 };
  private odKey = 'F';

  constructor(parent: HTMLElement) {
    const root = el('div', 'nr-hud');
    root.setAttribute('aria-hidden', 'true');
    this.root = root;

    const tl = el('div', 'nr-tl');
    const sc = el('div', 'nr-score');
    sc.append(el('small', '', 'SCORE'), this.score);
    this.combo.append(el('em'), this.comboBar);
    tl.append(sc, this.combo);

    const tc = el('div', 'nr-tc');
    tc.append(el('small', '', 'WAVE'), this.wave, this.remain);
    this.boss.append(el('span', '', ENEMIES.boss.name), (() => {
      const d = el('div');
      d.append(this.bossBar);
      return d;
    })());

    this.radar.width = 132;
    this.radar.height = 132;
    this.rctx = this.radar.getContext('2d')!;

    for (const c of ['t', 'b', 'l', 'r']) this.cross.append(el('i', `nr-c${c}`));
    this.cross.append(el('i', 'nr-cdot'));
    this.reload.append(this.reloadBar);
    const tb = el('div');
    tb.append(this.targetBar);
    this.target.append(this.targetName, tb);
    this.announce.append(this.annTitle, this.annSub);

    const bl = el('div', 'nr-bl');
    this.hp.append(this.hpBar, this.hpText);
    this.sh.append(this.shBar);
    bl.append(this.sh, this.hp, this.dash);

    const bc = el('div', 'nr-bc');
    this.od.append(this.odBar);
    bc.append(this.od, this.odText);

    const br = el('div', 'nr-br');
    const am = el('div', 'nr-ammo');
    am.append(this.ammo, this.mag);
    for (const id of WEAPON_ORDER) {
      const s = el('span', '', `${WEAPONS[id].key} ${WEAPONS[id].code}`);
      s.style.setProperty('--c', hex(WEAPONS[id].color));
      this.slotEls[id] = s;
      this.slots.append(s);
    }
    br.append(this.wname, am, this.slots);

    root.append(tl, tc, this.radar, this.boss, this.dirLayer, this.numLayer, this.cross, this.marker, this.reload, this.target, this.announce, this.toasts, bl, bc, br, this.hint, this.fps);
    parent.append(root);
    this.setVisible(false);
  }

  setVisible(on: boolean): void {
    this.root.hidden = !on;
  }

  setDebug(on: boolean): void {
    this.fps.hidden = !on;
  }

  /** 操作の案内に出すキーの名前（機器で変わる） */
  setDevice(device: 'mouse' | 'gamepad' | 'touch'): void {
    this.odKey = device === 'mouse' ? 'F キー' : device === 'gamepad' ? 'Y ボタン' : 'OD ボタン';
  }

  private set(key: string, value: string | number, apply: (v: string) => void): void {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    apply(String(value));
  }

  /** 出ている大きなお知らせを消す（メニューを重ねるとき。順番待ちのお知らせは残す） */
  hush(): void {
    this.noteT = 0;
    this.announce.classList.remove('on');
  }

  reset(): void {
    this.queue.length = 0;
    this.noteT = 0;
    this.announce.classList.remove('on');
    this.toasts.textContent = '';
    for (const n of this.nums) n.el.remove();
    this.nums.length = 0;
    for (const d of this.dirs) d.el.remove();
    this.dirs.length = 0;
    this.hint.classList.remove('on');
    this.hints = [];
    this.hintT = 0;
    for (const k of Object.keys(this.cache)) delete this.cache[k];
  }

  /** 画面中央の大きなお知らせ（順番に出す） */
  note(title: string, sub = '', time = 2.2, cls = ''): void {
    this.queue.push({ title, sub, time, cls });
  }

  toast(text: string, cls = ''): void {
    const t = el('div', `nr-toast ${cls}`, text);
    this.toasts.append(t);
    while (this.toasts.childElementCount > 4) this.toasts.firstElementChild?.remove();
    window.setTimeout(() => t.remove(), 4200);
  }

  /** はじめての人向けの操作の案内を、順番に出す */
  showHints(list: string[]): void {
    this.hints = [...list];
    this.hintT = 0.6;
  }

  private number(x: number, y: number, z: number, text: string, cls: string, life = 0.75): void {
    let n = this.nums.find((v) => v.life <= 0);
    if (!n) {
      if (this.nums.length >= 28) return;
      n = { el: el('span'), life: 0, max: 1, x: 0, y: 0, z: 0, rise: 0 };
      this.numLayer.append(n.el);
      this.nums.push(n);
    }
    n.el.className = cls;
    n.el.textContent = text;
    n.life = life;
    n.max = life;
    n.x = x + (Math.random() - 0.5) * 0.5;
    n.y = y + 0.3;
    n.z = z + (Math.random() - 0.5) * 0.5;
    n.rise = 0;
  }

  handle(ev: Ev, world: World): void {
    switch (ev.t) {
      case 'hit':
        this.markerT = ev.kill ? 0.28 : 0.14;
        this.marker.className = `nr-marker on${ev.kill ? ' kill' : ev.crit ? ' crit' : ''}`;
        if (this.showNumbers) this.number(ev.x, ev.y, ev.z, String(Math.max(1, Math.round(ev.dmg))), ev.crit ? 'crit' : '');
        break;
      case 'die':
        if (ev.score > 0) this.number(ev.x, ev.y + 0.6, ev.z, `+${fmt(ev.score)}`, 'score', 1.1);
        break;
      case 'hurt': {
        if (ev.angle === 0 && ev.dmg < 1) break;
        let d = this.dirs.find((v) => v.life <= 0);
        if (!d) {
          if (this.dirs.length >= 6) break;
          d = { el: el('i'), life: 0, yaw: 0 };
          this.dirLayer.append(d.el);
          this.dirs.push(d);
        }
        d.life = 1;
        d.yaw = world.player.yaw + ev.angle;
        d.el.className = ev.shield ? 'sh' : '';
        break;
      }
      case 'wave':
        if (ev.boss) this.note('WARNING', `${ENEMIES.boss.name} 接近`, 3, 'boss');
        else this.note(`WAVE ${ev.n}`, ev.n === 1 ? '光っている部分が弱点' : '', 1.9);
        break;
      case 'clear':
        this.note('WAVE CLEAR', `ボーナス +${fmt(ev.bonus)}${ev.perfect ? '（ノーダメージ ×1.5）' : ''}`, 2.3, 'clear');
        break;
      case 'countdown':
        this.note(String(ev.n), '', 0.75, 'count');
        break;
      case 'unlock':
        this.toast(`新しい武器: ${WEAPONS[ev.weapon].name}（${WEAPONS[ev.weapon].key} キー / ホイール）`, 'good');
        break;
      case 'combo':
        if (ev.n === 5 || ev.n === 10 || ev.n === 20 || ev.n === 30) this.toast(`${ev.n} コンボ！ スコア ×${world.comboMult.toFixed(1)}`, 'good');
        break;
      case 'od':
        if (ev.on) this.note('OVERDRIVE', '時間がゆっくり流れる', 1.4, 'od');
        break;
      case 'laststand':
        this.toast('危険！ 体力が残りわずか', 'bad');
        break;
      case 'boss':
        if (ev.what === 'phase2') this.toast(`${ENEMIES.boss.name} が暴走を始めた`, 'bad');
        else if (ev.what === 'laser') this.toast('回転レーザー: ジャンプで越えるか、高台へ', 'bad');
        else if (ev.what === 'dead') this.note('BOSS DESTROYED', '', 2.6, 'clear');
        break;
      default:
        break;
    }
  }

  /** pxPerRad: 画面の中央で、視線の角度 1 ラジアンが何ピクセルにあたるか（照準の開きに使う） */
  update(world: World, dt: number, project: Projector, target: Enemy | null, pxPerRad: number, fps: number, info: string): void {
    const p = world.player;
    const m = world.mods;
    const ws = p.weapons[p.weapon];
    const def = WEAPONS[p.weapon];

    this.set('score', Math.round(world.score), (v) => (this.score.textContent = Number(v).toLocaleString('ja-JP')));
    const combo = world.combo >= 2;
    this.set('combo', combo ? `${world.combo} COMBO ×${world.comboMult.toFixed(1)}` : '', (v) => {
      this.combo.classList.toggle('on', v !== '');
      (this.combo.firstElementChild as HTMLElement).textContent = v;
    });
    if (combo) this.comboBar.style.transform = `scaleX(${Math.max(0, world.comboT / COMBO_TIME).toFixed(3)})`;

    this.set('wave', world.waveN || 1, (v) => (this.wave.textContent = v));
    const left = world.phase === 'fight' ? `残り ${world.remaining}` : world.phase === 'clear' ? 'クリア' : '準備';
    this.set('remain', left, (v) => (this.remain.textContent = v));

    const boss = world.boss;
    this.set('boss', boss ? 1 : 0, (v) => this.boss.classList.toggle('on', v === '1'));
    if (boss) {
      this.bossBar.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp).toFixed(3)})`;
      this.set('bossp', boss.phase, (v) => this.boss.classList.toggle('p2', v === '2'));
    }

    // 体力・シールド
    this.set('hp', Math.ceil(p.hp), (v) => (this.hpText.textContent = `${v} / ${m.maxHp}`));
    this.set('hpmax', m.maxHp, (v) => (this.hpText.textContent = `${Math.ceil(p.hp)} / ${v}`));
    this.hpBar.style.transform = `scaleX(${Math.max(0, p.hp / m.maxHp).toFixed(3)})`;
    this.shBar.style.transform = `scaleX(${Math.max(0, m.maxShield > 0 ? p.shield / m.maxShield : 0).toFixed(3)})`;
    this.set('low', p.hp / m.maxHp < 0.3 ? 1 : 0, (v) => this.hp.classList.toggle('low', v === '1'));

    // ダッシュ
    this.set('dashN', m.dashCharges, (v) => {
      this.dash.textContent = '';
      for (let i = 0; i < Number(v); i++) this.dash.append(el('i'));
    });
    for (let i = 0; i < this.dash.childElementCount; i++) {
      const pip = this.dash.children[i] as HTMLElement;
      const k = i < p.dashCharges ? 1 : i === p.dashCharges ? 1 - p.dashRecharge / DASH_CD : 0;
      pip.style.setProperty('--k', k.toFixed(2));
      pip.classList.toggle('on', k >= 1);
    }

    // オーバードライブ
    const odOn = p.odT > 0;
    const odK = odOn ? p.odT / m.odDuration : p.od / 100;
    this.odBar.style.transform = `scaleX(${Math.max(0, Math.min(1, odK)).toFixed(3)})`;
    const odState = odOn ? 2 : p.od >= 100 ? 1 : 0;
    this.set('od', `${odState}${this.odKey}`, () => {
      this.od.classList.toggle('full', odState === 1);
      this.od.classList.toggle('active', odState === 2);
      this.odText.textContent = odState === 1 ? `${this.odKey}でオーバードライブ` : odState === 2 ? 'OVERDRIVE' : 'OVERDRIVE';
      this.odText.classList.toggle('on', odState !== 0);
    });

    // 武器
    this.set('weapon', p.weapon, () => {
      this.wname.textContent = def.name;
      this.wname.style.color = hex(def.color);
      this.cross.className = `nr-cross w-${p.weapon}`;
    });
    const reloading = ws.reloadT > 0;
    this.set('ammo', reloading ? -1 : ws.ammo, (v) => {
      this.ammo.textContent = v === '-1' ? '装填中' : v;
      this.ammo.classList.toggle('low', v !== '-1' && Number(v) <= Math.ceil(world.magSize * 0.25));
      this.ammo.classList.toggle('rel', v === '-1');
    });
    this.set('mag', world.magSize, (v) => (this.mag.textContent = `/ ${v}`));
    this.set('reloading', reloading ? 1 : 0, (v) => this.reload.classList.toggle('on', v === '1'));
    if (reloading) this.reloadBar.style.transform = `scaleX(${(1 - ws.reloadT / ws.reloadDur).toFixed(3)})`;
    let slotKey = '';
    for (const id of WEAPON_ORDER) slotKey += p.weapons[id].unlocked ? (id === p.weapon ? '2' : '1') : '0';
    this.set('slots', slotKey, (v) => {
      WEAPON_ORDER.forEach((id, i) => {
        this.slotEls[id].className = v[i] === '2' ? 'cur' : v[i] === '1' ? '' : 'lock';
      });
    });

    // 照準: 弾のばらつきに合わせて開く
    const spread = (def.spread + p.bloom) * (1 - 0.6 * p.zoom) * (p.onGround ? 1 : 1.2);
    const gap = Math.max(3, Math.min(90, spread * pxPerRad)) + (def.pellets > 1 ? 3 : 0);
    this.cross.style.setProperty('--gap', `${gap.toFixed(1)}px`);
    this.set('zoomed', p.zoom > 0.6 && p.weapon === 'rail' ? 1 : 0, (v) => this.cross.classList.toggle('scope', v === '1'));

    if (this.markerT > 0) {
      this.markerT -= dt;
      if (this.markerT <= 0) this.marker.className = 'nr-marker';
    }

    // ねらっている敵の名前と体力
    this.set('target', target ? target.id : 0, (v) => {
      this.target.classList.toggle('on', v !== '0');
      if (target) this.targetName.textContent = target.def.name;
    });
    if (target) this.targetBar.style.transform = `scaleX(${Math.max(0, target.hp / target.maxHp).toFixed(3)})`;

    // お知らせ
    if (this.noteT > 0) {
      this.noteT -= dt;
      if (this.noteT <= 0) this.announce.classList.remove('on');
    } else if (this.queue.length) {
      const n = this.queue.shift()!;
      this.annTitle.textContent = n.title;
      this.annSub.textContent = n.sub;
      this.announce.className = `nr-announce on ${n.cls}`;
      // 同じ文字でもアニメーションをやり直す
      void this.announce.offsetWidth;
      this.noteT = n.time;
    }

    if (this.hints.length || this.hintT > 0) {
      this.hintT -= dt;
      if (this.hintT <= 0) {
        const next = this.hints.shift();
        if (next) {
          this.hint.textContent = next;
          this.hint.classList.add('on');
          this.hintT = 5.5;
        } else this.hint.classList.remove('on');
      }
    }

    // ダメージの数字（世界の位置に重ねる）
    for (const n of this.nums) {
      if (n.life <= 0) continue;
      n.life -= dt;
      if (n.life <= 0) {
        n.el.style.opacity = '0';
        continue;
      }
      n.rise += dt * 1.3;
      if (project(n.x, n.y + n.rise, n.z, this.pt)) {
        n.el.style.transform = `translate(${this.pt.x.toFixed(1)}px, ${this.pt.y.toFixed(1)}px) translate(-50%, -50%)`;
        n.el.style.opacity = Math.min(1, (n.life / n.max) * 2.2).toFixed(2);
      } else n.el.style.opacity = '0';
    }

    // 被弾の方向
    for (const d of this.dirs) {
      if (d.life <= 0) continue;
      d.life -= dt * 0.9;
      if (d.life <= 0) {
        d.el.style.opacity = '0';
        continue;
      }
      d.el.style.opacity = Math.min(1, d.life * 1.6).toFixed(2);
      d.el.style.transform = `rotate(${(-(d.yaw - p.yaw)).toFixed(3)}rad)`;
    }

    this.drawRadar(world);
    if (!this.fps.hidden) this.set('fps', `${Math.round(fps)} fps ${info}`, (v) => (this.fps.textContent = v));
  }

  private drawRadar(world: World): void {
    const c = this.rctx;
    const S = 132;
    const R = 62;
    const range = 46;
    const p = world.player;
    c.clearRect(0, 0, S, S);
    c.save();
    c.translate(S / 2, S / 2);
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.fillStyle = 'rgba(6,12,24,0.55)';
    c.fill();
    c.strokeStyle = 'rgba(110,220,255,0.5)';
    c.lineWidth = 1.5;
    c.stroke();
    c.clip();
    const cy = Math.cos(p.yaw);
    const sy = Math.sin(p.yaw);
    const k = R / range;
    const map = (x: number, z: number): [number, number] => {
      const dx = x - p.pos.x;
      const dz = z - p.pos.z;
      return [(dx * cy - dz * sy) * k, (dx * sy + dz * cy) * k];
    };
    // アリーナの外周
    const H = world.level.half;
    c.beginPath();
    [[-H, -H], [H, -H], [H, H], [-H, H]].forEach(([x, z], i) => {
      const [rx, ry] = map(x, z);
      if (i === 0) c.moveTo(rx, ry);
      else c.lineTo(rx, ry);
    });
    c.closePath();
    c.strokeStyle = 'rgba(110,220,255,0.28)';
    c.lineWidth = 1;
    c.stroke();
    const [ox, oy] = map(0, 0);
    c.fillStyle = 'rgba(110,220,255,0.5)';
    c.fillRect(ox - 2.5, oy - 2.5, 5, 5);
    for (const o of world.pickups) {
      const [x, y] = map(o.pos.x, o.pos.z);
      c.fillStyle = '#5dff9b';
      c.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    c.restore();
    c.save();
    c.translate(S / 2, S / 2);
    for (const e of world.enemies) {
      let [x, y] = map(e.pos.x, e.pos.z);
      const d = Math.hypot(x, y);
      const out = d > R - 5;
      if (out) {
        x = (x / d) * (R - 5);
        y = (y / d) * (R - 5);
      }
      const r = e.kind === 'boss' ? 6 : e.kind === 'tank' ? 4.2 : 2.8;
      c.beginPath();
      c.arc(x, y, out ? r * 0.7 : r, 0, Math.PI * 2);
      c.fillStyle = e.tell > 0.6 ? '#ffffff' : hex(e.def.color);
      c.globalAlpha = out ? 0.6 : 1;
      c.fill();
    }
    c.globalAlpha = 1;
    // 自分（上が前）
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(4.5, 5);
    c.lineTo(-4.5, 5);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();
  }
}
