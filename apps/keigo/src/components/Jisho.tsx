import { useEffect, useMemo, useState } from 'preact/hooks';
import { CATS, entryText, search, type Cat, type Entry } from '../data/dict.ts';
import { CopyBtn, FavBtn, Seg } from './ui.tsx';

const STEP = 30;
const POPULAR = ['了解', '言う', '行く', '見る', 'いる', 'すみません', '御社', '二重敬語', 'ら抜き'];
type Filter = Cat | 'all';
const isCat = (x?: string): x is Cat => CATS.some((c) => c.id === x);

function Forms({ e }: { e: Entry }) {
  const rows: [string, string | undefined][] =
    e.cat === 'yobikata'
      ? [
          ['相手側', e.sonkei],
          ['自分側', e.kenjou],
        ]
      : e.cat === 'doushi'
        ? [
            ['尊敬語', e.sonkei],
            ['謙譲語', e.kenjou],
            ['丁寧語', e.teinei],
          ]
        : [[e.cat === 'machigai' ? '正しい形' : '言い換え', e.better?.join('／')]];
  return (
    <dl class="forms">
      {rows.map(([k, v]) => (
        <div class={`form-row${v ? '' : ' is-none'}`} key={k}>
          <dt>{k}</dt>
          <dd>{v ?? '―'}</dd>
        </div>
      ))}
    </dl>
  );
}

function EntryCard({ e }: { e: Entry }) {
  const tag = e.kind ?? CATS.find((c) => c.id === e.cat)!.short;
  const text = entryText(e);
  return (
    <li class={`entry card cat-${e.cat}`} data-id={e.id}>
      <p class="entry-tag">{tag}</p>
      <h3 class="entry-word">
        {e.cat === 'machigai' && (
          <span class="ng-mark" aria-label="間違いやすい形">
            ×
          </span>
        )}
        {e.word}
      </h3>
      <Forms e={e} />
      <p class="entry-note">{e.note}</p>
      {e.ng && (
        <p class="entry-ex is-ng">
          <span class="ex-label">誤</span>
          {e.ng}
        </p>
      )}
      {e.ex && (
        <p class="entry-ex">
          <span class="ex-label">例</span>
          {e.ex}
        </p>
      )}
      <div class="entry-actions">
        <CopyBtn text={text} aria={`${e.word}をコピー`} />
        <FavBtn text={text} from="辞書" name={e.word} />
      </div>
    </li>
  );
}

export function Jisho({ mode, q0 }: { mode?: string; q0?: string }) {
  const [q, setQ] = useState(q0 ?? '');
  const [cat, setCat] = useState<Filter>(isCat(mode) ? mode : 'all');
  const [limit, setLimit] = useState(STEP);
  const list = useMemo(() => search(q, cat), [q, cat]);
  useEffect(() => setLimit(STEP), [q, cat]);

  return (
    <div class="jisho">
      <div class="search-box">
        <label for="jisho-q" class="search-label">
          言葉を探す
          <span class="kbd-hint" aria-hidden="true">
            <kbd>/</kbd>
          </span>
        </label>
        <div class="search-row">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" class="search-icon">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input
            id="jisho-q"
            type="search"
            enterKeyHint="search"
            value={q}
            placeholder="例: 了解　言う　拝見　すみません"
            autoComplete="off"
            data-testid="jisho-q"
            onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          />
        </div>
        <p class="chips-row">
          <span class="chips-label">よく調べられる言葉:</span>
          {POPULAR.map((w) => (
            <button type="button" class="chip" key={w} onClick={() => setQ(w)}>
              {w}
            </button>
          ))}
        </p>
      </div>
      <Seg<Filter>
        label="分類"
        name="cat"
        value={cat}
        options={[{ v: 'all', label: 'すべて' }, ...CATS.map((c) => ({ v: c.id as Filter, label: c.short }))]}
        onChange={setCat}
      />
      <p class="result-count" role="status" aria-live="polite" data-testid="jisho-count">
        {list.length ? `${list.length} 件` : '見つかりませんでした。別の言い方や、ひらがなで探してみてください。'}
        {q && (
          <button type="button" class="link-btn" onClick={() => setQ('')}>
            検索をクリア
          </button>
        )}
      </p>
      <ul class="entries" data-testid="entries">
        {list.slice(0, limit).map((e) => (
          <EntryCard e={e} key={e.id} />
        ))}
      </ul>
      {list.length > limit && (
        <div class="actions center">
          <button type="button" class="btn" onClick={() => setLimit(limit + STEP)}>
            もっと見る（残り {list.length - limit} 件）
          </button>
        </div>
      )}
    </div>
  );
}
