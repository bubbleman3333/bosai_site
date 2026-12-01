/**
 * 画面の状態（名簿・各ツールの設定）と、その保存・共有 URL への出し入れ。
 * 共有 URL は「#k=1.<base64url の JSON>」。「#」より後ろはサーバーへ送られない。
 */
export const TOOLS = ['roulette', 'chusen', 'team', 'amida', 'junban', 'seat', 'bingo', 'dice'] as const;
export type Tool = (typeof TOOLS)[number];

export const TOOL_LABEL: Record<Tool, string> = {
  roulette: 'ルーレット',
  chusen: '抽選',
  team: 'チーム分け',
  amida: 'あみだくじ',
  junban: '順番決め',
  seat: '席替え',
  bingo: 'ビンゴ',
  dice: 'サイコロ・数字',
};
export const TOOL_ICON: Record<Tool, string> = {
  roulette: '🎡',
  chusen: '🎁',
  team: '👥',
  amida: '🪜',
  junban: '🔢',
  seat: '🪑',
  bingo: '🅱️',
  dice: '🎲',
};

export const isTool = (s: unknown): s is Tool => typeof s === 'string' && (TOOLS as readonly string[]).includes(s);

export type RItem = { label: string; weight: number; color: string; /** 当たって除外中 */ out?: boolean };

export const PALETTE = ['#e8505b', '#f9a03f', '#f6d743', '#4caf7d', '#3aa6c9', '#5b6ee1', '#9b5de5', '#f15bb5', '#00b894', '#e17055', '#6c5ce7', '#fdcb6e'];

export type State = {
  roster: string;
  roulette: { items: RItem[]; removeWinner: boolean; duration: number };
  chusen: { count: number; alternates: number; usePrizes: boolean; prizes: string; excludePast: boolean; useWeight: boolean; lowFirst: boolean; reveal: 'one' | 'all' };
  team: { mode: 'count' | 'size'; count: number; size: number; balanceGroup: boolean; balanceLevel: boolean; leaders: string; avoid: string };
  amida: { results: string; density: number };
  junban: { reveal: 'one' | 'all' };
  seat: { rows: number; cols: number; blocked: string[]; front: string; view: 'front' | 'back' };
  bingo: { max: number; called: number[] };
  dice: { mode: 'dice' | 'coin' | 'number'; diceCount: number; sides: number; coinCount: number; min: number; max: number; count: number; unique: boolean; sort: boolean };
};

export const DEFAULT_ITEMS: RItem[] = ['ラーメン', 'カレー', 'お寿司', '焼肉', 'パスタ', 'ハンバーガー'].map((label, i) => ({ label, weight: 1, color: PALETTE[i % PALETTE.length] }));

export function defaultState(): State {
  return {
    roster: '',
    roulette: { items: DEFAULT_ITEMS.map((x) => ({ ...x })), removeWinner: false, duration: 5 },
    chusen: { count: 1, alternates: 0, usePrizes: false, prizes: '1等 旅行券 x1\n2等 お米 5kg x2\n3等 お菓子セット x3', excludePast: true, useWeight: false, lowFirst: true, reveal: 'one' },
    team: { mode: 'count', count: 2, size: 4, balanceGroup: true, balanceLevel: true, leaders: '', avoid: '' },
    amida: { results: '', density: 0.4 },
    junban: { reveal: 'all' },
    seat: { rows: 5, cols: 6, blocked: [], front: '', view: 'front' },
    bingo: { max: 75, called: [] },
    dice: { mode: 'dice', diceCount: 1, sides: 6, coinCount: 1, min: 1, max: 100, count: 1, unique: true, sort: false },
  };
}

