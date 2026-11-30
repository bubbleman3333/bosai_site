import { ALLERGENS } from '../data/allergens';
import { PICTOGRAMS } from '../data/pictograms';
import { allergenName, pictogramName } from '../i18n';
import type { Menu } from '../lib/menu';
import { ALLERGEN_DISCLAIMER_EN, ALLERGEN_DISCLAIMER_JA } from './Disclaimer';
import { qrInfo, useQrSvg } from './QrPanel';
import type { Paper } from '../lib/paper';
import { printableArea } from '../lib/paper';

/** 印刷用メニュー。アレルゲン表記は日本語 + 英語の 2 言語。他言語は QR の閲覧ページに任せる。 */
export function MenuSheet({ menu, paper }: { menu: Menu; paper: Paper }) {
  const { url, level, cls } = qrInfo(menu);
  const src = useQrSvg(url, level);
  const { w } = printableArea(paper, 'portrait');
  const qrMm = cls === 'warn' ? 50 : paper === 'A4' ? 36 : 30;

  return (
    <div class={`menu-sheet paper-${paper}`} style={{ width: `${w}mm` }}>
      <header class="menu-sheet-head">
        <div>
          <h1 lang="ja">{menu.shop || '（店名未入力）'}</h1>
          {menu.shopEn && <p class="shop-en" lang="en">{menu.shopEn}</p>}
          <p class="menu-label">
            <span lang="ja">お品書き</span> / <span lang="en">Menu</span>
          </p>
        </div>
        {src && (
          <figure class="menu-qr" style={{ width: `${qrMm}mm` }}>
            <img src={src} alt="QR" style={{ width: `${qrMm}mm`, height: `${qrMm}mm` }} />
            <figcaption>
              <span>Scan for English / 中文 / 한국어</span>
            </figcaption>
          </figure>
        )}
      </header>

      <table class="menu-table">
        <thead>
          <tr>
            <th>
              <span lang="ja">料理名</span> / <span lang="en">Dish</span>
            </th>
            <th class="num">
              <span lang="ja">価格（税込）</span> / <span lang="en">Price</span>
            </th>
            <th>
              <span lang="ja">アレルゲン</span> / <span lang="en">Allergens</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {menu.items.map((it, i) => (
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
                        <span aria-hidden="true">{p.icon}</span> <span lang="ja">{pictogramName('ja', p.id)}</span> /{' '}
                        <span lang="en">{pictogramName('en', p.id)}</span>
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
            </tr>
          ))}
        </tbody>
      </table>
      {menu.items.length === 0 && <p class="muted">品目がまだありません。</p>}

      <footer class="menu-sheet-foot">
        <p lang="ja">⚠ {ALLERGEN_DISCLAIMER_JA}</p>
        <p lang="en">{ALLERGEN_DISCLAIMER_EN}</p>
      </footer>
    </div>
  );
}
