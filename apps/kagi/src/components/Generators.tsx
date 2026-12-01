import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  ALL_SYMBOLS,
  COMMON_SYMBOLS,
  MAX_LENGTH,
  MIN_LENGTH,
  PASSPHRASE_SEPARATORS,
  PRESETS,
  RANDOM_FORMATS,
  RANDOM_PRESETS,
  generatePassphrase,
  generatePasswords,
  generatePin,
  generatorEntropy,
  passphraseEntropy,
  randomString,
  randomStringEntropy,
  validate,
  type PasswordOptions,
} from '../lib/password.ts';
import { wordList, type WordList } from '../lib/words.ts';
import { ID_KINDS, formatId, makeUlid, makeUuidV7, parseUuid, ulidTime, uuidV4, type IdKind } from '../lib/ids.ts';
import { Check, Meter, NumField, ResultActions, ResultList, Select, fmtTime, type Ctx } from './ui.tsx';

/** 設定が変わったら作り直し、Alt+N にも登録する */
function useGenerated(ctx: Ctx, make: () => string[], deps: unknown[]): [string[], () => void, string] {
  const compute = (): [string[], string] => {
    try {
      return [make(), ''];
    } catch (e) {
      return [[], e instanceof Error ? e.message : String(e)];
    }
  };
  // 初回は描画と同時に作る（あとから結果が入って下の説明が押し下げられないように）
  const [[items, err], setState] = useState(compute);
  const first = useRef(true);
  const run = useCallback(() => setState(compute()), deps);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    run();
  }, [run]);
  useEffect(() => {
    ctx.bindPrimary(run);
    return () => ctx.bindPrimary(null);
  }, [run]);
  return [items, run, err];
}

// ---------- パスワード ----------

