import { ALLERGENS } from '../data/allergens';
import { PICTOGRAMS } from '../data/pictograms';
import { allergenName, pictogramName } from '../i18n';
import type { Menu, MenuItem } from '../lib/menu';
import type { QrPart } from '../lib/qrPlan';
import { ALLERGEN_DISCLAIMER_EN, ALLERGEN_DISCLAIMER_JA } from './Disclaimer';
import { planError, useQrSvg, usePlan } from './QrPanel';
import type { Paper } from '../lib/paper';
import { printableArea } from '../lib/paper';

function SheetQr({ p, sizeMm }: { p: QrPart; sizeMm: number }) {
  const src = useQrSvg(p.url, p.level);
  if (!src) return null;
  return (
    <figure class="menu-qr" style={{ width: `${sizeMm}mm` }}>
      <img src={src} alt={p.label ? `QR ${p.label}` : 'QR'} style={{ width: `${sizeMm}mm`, height: `${sizeMm}mm` }} />
      <figcaption>
        {p.label && <strong class="qr-label">{p.label}</strong>}
        <span>Scan for English / 中文 / 한국어</span>
      </figcaption>
    </figure>
  );
}

function ItemRows({ menu }: { menu: Menu }) {
  let lastCat = -2;
  const rows: preact.JSX.Element[] = [];
  menu.items.forEach((it: MenuItem, i) => {
    if (menu.categories.length > 0 && it.category !== lastCat) {
      lastCat = it.category;
      const c = it.category >= 0 ? menu.categories[it.category] : null;
      rows.push(
        <tr key={`c${i}`} class="cat-row-print">
          <th colSpan={3} scope="colgroup">
            <span lang="ja">{c ? c.ja : 'その他'}</span>
            {c?.en && (
              <span lang="en" class="cat-en">
                {' '}
                / {c.en}
              </span>
            )}
          </th>
        </tr>,
      );
    }
    rows.push(
      <tr key={i}>
        <td>
          <div class="dish-ja" lang="ja">
            {it.ja || '—'}
          </div>
          {(it.romaji || it.en) && (
            <div class="dish-sub" lang="en">
              {it.romaji}
              {it.romaji && it.en && ' — '}
              {it.en}
            </div>
          )}
          {it.pictograms.length > 0 && (
            <div class="picto-row">
              {PICTOGRAMS.filter((p) => it.pictograms.includes(p.id)).map((p) => (
                <span key={p.id} class="picto">
                  <span aria-hidden="true">{p.icon}</span> <span lang="ja">{pictogramName('ja', p.id)}</span> / <span lang="en">{pictogramName('en', p.id)}</span>
                </span>
              ))}
            </div>
          )}
        </td>
        <td class="num">{it.price === null ? '' : `¥${it.price.toLocaleString('ja-JP')}`}</td>
        <td>
          {it.allergens.length === 0 ? (
            <span class="muted">
              <span lang="ja">選択なし</span> / <span lang="en">None marked</span>
            </span>
          ) : (
            <ul class="allergen-chips">
              {ALLERGENS.filter((a) => it.allergens.includes(a.id)).map((a) => (
                <li key={a.id} class={`chip tier-${a.tier}`}>
                  <span lang="ja">{allergenName('ja', a.id)}</span>/<span lang="en">{allergenName('en', a.id)}</span>
                </li>
              ))}
            </ul>
          )}
        </td>
      </tr>,
    );
  });
  return <>{rows}</>;
}

function Table({ menu }: { menu: Menu }) {
  return (
    <table class="menu-table">
      <thead>
        <tr>
          <th scope="col">
            <span lang="ja">料理名</span> / <span lang="en">Dish</span>
          </th>
          <th scope="col" class="num">
            <span lang="ja">価格（税込）</span> / <span lang="en">Price</span>
          </th>
          <th scope="col">
            <span lang="ja">アレルゲン</span> / <span lang="en">Allergens</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <ItemRows menu={menu} />
      </tbody>
    </table>
  );
}

/** 印刷用メニュー。アレルゲン表記は日本語 + 英語の 2 言語。他言語は QR の閲覧ページに任せる。換算額は出さない（レートが古くなるため）。 */
export function MenuSheet({ menu, paper, single }: { menu: Menu; paper: Paper; single: boolean }) {
  const plan = usePlan(menu, single);
  const { w } = printableArea(paper, 'portrait');
  const parts = plan.ok ? plan.parts : [];
  const split = parts.length > 1;
  const qrMm = (p: QrPart) => (p.cls === 'warn' ? 50 : paper === 'A4' ? 36 : 30);

  return (
    <div class={`menu-sheet paper-${paper}`} style={{ width: `${w}mm` }}>
      <header class="menu-sheet-head">
        <div>
          <h1 lang="ja">{menu.shop || '（店名未入力）'}</h1>
          {menu.shopEn && (
            <p class="shop-en" lang="en">
              {menu.shopEn}
            </p>
          )}
          <p class="menu-label">
            <span lang="ja">お品書き</span> / <span lang="en">Menu</span>
          </p>
          {split && (
            <p class="menu-split-note">
              <span lang="ja">QR コードは {parts.length} 枚に分かれています。各ページの QR を読み取ってください。</span>{' '}
              <span lang="en">This menu has {parts.length} QR codes.</span>
            </p>
          )}
        </div>
        {!split && parts[0] && <SheetQr p={parts[0]} sizeMm={qrMm(parts[0])} />}
      </header>

      {!plan.ok && <p class="notice notice-error">{planError(plan)}</p>}

      {split ? (
        parts.map((p, i) => (
          <section key={i} class="menu-part">
            <div class="menu-part-head">
              <SheetQr p={p} sizeMm={paper === 'A4' ? 30 : 26} />
            </div>
            <Table menu={p.menu} />
          </section>
        ))
      ) : (
        <Table menu={menu} />
      )}
      {menu.items.length === 0 && <p class="muted">品目がまだありません。</p>}

      <footer class="menu-sheet-foot">
        <p lang="ja">⚠ {ALLERGEN_DISCLAIMER_JA}</p>
        <p lang="en">{ALLERGEN_DISCLAIMER_EN}</p>
      </footer>
    </div>
  );
}
