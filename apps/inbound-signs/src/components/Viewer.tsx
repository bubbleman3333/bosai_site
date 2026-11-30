import { useEffect, useMemo, useState } from 'preact/hooks';
import { ALLERGENS } from '../data/allergens';
import { PICTOGRAMS } from '../data/pictograms';
import { allergenName, dict, LANGS, pickLang, pictogramName, type Lang } from '../i18n';
import { decodeMenu } from '../lib/codec';
import { fill } from '../lib/template';
import type { MenuItem } from '../lib/menu';

// 閲覧ページ。URL 由来の文字列はすべて Preact のテキストノードとして描画する（HTML として解釈しない）。

const HTML_LANG: Record<Lang, string> = { ja: 'ja', en: 'en', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', ko: 'ko' };

function priceText(lang: Lang, price: number): string {
  return fill(dict[lang].viewer.yen, { price: price.toLocaleString('en-US') });
}

function Item({ item, lang }: { item: MenuItem; lang: Lang }) {
  const v = dict[lang].viewer;
  // 料理名は翻訳しない。en では英語名を主に、他言語ではローマ字と英語名を補助にする
  const primaryEn = lang === 'en' && item.en;
  return (
    <li class="v-item">
      <div class="v-item-head">
        <div class="v-names">
          {primaryEn ? (
            <>
              <p class="v-name-main" lang="en">
                {item.en}
              </p>
              <p class="v-name-sub" lang="ja">
                {item.ja}
                {item.romaji && <span lang="en"> · {item.romaji}</span>}
              </p>
            </>
          ) : (
            <>
              <p class="v-name-main" lang="ja">
                {item.ja}
              </p>
              {(item.romaji || item.en) && (
                <p class="v-name-sub" lang="en">
                  {[item.romaji, item.en].filter(Boolean).join(' · ')}
                </p>
              )}
            </>
          )}
        </div>
        {item.price !== null && (
          <p class="v-price">
            {priceText(lang, item.price)}
            <small> {v.taxIncluded}</small>
          </p>
        )}
      </div>

      <div class="v-allergens">
        <p class="v-label">{v.allergensLabel}</p>
        {item.allergens.length === 0 ? (
          <p class="v-none">{v.noAllergens}</p>
        ) : (
          <ul class="v-chips">
            {ALLERGENS.filter((a) => item.allergens.includes(a.id)).map((a) => (
              <li key={a.id} class="v-chip">
                <span aria-hidden="true">{a.icon}</span> {allergenName(lang, a.id)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {item.pictograms.length > 0 && (
        <div class="v-pictos">
          <p class="v-label">{v.pictogramsLabel}</p>
          <ul class="v-chips">
            {PICTOGRAMS.filter((p) => item.pictograms.includes(p.id)).map((p) => (
              <li key={p.id} class={`v-chip v-picto v-picto-${p.id}`}>
                <span aria-hidden="true">{p.icon}</span> {pictogramName(lang, p.id)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function Viewer({ payload, initialLang }: { payload: string; initialLang: Lang | null }) {
  const result = useMemo(() => decodeMenu(payload), [payload]);
  const [lang, setLang] = useState<Lang>(() => initialLang ?? pickLang(navigator.languages ?? [navigator.language]));

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
    document.body.classList.add('is-viewer');
    if (result.ok) document.title = `${result.menu.shopEn || result.menu.shop || 'Menu'} — ${dict[lang].viewer.menuTitle}`;
  }, [lang, result]);

  // ページ内リンクはハッシュ（#m=...）を書き換えるとメニューが消えるので、スクロールだけ行う
  const jump = (e: Event, c: number) => {
    e.preventDefault();
    document.getElementById(`cat-${c}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const choose = (l: Lang) => {
    setLang(l);
    // 共有しやすいよう、選んだ言語を URL に残す（履歴は増やさない）
    try {
      history.replaceState(null, '', `#m=${payload}&l=${l}`);
    } catch {
      /* noop */
    }
  };

  if (!result.ok) {
    return (
      <div class="viewer viewer-error" role="alert">
        {LANGS.map((l) => (
          <p key={l} lang={HTML_LANG[l]}>
            {dict[l].viewer.invalidData}
          </p>
        ))}
      </div>
    );
  }

  const { menu, part } = result;
  const v = dict[lang].viewer;
  const catTitle = (c: number) => {
    const cat = c >= 0 ? menu.categories[c] : null;
    if (!cat) return { main: lang === 'ja' ? 'その他' : 'Other', sub: '' };
    return lang === 'ja' || !cat.en ? { main: cat.ja, sub: '' } : { main: cat.en, sub: cat.ja };
  };
  const usedCats = menu.categories.length ? [...new Set(menu.items.map((it) => it.category))] : [];

  return (
    <div class="viewer" lang={HTML_LANG[lang]}>
      <header class="v-header">
        <h1>
          <span lang="ja">{menu.shop}</span>
          {menu.shopEn && (
            <span class="v-shop-en" lang="en">
              {menu.shopEn}
            </span>
          )}
        </h1>
        <nav class="v-langs" aria-label={v.language}>
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              lang={HTML_LANG[l]}
              class={l === lang ? 'active' : ''}
              aria-pressed={l === lang}
              data-lang={l}
              onClick={() => choose(l)}
            >
              {dict[l].meta.name}
            </button>
          ))}
        </nav>
      </header>

      {part && (
        <p class="v-part" role="note" data-part={`${part.index}/${part.count}`}>
          {fill(v.partNote, { index: String(part.index), count: String(part.count) })}
        </p>
      )}
      <p class="v-ask">⚠ {v.askStaff}</p>

      <h2 class="v-title">{v.menuTitle}</h2>
      {usedCats.length > 1 && (
        <nav class="v-jump" aria-label={v.jumpTo}>
          {usedCats.map((c) => (
            <a key={c} href={`#cat-${c}`} onClick={(e) => jump(e, c)}>
              {catTitle(c).main}
            </a>
          ))}
        </nav>
      )}
      {usedCats.length > 0 ? (
        usedCats.map((c) => (
          <section key={c} class="v-cat" id={`cat-${c}`} aria-labelledby={`cat-h-${c}`}>
            <h3 class="v-cat-title" id={`cat-h-${c}`}>
              {catTitle(c).main}
              {catTitle(c).sub && (
                <span class="v-cat-sub" lang="ja">
                  {' '}
                  {catTitle(c).sub}
                </span>
              )}
            </h3>
            <ul class="v-items">
              {menu.items.map((it, i) => (it.category === c ? <Item key={i} item={it} lang={lang} /> : null))}
            </ul>
          </section>
        ))
      ) : (
        <ul class="v-items">
          {menu.items.map((it, i) => (
            <Item key={i} item={it} lang={lang} />
          ))}
        </ul>
      )}

      <footer class="v-footer">
        <section class="v-disclaimer">
          <h3>{v.disclaimerTitle}</h3>
          <p>{v.disclaimer}</p>
        </section>
        {!dict[lang].meta.reviewed && <p class="v-machine">🌐 {v.machineNote}</p>}
      </footer>
    </div>
  );
}