export function PasswordTool({ ctx }: { ctx: Ctx }) {
  const o = ctx.s.pw;
  const set = (patch: Partial<PasswordOptions>) => ctx.set({ pw: { ...o, ...patch } });
  const err = validate(o);
  const [items, again, genErr] = useGenerated(ctx, () => generatePasswords(o, ctx.s.pwCount), [JSON.stringify(o), ctx.s.pwCount]);
  const bits = useMemo(() => generatorEntropy(o), [JSON.stringify(o)]);
  const preset = PRESETS.find((p) => Object.entries(p.opts).every(([k, v]) => o[k as keyof PasswordOptions] === v));
  const toggleSym = (c: string) => set({ symbolSet: o.symbolSet.includes(c) ? o.symbolSet.replace(c, '') : o.symbolSet + c });

  return (
    <div class="tool" id="tool-password">
      <section class="card result-card" aria-labelledby="pw-res-h">
        <h2 id="pw-res-h" class="card-h">作ったパスワード</h2>
        {err || genErr ? (
          <p class="error" role="alert">
            {err || genErr}
          </p>
        ) : (
          <>
            <ResultList items={items} ctx={ctx} what="パスワード" maskable rec="パスワード" />
            <Meter bits={bits} label="この設定の強さ" id="pw-meter" />
          </>
        )}
        <ResultActions ctx={ctx} items={items} onAgain={again} what="パスワード" file="passwords.txt" card rec="パスワード" />
        <Check label="伏せ字で表示（のぞき見対策。コピーはそのまま）" checked={ctx.s.mask} onChange={(v) => ctx.set({ mask: v })} />
      </section>

      <section class="card" aria-labelledby="pw-opt-h">
        <h2 id="pw-opt-h" class="card-h">条件</h2>
        <div class="field">
          <label for="pw-preset">サイトの条件の例</label>
          <select
            id="pw-preset"
            value={preset?.id ?? ''}
            onChange={(e) => {
              const p = PRESETS.find((x) => x.id === e.currentTarget.value);
              if (p) set(p.opts);
            }}
          >
            {!preset && <option value="">（自分で設定）</option>}
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <small class="hint">{preset ? `${preset.note}。` : '下の条件を自由に変えられます。'}実際の条件は、各サイトの案内でお確かめください。</small>
        </div>
        <div class="field length">
          <label for="pw-len">長さ</label>
          <div class="range-row">
            <input id="pw-len-range" type="range" min={MIN_LENGTH} max={64} value={Math.min(64, o.length)} aria-label="長さ（スライダー）" onInput={(e) => set({ length: Number(e.currentTarget.value) })} />
            <span class="num-wrap">
              <input id="pw-len" type="number" inputMode="numeric" min={MIN_LENGTH} max={MAX_LENGTH} value={o.length} onChange={(e) => set({ length: Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.round(Number(e.currentTarget.value) || 16))) })} />
              <span class="suffix">文字</span>
            </span>
          </div>
        </div>
        <fieldset class="kinds">
          <legend>使う文字</legend>
          <Check label="英大文字（A〜Z）" checked={o.upper} onChange={(v) => set({ upper: v })} />
          <Check label="英小文字（a〜z）" checked={o.lower} onChange={(v) => set({ lower: v })} />
          <Check label="数字（0〜9）" checked={o.digits} onChange={(v) => set({ digits: v })} />
          <Check label="記号" checked={o.symbols} onChange={(v) => set({ symbols: v })} />
        </fieldset>
        {o.symbols && (
          <fieldset class="symbols">
            <legend>使う記号（押して切りかえ）</legend>
            <div class="sym-grid">
              {Array.from(ALL_SYMBOLS).map((c) => (
                <button type="button" key={c} class="sym" aria-pressed={o.symbolSet.includes(c)} aria-label={`記号 ${c}`} onClick={() => toggleSym(c)}>
                  {c}
                </button>
              ))}
            </div>
            <div class="mini-actions">
              <button type="button" class="btn small" onClick={() => set({ symbolSet: COMMON_SYMBOLS })}>
                よく使う記号
              </button>
              <button type="button" class="btn small" onClick={() => set({ symbolSet: ALL_SYMBOLS })}>
                すべて
              </button>
              <button type="button" class="btn small" onClick={() => set({ symbolSet: '-_' })}>
                - と _ だけ
              </button>
            </div>
          </fieldset>
        )}
        <fieldset class="rules">
          <legend>細かい条件</legend>
          <Check label="紛らわしい文字を除く" hint="0 と O、1 と l と I、| や引用符など" checked={o.excludeAmbiguous} onChange={(v) => set({ excludeAmbiguous: v })} />
          <Check label="選んだ文字の種類を必ず 1 文字以上含む" checked={o.requireEach} onChange={(v) => set({ requireEach: v })} />
          <Check label="先頭を英字にする" checked={o.startLetter} onChange={(v) => set({ startLetter: v })} />
          <Check label="同じ文字を続けない（aa など）" checked={o.noRepeat} onChange={(v) => set({ noRepeat: v })} />
        </fieldset>
        <div class="row2">
          <div class="field">
            <label for="pw-exclude">使わない文字</label>
            <input id="pw-exclude" type="text" value={o.exclude} placeholder="例: &lt;&gt;&amp;" autocomplete="off" spellcheck={false} onInput={(e) => set({ exclude: e.currentTarget.value.slice(0, 100) })} />
          </div>
          <NumField id="pw-count" label="作る数" value={ctx.s.pwCount} min={1} max={500} suffix="個" onChange={(v) => ctx.set({ pwCount: v })} />
        </div>
      </section>
    </div>
  );
}

// ---------- パスフレーズ ----------

const SEP_LABEL: Record<string, string> = { '-': 'ハイフン（-）', '.': 'ドット（.）', _: 'アンダーバー（_）', ' ': '空白', '': 'なし（つなげる）', '+': 'プラス（+）', '/': 'スラッシュ（/）' };