const num = (v: unknown, def: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
const str = (v: unknown, def: string, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : def);
const pick = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function items(v: unknown): RItem[] | null {
  if (!Array.isArray(v)) return null;
  const out = v
    .map((x, i): RItem | null => {
      const o = obj(x);
      const label = str(o.label, '', 60).trim();
      if (!label) return null;
      const color = typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : PALETTE[i % PALETTE.length];
      return { label, weight: num(o.weight, 1, 0, 1000), color, ...(o.out === true ? { out: true } : {}) };
    })
    .filter((x): x is RItem => !!x)
    .slice(0, 100);
  return out.length ? out : null;
}

/** 保存されていた値・共有 URL の値を、壊れていても安全な形にそろえる */
export function normalizeState(raw: unknown): State {
  const d = defaultState();
  const o = obj(raw);
  const r = obj(o.roulette);
  const c = obj(o.chusen);
  const t = obj(o.team);
  const a = obj(o.amida);
  const j = obj(o.junban);
  const s = obj(o.seat);
  const b = obj(o.bingo);
  const x = obj(o.dice);
  return {
    roster: str(o.roster, d.roster),
    roulette: { items: items(r.items) ?? d.roulette.items, removeWinner: bool(r.removeWinner, d.roulette.removeWinner), duration: num(r.duration, d.roulette.duration, 1, 15) },
    chusen: {
      count: Math.round(num(c.count, d.chusen.count, 1, 1000)),
      alternates: Math.round(num(c.alternates, d.chusen.alternates, 0, 100)),
      usePrizes: bool(c.usePrizes, d.chusen.usePrizes),
      prizes: str(c.prizes, d.chusen.prizes, 5000),
      excludePast: bool(c.excludePast, d.chusen.excludePast),
      useWeight: bool(c.useWeight, d.chusen.useWeight),
      lowFirst: bool(c.lowFirst, d.chusen.lowFirst),
      reveal: pick(c.reveal, ['one', 'all'] as const, d.chusen.reveal),
    },
    team: {
      mode: pick(t.mode, ['count', 'size'] as const, d.team.mode),
      count: Math.round(num(t.count, d.team.count, 1, 100)),
      size: Math.round(num(t.size, d.team.size, 1, 100)),
      balanceGroup: bool(t.balanceGroup, d.team.balanceGroup),
      balanceLevel: bool(t.balanceLevel, d.team.balanceLevel),
      leaders: str(t.leaders, d.team.leaders, 3000),
      avoid: str(t.avoid, d.team.avoid, 5000),
    },
    amida: { results: str(a.results, d.amida.results, 5000), density: num(a.density, d.amida.density, 0.1, 0.7) },
    junban: { reveal: pick(j.reveal, ['one', 'all'] as const, d.junban.reveal) },
    seat: {
      rows: Math.round(num(s.rows, d.seat.rows, 1, 20)),
      cols: Math.round(num(s.cols, d.seat.cols, 1, 20)),
      blocked: Array.isArray(s.blocked) ? s.blocked.filter((k): k is string => typeof k === 'string' && /^\d{1,2}:\d{1,2}$/.test(k)).slice(0, 400) : [],
      front: str(s.front, d.seat.front, 3000),
      view: pick(s.view, ['front', 'back'] as const, d.seat.view),
    },
    bingo: {
      max: [75, 90, 50, 30].includes(b.max as number) ? (b.max as number) : 75,
      called: Array.isArray(b.called) ? [...new Set(b.called.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 90))] : [],
    },
    dice: {
      mode: pick(x.mode, ['dice', 'coin', 'number'] as const, d.dice.mode),
      diceCount: Math.round(num(x.diceCount, d.dice.diceCount, 1, 20)),
      sides: Math.round(num(x.sides, d.dice.sides, 2, 1000)),
      coinCount: Math.round(num(x.coinCount, d.dice.coinCount, 1, 100)),
      min: num(x.min, d.dice.min, -1e15, 1e15),
      max: num(x.max, d.dice.max, -1e15, 1e15),
      count: Math.round(num(x.count, d.dice.count, 1, 1000)),
      unique: bool(x.unique, d.dice.unique),
      sort: bool(x.sort, d.dice.sort),
    },
  };
}

/* ---------- 共有 URL ---------- */

function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s: string): string {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export type SharePayload = { tool: Tool; state: State };

/** 共有するのは名簿と、選んでいるツールの設定だけ（結果や履歴は入れない） */
export function encodeShare(tool: Tool, st: State): string {
  const part: Record<string, unknown> = { t: tool };
  if (st.roster.trim()) part.roster = st.roster;
  const cfg: Partial<Record<Tool, unknown>> = {
    roulette: { items: st.roulette.items.map(({ label, weight, color }) => ({ label, weight, color })), removeWinner: st.roulette.removeWinner, duration: st.roulette.duration },
    chusen: st.chusen,
    team: st.team,
    amida: st.amida,
    junban: st.junban,
    seat: st.seat,
    bingo: { max: st.bingo.max },
    dice: st.dice,
  };
  part[tool] = cfg[tool];
  return `1.${b64urlEncode(JSON.stringify(part))}`;
}

/** 共有 URL の #k= から読む。読めなければ null */
export function decodeShare(code: string, base: State = defaultState()): SharePayload | null {
  const m = code.match(/^1\.([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  try {
    const o = JSON.parse(b64urlDecode(m[1])) as Record<string, unknown>;
    if (!isTool(o.t)) return null;
    const merged: Record<string, unknown> = { ...base };
    if (typeof o.roster === 'string') merged.roster = o.roster;
    if (o[o.t]) merged[o.t] = { ...(base[o.t] as object), ...obj(o[o.t]) };
    return { tool: o.t, state: normalizeState(merged) };
  } catch {
    return null;
  }
}

export function shareCodeFromHash(hash: string): string | null {
  const m = hash.match(/[#&]k=([^&]+)/);
  return m ? m[1] : null;
}
