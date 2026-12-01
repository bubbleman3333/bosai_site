/** 履歴に残す 1 行（いまの画面の換算を文章に）。換算できていなければ null */
import { MEASURES, INGREDIENTS, cookingConvert, measureAvailable } from './cooking.ts';
import { formatQ, readInput, type FormatOpts } from './format.ts';
import { m2ToTsuboPrice, tsuboToM2Price } from './realestate.ts';
import { hatConvert, lookup, ringConvert, type HatSystem, type RingSystem } from './sizes.ts';
import { type AppState, sizeSystems, sizeTables } from './state.ts';
import { categoryById, convert, unitById } from './units.ts';

export function summarize(s: AppState, fmt: FormatOpts): string | null {
  const f = (x: Parameters<typeof formatQ>[0], o: FormatOpts = fmt) => formatQ(x, o).text;
  if (s.view === 'convert') {
    const cat = categoryById(s.conv.c);
    const fu = cat && unitById(cat, s.conv.f);
    const tu = cat && unitById(cat, s.conv.t);
    const r = readInput(s.conv.x);
    if (!cat || !fu || !tu || !r.ok) return null;
    try {
      const src = s.conv.side === 'a' ? fu : tu;
      const dst = s.conv.side === 'a' ? tu : fu;
      const out = convert(r.value, src, dst);
      const exact = formatQ(out, fmt).exact;
      const [a, b] = s.conv.side === 'a' ? [r.value, out] : [out, r.value];
      return `${f(a)} ${fu.sym} ${exact ? '=' : '≈'} ${f(b)} ${tu.sym}`;
    } catch {
      return null;
    }
  }
  if (s.view === 'cook') {
    const ing = INGREDIENTS.find((i) => i.id === s.cook.ing);
    const r = readInput(s.cook.amt);
    if (!ing || !r.ok || !measureAvailable(ing, s.cook.m)) return null;
    const res = cookingConvert(ing, r.value, s.cook.m);
    const name = MEASURES.find((m) => m.id === s.cook.m)!.name;
    if (s.cook.m === 'g') return res.tbsp ? `${ing.name} ${f(r.value)} g ≈ 大さじ ${f(res.tbsp)}` : null;
    return res.g ? `${ing.name} ${name} ${f(r.value)} ≈ ${f(res.g)} g` : null;
  }
  if (s.view === 'size') {
    const z = s.size.z.trim();
    if (!z) return null;
    if (s.size.k === 'ring') {
      const r = ringConvert(s.size.s as RingSystem, z);
      return r.status === 'ok' ? `指輪 ${z}（${sysName(s)}）→ 日本 ${r.jp}・US ${r.us}・UK ${r.uk}・EU ${r.eu}` : null;
    }
    if (s.size.k === 'hat') {
      const r = hatConvert(s.size.s as HatSystem, z);
      return r.status === 'ok' ? `帽子 ${z}（${sysName(s)}）→ ${r.cm.toFixed(1)} cm・US ${r.us}・日本 ${r.jp}` : null;
    }
    const t = sizeTables(s.size.k).find((x) => x.id === s.size.g);
    if (!t) return null;
    const l = lookup(t, s.size.s, z);
    if (l.status !== 'exact' && l.status !== 'nearest') return null;
    const cells = t.columns.map((c, i) => `${c.name} ${t.rows[l.row][i]}`).join('・');
    return `${s.size.k === 'shoe' ? '靴' : '服'}（${t.name}）${cells}`;
  }
  if (s.view === 'estate') {
    const e = s.estate;
    const r = readInput(e.pside === 'tsubo' ? e.tp : e.mp);
    if (!r.ok) return null;
    const yen: FormatOpts = { digits: 'p0', group: true };
    return e.pside === 'tsubo' ? `坪単価 ${f(r.value, yen)} 円 ≈ 平米単価 ${f(tsuboToM2Price(r.value), yen)} 円` : `平米単価 ${f(r.value, yen)} 円 ≈ 坪単価 ${f(m2ToTsuboPrice(r.value), yen)} 円`;
  }
  return null;
}

const sysName = (s: AppState) => sizeSystems(s.size.k, s.size.g).find((x) => x.id === s.size.s)?.name ?? '';
