import { useEffect, useState } from 'preact/hooks';
import { hasCloze } from '../core/markup.ts';
import { layout, SIZES, type PrintSize } from '../core/print.ts';
import type { Card } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { Rich, Section } from './ui.tsx';

/** 印刷用の単語カード。表のページと、左右を反転した裏のページを交互に（長辺とじの両面印刷で重なる） */
export function PrintView() {
  const ctx = useApp();
  const { data } = ctx;
  const [deck, setDeck] = useState(() => (data.decks.some((d) => d.id === ctx.deck) ? ctx.deck : (data.decks[0]?.id ?? '')));
  const [size, setSize] = useState<PrintSize>('meishi');
  const [duplex, setDuplex] = useState(true);
  const [reverse, setReverse] = useState(false);
  const [onlyWeak, setOnlyWeak] = useState(false);

  useEffect(() => {
    document.body.classList.add('has-print');
    return () => document.body.classList.remove('has-print');
  }, []);

  let cards = data.cards.filter((c) => c.deck === deck);
  if (onlyWeak) cards = cards.filter((c) => c.srs.lapses > 0 || (c.seen > 0 && c.ok / c.seen < 0.8));
  const sheets = layout(cards, size, duplex);
  const sz = SIZES[size];
  const pages = Math.ceil(cards.length / (sz.cols * sz.rows));

  const face = (c: Card, side: 'front' | 'back') => {
    const cl = hasCloze(c.front);
    const isQ = (side === 'front') !== reverse;
    if (cl) return isQ ? <Rich text={c.front} cloze="hide" /> : <Rich text={c.front} cloze="show" />;
    return <Rich text={isQ ? c.front : c.back} />;
  };

  return (
    <div class="stack">
      <Section id="print-setup" title="印刷用の単語カード" class="print-controls" desc="A4 縦に面付けします。両面印刷は「長辺とじ」・倍率 100%（実際のサイズ）で。切り取り線にそって切ってください。">
        {data.decks.length === 0 ? (
          <p>デッキがありません。</p>
        ) : (
          <>
            <div class="grid2">
              <div class="field">
                <label for="print-deck">デッキ</label>
                <select id="print-deck" value={deck} onChange={(e) => setDeck((e.currentTarget as HTMLSelectElement).value)}>
                  {data.decks.map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div class="field">
                <label for="print-size">サイズ</label>
                <select id="print-size" value={size} onChange={(e) => setSize((e.currentTarget as HTMLSelectElement).value as PrintSize)} data-testid="print-size">
                  {(Object.keys(SIZES) as PrintSize[]).map((k) => (
                    <option value={k} key={k}>
                      {SIZES[k].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div class="checks">
              <label class="check">
                <input type="checkbox" checked={duplex} onChange={(e) => setDuplex((e.currentTarget as HTMLInputElement).checked)} data-testid="print-duplex" />
                裏のページも作る（両面印刷）
              </label>
              <label class="check">
                <input type="checkbox" checked={reverse} onChange={(e) => setReverse((e.currentTarget as HTMLInputElement).checked)} />
                表と裏を入れ替える
              </label>
              <label class="check">
                <input type="checkbox" checked={onlyWeak} onChange={(e) => setOnlyWeak((e.currentTarget as HTMLInputElement).checked)} />
                苦手なカードだけ
              </label>
            </div>
            <p class="muted" data-testid="print-summary">
              {cards.length} 枚 → A4 {pages} 枚{duplex ? `（両面 ${pages * 2} ページ）` : ''}
            </p>
            <div class="row-btns">
              <button type="button" class="btn primary big" disabled={!cards.length} onClick={() => window.print()} data-testid="print-go">
                🖨 印刷する（PDF 保存も）
              </button>
              <button type="button" class="btn ghost" onClick={() => ctx.go('cards', { deck })}>
                カードにもどる
              </button>
            </div>
          </>
        )}
      </Section>
      {sheets.length > 0 && (
        <div class="print-area" role="region" aria-label="印刷のプレビュー" tabIndex={0} data-testid="print-area">
          {sheets.map((sh) => (
            <div class={`sheet ${sh.side}`} key={`${sh.page}-${sh.side}`} data-side={sh.side} data-page={sh.page} aria-label={`${sh.page + 1} 枚目の${sh.side === 'front' ? '表' : '裏'}`} role="group">
              <span class="sheet-label" aria-hidden="true">
                {sh.page + 1} 枚目・{sh.side === 'front' ? '表' : '裏（左右反転）'}
              </span>
              {sh.cells.map((cell) => (
                <div class={`pcell s-${size}`} key={cell.index} data-index={cell.index} data-row={cell.row} data-col={cell.col} style={{ left: `${cell.x}mm`, top: `${cell.y}mm`, width: `${sz.w}mm`, height: `${sz.h}mm` }}>
                  {sh.side === 'front' && cell.item.img && !reverse && <img src={cell.item.img} alt="" class="pcell-img" />}
                  <span class="pcell-text">{face(cell.item, sh.side)}</span>
                  {sh.side === 'back' && cell.item.note && size !== 'small' && <span class="pcell-note">{cell.item.note}</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