export function PassphraseTool({ ctx }: { ctx: Ctx }) {
  const o = ctx.s.phrase;
  const set = (patch: Partial<typeof o>) => ctx.set({ phrase: { ...o, ...patch } });
  const [items, again] = useGenerated(ctx, () => Array.from({ length: ctx.s.phraseCount }, () => generatePassphrase(o)), [JSON.stringify(o), ctx.s.phraseCount]);
  const bits = passphraseEntropy(o);
  return (
    <div class="tool" id="tool-passphrase">
      <section class="card result-card" aria-labelledby="pp-res-h">
        <h2 id="pp-res-h" class="card-h">作ったパスフレーズ</h2>
        <ResultList items={items} ctx={ctx} what="パスフレーズ" maskable rec="パスフレーズ" />
        <Meter bits={bits} label="この設定の強さ" />
        <ResultActions ctx={ctx} items={items} onAgain={again} what="パスフレーズ" file="passphrases.txt" card rec="パスフレーズ" />
      </section>
      <section class="card" aria-labelledby="pp-opt-h">
        <h2 id="pp-opt-h" class="card-h">条件</h2>
        <div class="row2">
          <NumField id="pp-words" label="単語の数" value={o.words} min={2} max={12} suffix="語" onChange={(v) => set({ words: v })} />
          <Select<WordList>
            id="pp-list"
            label="単語の種類"
            value={o.list}
            options={[
              { id: 'romaji', label: `ローマ字の日本語（${wordList('romaji').length} 語）` },
              { id: 'english', label: `やさしい英単語（${wordList('english').length} 語）` },
              { id: 'mix', label: `両方まぜる（${wordList('mix').length} 語）` },
            ]}
            onChange={(v) => set({ list: v })}
          />
        </div>
        <div class="row2">
          <Select id="pp-sep" label="区切り" value={o.separator} options={PASSPHRASE_SEPARATORS.map((x) => ({ id: x, label: SEP_LABEL[x] }))} onChange={(v) => set({ separator: v })} />
          <Select
            id="pp-cap"
            label="大文字"
            value={o.capitalize}
            options={[
              { id: 'none', label: 'すべて小文字' },
              { id: 'first', label: '各単語の先頭を大文字' },
              { id: 'one', label: 'どれか 1 語を大文字' },
            ]}
            onChange={(v) => set({ capitalize: v })}
          />
        </div>
        <Check label="数字を足す（どれかの単語の後ろに 0〜99）" checked={o.addNumber} onChange={(v) => set({ addNumber: v })} />
        <Check label="記号を 1 つ足す" checked={o.addSymbol} onChange={(v) => set({ addSymbol: v })} />
        <NumField id="pp-count" label="作る数" value={ctx.s.phraseCount} min={1} max={100} suffix="個" onChange={(v) => ctx.set({ phraseCount: v })} />
        <p class="note">単語はこのツールのために選んだ、身近でやさしい言葉のリストから、暗号用の乱数で選びます。5 語以上（ローマ字なら約 40 ビット以上）がおすすめです。</p>
      </section>
    </div>
  );
}

// ---------- PIN ----------

