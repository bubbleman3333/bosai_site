import { useMemo, useState } from 'preact/hooks';
import { FEATURED } from '../data/wairo.ts';
import { ALL_NAMED, COLLECTION_LABEL, COLLECTION_SOURCE, COLLECTIONS, FAMILIES, FAMILY_LABEL, family, fold, hueKey, type Collection, type Family } from '../lib/names.ts';
import { hexToRgb, rgbToOklch } from '../lib/color.ts';
import { Card, inkOn, type Ctx } from './ui.tsx';

type Sort = 'hue' | 'light' | 'name' | 'default';

export function Swatches({ ctx, base }: { ctx: Ctx; base: string }) {
  const [col, setCol] = useState<Collection>('wairo');
  const [fam, setFam] = useState<Family | 'all'>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('default');
  const list = useMemo(() => {
    const k = fold(q);
    let l = ALL_NAMED.filter((c) => c.collection === col);
    if (fam !== 'all') l = l.filter((c) => family(c.hex) === fam);
    if (k) l = l.filter((c) => fold(c.name).includes(k) || (c.kana && fold(c.kana).includes(k)) || c.hex.includes(k.replace(/^#/, '')) || (c.slug ?? '').includes(k));
    const sorted = [...l];
    if (sort === 'hue') sorted.sort((a, b) => hueKey(a.hex) - hueKey(b.hex));
    if (sort === 'light') sorted.sort((a, b) => rgbToOklch(hexToRgb(b.hex)!).L - rgbToOklch(hexToRgb(a.hex)!).L);
    if (sort === 'name') sorted.sort((a, b) => (a.kana ?? a.name).localeCompare(b.kana ?? b.name, 'ja'));
    return sorted;
  }, [col, fam, q, sort]);
  return (
    <div class="tool-grid">
      <Card id="swatch" title="色見本・色名の一覧" class="span-2" lead={COLLECTION_SOURCE[col]}>
        <div class="seg-scroll">
          <div class="seg-row" role="radiogroup" aria-label="色見本の種類">
            {COLLECTIONS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={c === col} class={`seg-btn${c === col ? ' on' : ''}`} onClick={() => setCol(c)}>
                {COLLECTION_LABEL[c]}
              </button>
            ))}
          </div>
        </div>
        <div class="form-row">
          <div class="field grow">
            <label for="sw-q">名前・読み・HEX で探す</label>
            <input id="sw-q" type="search" value={q} placeholder="例: あい・桜・blue・#165e83" onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)} />
          </div>
          <div class="field">
            <label for="sw-fam">色の系統</label>
            <select id="sw-fam" value={fam} onChange={(e) => setFam((e.currentTarget as HTMLSelectElement).value as Family | 'all')}>
              <option value="all">すべて</option>
              {FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {FAMILY_LABEL[f]}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="sw-sort">並べ方</label>
            <select id="sw-sort" value={sort} onChange={(e) => setSort((e.currentTarget as HTMLSelectElement).value as Sort)}>
              <option value="default">資料の順</option>
              <option value="hue">色相の順</option>
              <option value="light">明るい順</option>
              <option value="name">読みの順</option>
            </select>
          </div>
        </div>
        <p class="count" aria-live="polite">
          {list.length} 色
        </p>
        <ul class="named-grid">
          {list.map((c) => (
            <li key={c.id} class={c.hex === ctx.st.hex ? 'is-current' : undefined}>
              <button type="button" class="named-sw" style={{ background: c.hex, color: inkOn(c.hex) }} onClick={() => ctx.setColor(c.hex)} aria-label={`${c.name} ${c.hex} をいまの色にする`}>
                <span aria-hidden="true">{c.hex}</span>
              </button>
              <div class="named-meta">
                <span class="named-name">{c.name}</span>
                {c.kana && <span class="kana">{c.kana}</span>}
                {c.note && (
                  <details class="named-note">
                    <summary>値に諸説あり</summary>
                    <p>{c.note}</p>
                  </details>
                )}
                {c.slug && FEATURED[c.slug] && c.collection === 'wairo' && (
                  <a class="named-more" href={`${base}wairo/${c.slug}/`}>
                    {c.name}の詳細
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
        {!list.length && <p class="empty">見つかりませんでした。読み（ひらがな）や英語名でも探せます。</p>}
      </Card>
    </div>
  );
}
