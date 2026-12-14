/**
 * メニュー（タイトル・強化カード・ポーズ・設定・結果）。ふつうのボタンと入力部品で作り、キーボードだけでも操作できる。
 */
import { DIFFICULTIES, DIFFICULTY_ORDER, type Difficulty } from '../sim/defs.ts';
import type { UpgradeDef } from '../sim/upgrades.ts';
import type { Stats } from '../sim/world.ts';
import { formatTime, type Records, type Settings } from '../../lib/storage.ts';
import { el } from './hud.ts';

export type MenuHandlers = {
  onStart: (difficulty: Difficulty) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onChoose: (index: number) => void;
  onSettings: (s: Settings) => void;
  onFullscreen: () => void;
  /** ゲームを閉じてページにもどる */
  onExit: () => void;
  onSound: (kind: 'hover' | 'click' | 'back') => void;
};

export type ResultInfo = { wave: number; score: number; stats: Stats; difficulty: Difficulty; isBest: boolean; best: number };

const QUALITY_LABELS: Array<[Settings['quality'], string]> = [
  ['auto', '自動'],
  ['low', '軽い'],
  ['medium', '標準'],
  ['high', '高い'],
  ['ultra', '最高'],
];

const RARITY_LABEL = { common: 'ノーマル', rare: 'レア', epic: 'エピック' } as const;

let uid = 0;

export class Menus {
  readonly root: HTMLElement;
  private readonly h: MenuHandlers;
  private settings: Settings;
  private records: Records;
  private screen: 'none' | 'title' | 'pause' | 'choose' | 'over' = 'none';
  private settingsFrom: 'title' | 'pause' = 'title';
  private touch = false;

  constructor(parent: HTMLElement, settings: Settings, records: Records, handlers: MenuHandlers) {
    this.root = el('div', 'nr-menu');
    this.root.hidden = true;
    this.h = handlers;
    this.settings = settings;
    this.records = records;
    parent.append(this.root);
  }

  get current(): string {
    return this.screen;
  }

  setRecords(r: Records): void {
    this.records = r;
  }

  setTouch(on: boolean): void {
    this.touch = on;
  }

  private button(label: string, cls: string, fn: () => void, sound: 'click' | 'back' = 'click'): HTMLButtonElement {
    const b = el('button', `nr-btn ${cls}`, label);
    b.type = 'button';
    b.addEventListener('click', () => {
      this.h.onSound(sound);
      fn();
    });
    b.addEventListener('pointerenter', () => this.h.onSound('hover'));
    return b;
  }

  private show(screen: Menus['screen'], label: string, ...children: Array<HTMLElement | null>): void {
    this.screen = screen;
    this.root.textContent = '';
    this.root.className = `nr-menu nr-${screen}`;
    const panel = el('div', 'nr-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', label);
    for (const c of children) if (c) panel.append(c);
    this.root.append(panel);
    this.root.hidden = false;
    const first = panel.querySelector<HTMLElement>('[data-focus]') ?? panel.querySelector<HTMLElement>('button');
    first?.focus({ preventScroll: true });
  }

  hide(): void {
    this.screen = 'none';
    this.root.hidden = true;
    this.root.textContent = '';
  }