export function PinTool({ ctx }: { ctx: Ctx }) {
  const o = ctx.s.pin;
  const set = (patch: Partial<typeof o>) => ctx.set({ pin: { ...o, ...patch } });
  const [items, again] = useGenerated(ctx, () => Array.from({ length: ctx.s.pinCount }, () => generatePin(o)), [JSON.stringify(o), ctx.s.pinCount]);
  return (
    <div class="tool" id="tool-pin">
      <section class="card result-card" aria-labelledby="pin-res-h">
        <h2 id="pin-res-h" class="card-h">作った PIN（暗証番号）</h2>
        <ResultList items={items} ctx={ctx} what="PIN" maskable rec="PIN" />
        <ResultActions ctx={ctx} items={items} onAgain={again} what="PIN" card rec="PIN" />
      </section>
      <section class="card" aria-labelledby="pin-opt-h">
        <h2 id="pin-opt-h" class="card-h">条件</h2>
        <div class="seg" role="radiogroup" aria-label="桁数">
          {[4, 5, 6, 7, 8].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={o.length === n} onClick={() => set({ length: n })}>
              {n} 桁
            </button>
          ))}
        </div>
        <Check label="連番を避ける（123・987 など 3 桁以上）" checked={o.avoidSequence} onChange={(v) => set({ avoidSequence: v })} />
        <Check label="同じ数字の連続・くり返しを避ける（111・1212 など）" checked={o.avoidRepeat} onChange={(v) => set({ avoidRepeat: v })} />
        <Check label="よく使われる番号・西暦や月日に見える番号を避ける" checked={o.avoidCommon} onChange={(v) => set({ avoidCommon: v })} />
        <NumField id="pin-count" label="作る数" value={ctx.s.pinCount} min={1} max={100} suffix="個" onChange={(v) => ctx.set({ pinCount: v })} />
        <p class="note">誕生日・電話番号・車のナンバーなど、本人に関係のある数字は使わないでください。キャッシュカードの暗証番号は、金融機関の窓口・ATM・公式アプリの手順で変更します。</p>
      </section>
    </div>
  );
}

// ---------- ランダム文字列 ----------


export function RandomTool({ ctx }: { ctx: Ctx }) {
  const o = ctx.s.random;
  const set = (patch: Partial<typeof o>) => ctx.set({ random: { ...o, ...patch } });
  const unit = RANDOM_FORMATS.find((f) => f.id === o.fmt)!.unit;
  const [items, again, err] = useGenerated(ctx, () => Array.from({ length: o.count }, () => randomString(o.fmt, o.size, o.custom)), [JSON.stringify(o)]);
  return (
    <div class="tool" id="tool-random">
      <section class="card result-card" aria-labelledby="rs-res-h">
        <h2 id="rs-res-h" class="card-h">作ったランダム文字列</h2>
        {err ? (
          <p class="error" role="alert">
            {err}
          </p>
        ) : (
          <ResultList items={items} ctx={ctx} what="文字列" />
        )}
        <Meter bits={randomStringEntropy(o.fmt, o.size, o.custom)} label="1 つあたりの強さ" />
        <ResultActions ctx={ctx} items={items} onAgain={again} what="文字列" file="random.txt" />
      </section>
      <section class="card" aria-labelledby="rs-opt-h">
        <h2 id="rs-opt-h" class="card-h">形式</h2>
        <div class="chips" role="group" aria-label="よく使う形式">
          {RANDOM_PRESETS.map((p) => (
            <button type="button" key={p.id} class="chip" aria-pressed={o.fmt === p.fmt && o.size === p.size} onClick={() => set({ fmt: p.fmt, size: p.size })}>
              {p.label}
            </button>
          ))}
        </div>
        <div class="row2">
          <Select id="rs-fmt" label="文字の種類" value={o.fmt} options={RANDOM_FORMATS} onChange={(v) => set({ fmt: v })} />
          <NumField id="rs-size" label={unit === 'bytes' ? '長さ（バイト数）' : '長さ（文字数）'} value={o.size} min={1} max={1024} suffix={unit === 'bytes' ? 'バイト' : '文字'} onChange={(v) => set({ size: v })} />
        </div>
        {o.fmt === 'custom' && (
          <div class="field">
            <label for="rs-custom">使う文字</label>
            <input id="rs-custom" type="text" value={o.custom} placeholder="例: ABCDEF0123456789" autocomplete="off" spellcheck={false} onInput={(e) => set({ custom: e.currentTarget.value.slice(0, 500) })} />
          </div>
        )}
        <NumField id="rs-count" label="作る数" value={o.count} min={1} max={500} suffix="個" onChange={(v) => set({ count: v })} />
      </section>
    </div>
  );
}

