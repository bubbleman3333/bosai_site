/** 条件からリストを作る計算（数量・項目の出し分け・条件の変更でチェックを引き継ぐ） */
import type { Cond, Item, ItemIf, List, QtyRule, Season, Template, TplItem } from './types.ts';

/** 月から季節（3〜5 春、6〜8 夏、9〜11 秋、12〜2 冬） */
export function seasonOf(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

const clampInt = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : def;
  return Math.min(max, Math.max(min, n));
};

/** 基準日の既定（YYYY-MM-DD）。today は YYYY-MM-DD */
export function defaultDate(t: Pick<Template, 'dateOffset'>, today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  const off = t.dateOffset ?? 30;
  if (off === 'yearEnd') return m === 12 && d > 30 ? `${y + 1}-12-30` : `${y}-12-30`;
  if (off === 'april') return m < 4 || (m === 4 && d <= 6) ? `${y}-04-06` : `${y + 1}-04-06`;
  const dt = new Date(y, m - 1, d + off);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** テンプレートの既定の条件（季節は今の月から、基準日は今日から） */
export function defaultCond(t: Template, today: string): Cond {
  const month = Number(today.slice(5, 7));
  const c: Partial<Cond> = { ...t.defaults, season: t.defaults.season ?? seasonOf(month), opts: t.options.filter((o) => o.on).map((o) => o.id) };
  if (t.kind === 'todo') c.date = defaultDate(t, today);
  return normalizeCond(t, c);
}

/** 入力された条件を、そのテンプレートで使える範囲にそろえる */
export function normalizeCond(t: Template, c: Partial<Cond>): Cond {
  const d = t.dur;
  const season = (['spring', 'summer', 'autumn', 'winter'] as const).includes(c.season as Season) ? (c.season as Season) : 'spring';
  const ids = new Set(t.options.map((o) => o.id));
  const out: Cond = {
    n: d ? clampInt(c.n ?? t.defaults.n, d.min, d.max, d.min) : 0,
    adults: t.people ? clampInt(c.adults ?? t.defaults.adults, 0, 20, 1) : 1,
    kids: t.people ? clampInt(c.kids ?? t.defaults.kids, 0, 20, 0) : 0,
    season,
    opts: [...new Set((c.opts ?? []).filter((o) => ids.has(o)))],
  };
  if (t.people && out.adults + out.kids === 0) out.adults = 1;
  if (t.people && out.kids === 0 && t.options.some((o) => o.needsKids && out.opts.includes(o.id))) out.kids = 1;
  if (t.kind === 'todo' && c.date && /^\d{4}-\d{2}-\d{2}$/.test(c.date)) out.date = c.date;
  return out;
}

/** 日数（旅行は泊数 + 1） */
export const daysOf = (t: Pick<Template, 'dur'>, c: Cond) => (t.dur ? (t.dur.kind === 'nights' ? c.n + 1 : c.n) : 1);
/** 泊数（日数で数えるテンプレートは 日数 − 1） */
export const nightsOf = (t: Pick<Template, 'dur'>, c: Cond) => (t.dur ? (t.dur.kind === 'nights' ? c.n : Math.max(0, c.n - 1)) : 0);

/** 数量。0 ならリストに入れない */
export function qtyOf(rule: QtyRule | undefined, t: Pick<Template, 'dur'>, c: Cond): number {
  if (!rule) return 1;
  const base = rule.by === 'days' ? daysOf(t, c) : rule.by === 'nights' ? nightsOf(t, c) : 1;
  let per = Math.ceil(base * (rule.n ?? 1) + (rule.add ?? 0));
  if (rule.min !== undefined) per = Math.max(rule.min, per);
  if (rule.max !== undefined) per = Math.min(rule.max, per);
  per = Math.max(0, per);
  const who = rule.who ?? 'group';
  const people = who === 'all' ? c.adults + c.kids : who === 'adults' ? c.adults : who === 'kids' ? c.kids : 1;
  return per * people;
}

/** その条件で項目を入れるか */
export function applies(cond: ItemIf | undefined, c: Cond): boolean {
  if (!cond) return true;
  if (cond.season && !cond.season.includes(c.season)) return false;
  if (cond.kids === true && c.kids < 1) return false;
  if (cond.kids === false && c.kids > 0) return false;
  if (cond.opt && !cond.opt.some((o) => c.opts.includes(o))) return false;
  if (cond.notOpt && cond.notOpt.some((o) => c.opts.includes(o))) return false;
  if (cond.minN !== undefined && c.n < cond.minN) return false;
  return true;
}

export function itemFrom(ti: TplItem, t: Template, c: Cond): Item | null {
  if (!applies(ti.if, c)) return null;
  const qty = qtyOf(ti.qty, t, c);
  if (qty <= 0) return null;
  const it: Item = { id: ti.id, name: ti.name, cat: ti.cat, qty, unit: ti.qty?.unit ?? '', done: false };
  if (ti.note) it.note = ti.note;
  if (ti.due !== undefined) it.due = ti.due;
  return it;
}

/** 条件にあう項目（テンプレートの並び順） */
export function buildItems(t: Template, c: Cond): Item[] {
  return t.items.map((ti) => itemFrom(ti, t, c)).filter((x): x is Item => !!x);
}

export const newId = (prefix = '') => prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

/** 条件の短い説明（2 泊・大人 2 人・子ども 1 人・冬・車） */
export function condText(t: Template, c: Cond): string {
  const parts: string[] = [];
  if (t.dur) parts.push(t.dur.kind === 'nights' ? (c.n === 0 ? '日帰り' : `${c.n}泊${c.n + 1}日`) : `${c.n}日分`);
  if (t.people) parts.push(`大人${c.adults}人${c.kids ? `・子ども${c.kids}人` : ''}`);
  if (t.season) parts.push(({ spring: '春', summer: '夏', autumn: '秋', winter: '冬' } as const)[c.season]);
  for (const o of t.options) if (c.opts.includes(o.id)) parts.push(o.label);
  return parts.join('・');
}

/** テンプレートから新しいリスト。毎回忘れる物には印をつけ、テンプレートに無いものは足す */
export function createList(t: Template, c: Cond, now: number, forgot: { name: string; tpl: string; cat: string }[] = []): List {
  const items = buildItems(t, c);
  const mine = forgot.filter((f) => f.tpl === t.id);
  for (const f of mine) {
    const hit = items.find((i) => i.name === f.name);
    if (hit) hit.star = true;
    else items.push({ id: newId('c'), name: f.name, cat: t.cats.some((x) => x.id === f.cat) ? f.cat : t.cats[0].id, qty: 1, unit: '', done: false, star: true });
  }
  const list: List = { id: newId('l'), title: t.name, tpl: t.id, kind: t.kind, cond: c, cats: t.cats.map((x) => ({ ...x })), items, created: now, updated: now };
  if (c.date) list.date = c.date;
  return list;
}

/**
 * 条件を変えて作り直す。テンプレートの項目はチェック・印・自分で直した名前を引き継ぎ、
 * 自分で足した項目はそのまま残す。消した項目は（条件で入るなら）また入る。
 */
export function rebuild(list: List, t: Template, c: Cond, now: number): List {
  const old = new Map(list.items.map((i) => [i.id, i]));
  const fresh = buildItems(t, c).map((i) => {
    const o = old.get(i.id);
    return o ? { ...i, name: o.name, done: o.done, ...(o.star ? { star: true } : {}), ...(o.note ? { note: o.note } : {}) } : i;
  });
  const tplIds = new Set(t.items.map((x) => x.id));
  const custom = list.items.filter((i) => !tplIds.has(i.id));
  const next: List = { ...list, cond: c, items: [...fresh, ...custom], updated: now };
  if (c.date) next.date = c.date;
  else delete next.date;
  return next;
}

/** 複製（チェックを外す。印は残す） */
export function duplicateList(list: List, now: number, title?: string): List {
  return { ...list, id: newId('l'), title: title ?? `${list.title}（コピー）`, items: list.items.map((i) => ({ ...i, done: false })), created: now, updated: now };
}

/** 進み具合 */
export function progress(items: Item[]): { done: number; total: number; pct: number } {
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** 数量の表示（×3枚）。1 つで単位なしは何も出さない */
export function qtyLabel(i: Pick<Item, 'qty' | 'unit'>): string {
  if (i.qty === 1 && !i.unit) return '';
  return `${i.qty}${i.unit || 'こ'}`;
}