  // ------------------------------------------------------------------ ゲームパッドでの操作
  private focusables(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('button, input, select')];
  }

  /** 次（+1）・前（-1）の部品へ移る */
  moveFocus(d: number): void {
    const list = this.focusables();
    if (!list.length) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    list[(i + d + list.length) % list.length].focus({ preventScroll: false });
  }

  /** 左右: スライダーや選択肢は値を変え、ボタンは隣へ移る */
  adjust(d: number): void {
    const a = document.activeElement;
    if (a instanceof HTMLInputElement && a.type === 'range') {
      if (d > 0) a.stepUp();
      else a.stepDown();
      a.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (a instanceof HTMLSelectElement) {
      a.selectedIndex = Math.max(0, Math.min(a.options.length - 1, a.selectedIndex + d));
      a.dispatchEvent(new Event('change', { bubbles: true }));
    } else this.moveFocus(d);
  }

  /** いま選んでいる部品を押す */
  activate(): void {
    const a = document.activeElement;
    if (a instanceof HTMLElement && this.root.contains(a)) a.click();
  }

  // ------------------------------------------------------------------ タイトル
  title(): void {
    const s = this.settings;
    const head = el('div', 'nr-logo');
    head.append(el('h2', '', 'NERAU'), el('p', '', '軌道砦を守りぬけ — 敵の波を倒し、強化を選んで、どこまで生き残れるか'));

    const diff = el('div', 'nr-diff');
    diff.setAttribute('role', 'radiogroup');
    diff.setAttribute('aria-label', '難しさ');
    const desc = el('p', 'nr-diffdesc');
    const best = el('p', 'nr-best');
    const refresh = () => {
      desc.textContent = DIFFICULTIES[s.difficulty].desc;
      const b = this.records.best[s.difficulty];
      best.textContent = b ? `自己ベスト（${DIFFICULTIES[s.difficulty].name}）: ウェーブ ${b.wave}・スコア ${b.score.toLocaleString('ja-JP')}` : 'まだ記録がありません。まずは 1 戦';
      for (const b2 of diff.querySelectorAll('button')) {
        const on = b2.dataset.d === s.difficulty;
        b2.setAttribute('aria-checked', String(on));
        b2.classList.toggle('on', on);
      }
    };
    for (const d of DIFFICULTY_ORDER) {
      const b = this.button(DIFFICULTIES[d].name, 'nr-chip', () => {
        s.difficulty = d;
        this.h.onSettings(s);
        refresh();
      });
      b.dataset.d = d;
      b.setAttribute('role', 'radio');
      diff.append(b);
    }
    refresh();

    const start = this.button('出撃する', 'nr-primary', () => this.h.onStart(s.difficulty));
    start.dataset.focus = '1';
    const row = el('div', 'nr-row');
    row.append(
      this.button('設定', '', () => this.settingsPanel('title')),
      this.button('全画面', '', () => this.h.onFullscreen()),
      this.button('ページにもどる', '', () => this.h.onExit(), 'back'),
    );

    const keys = el('ul', 'nr-keys');
    const list = this.touch
      ? [
          ['左側をなぞる', '移動'],
          ['右側をなぞる', 'ねらう'],
          ['FIRE', '撃つ（押したままなぞってねらえる）'],
          ['JUMP / DASH', 'ジャンプ / ダッシュ（その間は無敵）'],
          ['OD', 'オーバードライブ（ゲージ満タンで）'],
        ]
      : [
          ['W A S D', '移動'],
          ['マウス', 'ねらう / 左クリックで撃つ / 右クリックでのぞく'],
          ['Space', 'ジャンプ（空中でもう 1 回）'],
          ['Shift', 'ダッシュ（その間は無敵）'],
          ['1〜4 / ホイール', '武器を切りかえる'],
          ['R / F', 'リロード / オーバードライブ'],
          ['Esc / P', 'ポーズ'],
        ];
    for (const [k, v] of list) {
      const li = el('li');
      li.append(el('kbd', '', k), el('span', '', v));
      keys.append(li);
    }
    const note = el('p', 'nr-note', '音が出ます。強い光や点滅が苦手な方は、設定の「光と揺れをひかえる」をオンにしてください。');
    this.show('title', 'タイトルメニュー', head, diff, desc, start, best, row, keys, note);
  }

  // ------------------------------------------------------------------ 設定
  private slider(label: string, min: number, max: number, step: number, value: number, fmtv: (v: number) => string, apply: (v: number) => void): HTMLElement {
    const id = `nr-s${++uid}`;
    const wrap = el('div', 'nr-field');
    const lab = el('label', '', label);
    lab.htmlFor = id;
    const input = el('input');
    input.type = 'range';
    input.id = id;
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    const out = el('output', '', fmtv(value));
    out.htmlFor.add(id);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      out.textContent = fmtv(v);
      apply(v);
      this.h.onSettings(this.settings);
    });
    wrap.append(lab, input, out);
    return wrap;
  }

  private toggle(label: string, value: boolean, apply: (v: boolean) => void): HTMLElement {
    const id = `nr-s${++uid}`;
    const wrap = el('div', 'nr-field nr-check');
    const input = el('input');
    input.type = 'checkbox';
    input.id = id;
    input.checked = value;
    const lab = el('label', '', label);
    lab.htmlFor = id;
    input.addEventListener('change', () => {
      apply(input.checked);
      this.h.onSettings(this.settings);
      this.h.onSound('click');
    });
    wrap.append(input, lab);
    return wrap;
  }

  settingsPanel(from: 'title' | 'pause'): void {
    this.settingsFrom = from;
    const s = this.settings;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const qid = `nr-s${++uid}`;
    const qwrap = el('div', 'nr-field');
    const qlab = el('label', '', '画質');
    qlab.htmlFor = qid;
    const sel = el('select');
    sel.id = qid;
    for (const [v, name] of QUALITY_LABELS) {
      const o = el('option', '', name);
      o.value = v;
      o.selected = s.quality === v;
      sel.append(o);
    }
    sel.addEventListener('change', () => {
      s.quality = sel.value as Settings['quality'];
      this.h.onSettings(s);
    });
    qwrap.append(qlab, sel, el('output', '', ''));
    const back = this.button('もどる', 'nr-primary', () => this.closeSettings(), 'back');
    back.dataset.focus = '1';
    const grid = el('div', 'nr-fields');
    grid.append(
      this.slider('マウス・スティックの感度', 0.2, 3, 0.05, s.sensitivity, (v) => v.toFixed(2), (v) => (s.sensitivity = v)),
      this.slider('視野の広さ', 55, 95, 1, s.fov, (v) => `${v}°`, (v) => (s.fov = v)),
      this.slider('全体の音量', 0, 1, 0.01, s.master, pct, (v) => (s.master = v)),
      this.slider('音楽', 0, 1, 0.01, s.music, pct, (v) => (s.music = v)),
      this.slider('効果音', 0, 1, 0.01, s.sfx, pct, (v) => (s.sfx = v)),
      qwrap,
      this.toggle('上下の視点操作を逆にする', s.invertY, (v) => (s.invertY = v)),
      this.toggle('光と揺れをひかえる（点滅・画面の揺れを弱く）', s.reduceFlash, (v) => (s.reduceFlash = v)),
      this.toggle('ダメージの数字を出す', s.damageNumbers, (v) => (s.damageNumbers = v)),
    );
    this.show(from, '設定', el('h2', 'nr-h', '設定'), grid, back);
  }

  private closeSettings(): void {
    if (this.settingsFrom === 'title') this.title();
    else this.pause();
  }

  /** Esc で 1 つ前にもどる。もどれたら true */
  back(): boolean {
    if (this.root.querySelector('.nr-fields')) {
      this.h.onSound('back');
      this.closeSettings();
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ ポーズ
  pause(reason = ''): void {
    const resume = this.button('つづける', 'nr-primary', () => this.h.onResume());
    resume.dataset.focus = '1';
    const col = el('div', 'nr-col');
    col.append(
      resume,
      this.button('設定', '', () => this.settingsPanel('pause')),
      this.button('全画面', '', () => this.h.onFullscreen()),
      this.button('最初からやり直す', '', () => this.h.onRestart()),
      this.button('タイトルへもどる', '', () => this.h.onTitle(), 'back'),
    );
    this.show('pause', 'ポーズメニュー', el('h2', 'nr-h', 'ポーズ中'), reason ? el('p', 'nr-note', reason) : null, col);
  }

  // ------------------------------------------------------------------ 強化カード
  choose(offer: readonly UpgradeDef[], taken: Record<string, number>, nextWave: number): void {
    const cards = el('div', 'nr-cards');
    offer.forEach((u, i) => {
      const b = this.button('', `nr-card nr-${u.rarity}`, () => this.h.onChoose(i));
      const lv = (taken[u.id] ?? 0) + 1;
      b.append(el('small', '', `${i + 1}　${RARITY_LABEL[u.rarity]}`), el('b', '', u.name), el('span', '', u.desc), el('em', '', u.max > 1 ? `Lv ${lv} / ${u.max}` : '1 回かぎり'));
      if (i === 0) b.dataset.focus = '1';
      cards.append(b);
    });
    this.show('choose', '強化の選択', el('h2', 'nr-h', '強化を 1 つ選ぶ'), el('p', 'nr-note', `クリック、または 1〜${offer.length} のキーで選ぶと、ウェーブ ${nextWave} が始まります。体力以外は全回復します。`), cards);
  }

  // ------------------------------------------------------------------ 結果
  over(r: ResultInfo): void {
    const st = r.stats;
    const acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
    const grid = el('dl', 'nr-stats');
    const rows: Array<[string, string]> = [
      ['到達ウェーブ', String(r.wave)],
      ['スコア', r.score.toLocaleString('ja-JP')],
      ['倒した数', String(st.kills)],
      ['命中率', `${acc}%`],
      ['弱点への命中', String(st.crits)],
      ['最大コンボ', String(st.bestCombo)],
      ['生存時間', formatTime(st.time)],
      ['倒したボス', String(st.bosses)],
    ];
    for (const [k, v] of rows) {
      const d = el('div');
      d.append(el('dt', '', k), el('dd', '', v));
      grid.append(d);
    }
    const again = this.button('もう一度', 'nr-primary', () => this.h.onRestart());
    again.dataset.focus = '1';
    const copy = this.button('結果をコピー', '', () => {
      const text = `Nerau（${DIFFICULTIES[r.difficulty].name}）でウェーブ ${r.wave}・スコア ${r.score.toLocaleString('ja-JP')}（${st.kills} 体撃破・命中率 ${acc}%）`;
      void navigator.clipboard?.writeText(text).then(
        () => (copy.textContent = 'コピーしました'),
        () => (copy.textContent = 'コピーできませんでした'),
      );
    });
    const row = el('div', 'nr-row');
    row.append(copy, this.button('タイトルへもどる', '', () => this.h.onTitle(), 'back'));
    const badge = r.isBest ? el('p', 'nr-badge', '自己ベスト更新！') : el('p', 'nr-best', `自己ベスト: ${r.best.toLocaleString('ja-JP')}`);
    this.show('over', '結果', el('h2', 'nr-h', `ウェーブ ${r.wave} で力尽きた`), badge, grid, again, row);
  }
}