// ---------- UUID・ULID ----------

const v7 = makeUuidV7();
const ulid = makeUlid();
const makeId = (k: IdKind) => (k === 'uuid4' ? uuidV4() : k === 'uuid7' ? v7() : ulid());

export function IdsTool({ ctx }: { ctx: Ctx }) {
  const o = ctx.s.ids;
  const set = (patch: Partial<typeof o>) => ctx.set({ ids: { ...o, ...patch } });
  const [items, again] = useGenerated(ctx, () => Array.from({ length: o.count }, () => formatId(makeId(o.kind), o.kind, o.fmt)), [JSON.stringify(o)]);
  const [probe, setProbe] = useState('');
  const info = useMemo(() => {
    const t = probe.trim();
    if (!t) return null;
    const u = parseUuid(t);
    if (u) return `UUID バージョン ${u.version}・${u.variant}${u.time !== undefined ? `・作成時刻 ${fmtTime(u.time)}（この端末の時刻帯）` : ''}`;
    const ms = ulidTime(t);
    if (ms !== null) return `ULID・作成時刻 ${fmtTime(ms)}（この端末の時刻帯）`;
    return 'UUID・ULID の形ではありません。';
  }, [probe]);
  return (
    <div class="tool" id="tool-ids">
      <section class="card result-card" aria-labelledby="id-res-h">
        <h2 id="id-res-h" class="card-h">作った {ID_KINDS.find((k) => k.id === o.kind)!.label}</h2>
        <ResultList items={items} ctx={ctx} what="ID" />
        <ResultActions ctx={ctx} items={items} onAgain={again} what="ID" file={`${o.kind}.txt`} />
      </section>
      <section class="card" aria-labelledby="id-opt-h">
        <h2 id="id-opt-h" class="card-h">種類と書式</h2>
        <div class="seg" role="radiogroup" aria-label="ID の種類">
          {ID_KINDS.map((k) => (
            <button type="button" key={k.id} role="radio" aria-checked={o.kind === k.id} onClick={() => set({ kind: k.id })}>
              {k.label}
            </button>
          ))}
        </div>
        <p class="note">
          {o.kind === 'uuid4' && 'v4 は 122 ビットの乱数でできた、もっとも一般的な UUID です。'}
          {o.kind === 'uuid7' && 'v7 は先頭 48 ビットが作成時刻（ミリ秒）なので、作った順に並びます。データベースの主キーに向きます（RFC 9562）。'}
          {o.kind === 'ulid' && 'ULID は 26 文字（時刻 10 文字＋乱数 16 文字）の、作った順に並ぶ ID です。同じミリ秒の中でも順序を保ちます。'}
        </p>
        {o.kind !== 'ulid' ? (
          <div class="checks-inline">
            <Check label="大文字" checked={o.fmt.upper} onChange={(v) => set({ fmt: { ...o.fmt, upper: v } })} />
            <Check label="ハイフンあり" checked={o.fmt.hyphen} onChange={(v) => set({ fmt: { ...o.fmt, hyphen: v } })} />
            <Check label="{ } で囲む" checked={o.fmt.braces} onChange={(v) => set({ fmt: { ...o.fmt, braces: v } })} />
          </div>
        ) : (
          <Check label="大文字（仕様の標準）" checked={o.fmt.upper} onChange={(v) => set({ fmt: { ...o.fmt, upper: v } })} />
        )}
        <NumField id="id-count" label="作る数" value={o.count} min={1} max={1000} suffix="個" onChange={(v) => set({ count: v })} />
        <div class="field">
          <label for="id-probe">UUID・ULID を読み取る（バージョン・作成時刻）</label>
          <input id="id-probe" type="text" value={probe} autocomplete="off" spellcheck={false} placeholder="例: 0190a1b2-…" onInput={(e) => setProbe(e.currentTarget.value)} />
          {info && (
            <p class="probe" aria-live="polite">
              {info}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
