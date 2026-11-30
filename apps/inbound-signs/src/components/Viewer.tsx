import { useEffect, useMemo, useState } from 'preact/hooks';
import { ALLERGEN_IDS, ALLERGENS } from '../data/allergens';
import { DIET_NOTE_IDS, PICTOGRAMS } from '../data/pictograms';
import { getRaw, save } from '../lib/storage';
import { defaultCurrency, formatFx, type Fx, type FxRate } from '../lib/fx';
import { allergenName, dict, LANGS, pickLang, pictogramName, type Lang } from '../i18n';
import { decodeMenu } from '../lib/codec';
import { fill } from '../lib/template';
import type { MenuItem } from '../lib/menu';

// 閲覧ページ。URL 由来の文字列はすべて Preact のテキストノードとして描画する（HTML として解釈しない）。

const HTML_LANG: Record<Lang, string> = { ja: 'ja', en: 'en', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', ko: 'ko' };

function priceText(lang: Lang, price: number): string {
  return fill(dict[lang].viewer.yen, { price: price.toLocaleString('en-US') });
}

/** 閲覧者が選んだ「気になるアレルゲン」。その端末の localStorage だけに保存する */
const MINE_KEY = 'inbound-signs:viewer-allergens';
function loadMine(): string[] {
  try {
    const v = JSON.parse(getRaw(MINE_KEY) ?? '[]');
    return Array.isArray(v) ? ALLERGEN_IDS.filter((id) => v.includes(id)) : [];
  } catch {
    return [];
  }
}

function Item({ item, lang, mine, rate }: { item: MenuItem; lang: Lang; mine: string[]; rate: FxRate | null }) {
  const v = dict[lang].viewer;
  // 料理名は翻訳しない。en では英語名を主に、他言語ではローマ字と英語名を補助にする
  const primaryEn = lang === 'en' && item.en;
  // 選んだアレルゲンを「含む」と店舗が表示している品目だけに印を付ける。含まない品目には何も付けない
  const hits = ALLERGENS.filter((a) => mine.includes(a.id) && item.allergens.includes(a.id));
  return (
    <li class={`v-item ${hits.length ? 'v-item--hit' : ''}`} data-hit={hits.length ? 'true' : undefined}>
      {hits.length > 0 && (
        <p class="v-hit" role="note">
          ⚠ {fill(v.contains, { names: hits.map((a) => allergenName(lang, a.id)).join(lang === 'en' ? ', ' : '、') })}
        </p>
      )}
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
            {rate && (
              <span class="v-fx" data-fx={rate.code}>
                ≈ {formatFx(item.price, rate, lang)}
              </span>
            )}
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
              <li key={a.id} class={`v-chip ${mine.includes(a.id) ? 'v-chip--mine' : ''}`}>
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
          {item.pictograms.some((id) => DIET_NOTE_IDS.includes(id)) && <p class="v-diet-note">{v.dietNote}</p>}
        </div>
      )}
    </li>
  );
}

export function Viewer({ payload, initialLang }: { payload: string; initialLang: Lang | null }) {
  const result = useMemo(() => decodeMenu(payload), [payload]);
  const [lang, setLang] = useState<Lang>(() => initialLang ?? pickLang(navigator.languages ?? [navigator.language]));
  const [mine, setMine] = useState<string[]>(loadMine);
  const [currency, setCurrency] = useState<string | null>(null);
  const toggleMine = (id: string) =>
    setMine((m) => {
      const next = m.includes(id) ? m.filter((x) => x !== id) : ALLERGEN_IDS.filter((x) => x === id || m.includes(x));
      save(MINE_KEY, next);
      return next;
    });
  const clearMine = () => {
    save(MINE_KEY, []);
    setMine([]);
  };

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
  const fx: Fx | null = menu.fx;
  const rate = fx ? (fx.rates.find((r) => r.code === currency) ?? fx.rates.find((r) => r.code === defaultCurrency(lang, fx)) ?? null) : null;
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

      <details class="v-mine" open={mine.length > 0}>
        <summary>
          {v.myAllergens}
          {mine.length > 0 && <span class="v-mine-count"> ({mine.length})</span>}
        </summary>
        <div class="v-mine-chips" role="group" aria-label={v.myAllergens}>
          {ALLERGENS.map((a) => (
            <button key={a.id} type="button" class="v-mine-chip" aria-pressed={mine.includes(a.id)} data-mine={a.id} onClick={() => toggleMine(a.id)}>
              <span aria-hidden="true">{a.icon}</span> {allergenName(lang, a.id)}
            </button>
          ))}
        </div>
        {mine.length > 0 && (
          <button type="button" class="v-mine-clear" onClick={clearMine}>
            {v.clearSelection}
          </button>
        )}
      </details>
      {mine.length > 0 && (
        <p class="v-summary" role="status" data-testid="filter-summary">
          {fill(v.filterSummary, {
            count: String(menu.items.filter((it) => it.allergens.some((a) => mine.includes(a))).length),
            total: String(menu.items.length),
          })}
        </p>
      )}
      <p class="v-filter-note">{v.filterNote}</p>

      <h2 class="v-title">{v.menuTitle}</h2>
      {fx && rate && (
        <div class="v-fx-bar">
          {fx.rates.length > 1 && (
            <div class="v-currencies" role="group" aria-label={v.currency}>
              {fx.rates.map((r) => (
                <button key={r.code} type="button" aria-pressed={r.code === rate.code} data-currency={r.code} onClick={() => setCurrency(r.code)}>
                  {r.code}
                </button>
              ))}
            </div>
          )}
          <p class="v-fx-note" data-testid="fx-note">
            {fill(v.fxNote, { date: fx.asOf })}
          </p>
        </div>
      )}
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
              {menu.items.map((it, i) => (it.category === c ? <Item key={i} item={it} lang={lang} mine={mine} rate={rate} /> : null))}
            </ul>
          </section>
        ))
      ) : (
        <ul class="v-items">
          {menu.items.map((it, i) => (
            <Item key={i} item={it} lang={lang} mine={mine} rate={rate} />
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
