import { useMemo, useState } from 'preact/hooks';
import { BASIS_LABEL, fmt, formatMinutes, splitSentences, type CountBasis, type Stats } from '../lib/count.ts';
import { RULE_LABEL, RULES, type Issue, type RuleId } from '../lib/check.ts';
import { describeGenkou, layoutGenkou, type GenkouResult } from '../lib/genkou.ts';
import { countHashtags, evaluatePreset, findPreset, PRESET_GROUPS, PRESETS } from '../lib/presets.ts';
import { KIND_LABEL, KIND_ORDER, kanjiAdvice, kindBreakdown, wordRanking } from '../lib/stats.ts';
import type { Settings } from '../lib/storage.ts';
import { evaluateTarget, isValidTarget, QUICK_TARGETS, targetLabel, type Target, type TargetMode } from '../lib/target.ts';
import { TRANSFORMS, type TransformId } from '../lib/transform.ts';
import { Meter, Switch } from './ui.tsx';

type SetSettings = (patch: Partial<Settings>) => void;

// ---- 数える ------------------------------------------------------------------

export function CountPanel({ stats, genkou, sel }: { stats: Stats; genkou: GenkouResult; sel: { stats: Stats | null } }) {
  const rows: Array<[string, string, string?]> = [
    ['文字数（空白・改行を含む）', `${fmt(stats.total)} 字`],
    ['文字数（改行を除く）', `${fmt(stats.noNewline)} 字`, '空白は数える'],
    ['文字数（空白・改行を除く）', `${fmt(stats.noSpace)} 字`],
    ['全角換算', `${fmt(stats.fullWidthEq)} 字`, '半角 1 字を 0.5 字として'],
    ['半角換算', `${fmt(stats.halfWidthUnits)}`, '全角 2・半角 1（改行を除く）'],
    ['バイト数（UTF-8）', `${fmt(stats.bytesUtf8)} バイト`],
    ['バイト数（Shift_JIS 換算）', `${fmt(stats.bytesSjis)} バイト`, '全角 2・半角 1'],
    ['行数', `${fmt(stats.lines)} 行`, `空行 ${fmt(stats.blankLines)} 行を含む`],
    ['段落数', `${fmt(stats.paragraphs)}`, '空でない行の数'],
    ['単語数', `${fmt(stats.words)}`, '日本語は分かち書きの目安'],
    ['文の数', `${fmt(stats.sentences)}`],
    ['空白の数', `${fmt(stats.spaces)}`, '半角・全角スペース、タブ'],
    ['原稿用紙（400 字詰め）', describeGenkou(genkou, 20), `${fmt(genkou.lineCount)} 行`],
    ['読む時間の目安', formatMinutes(stats.readMinutes), '1 分 500 字'],
    ['話す時間の目安', formatMinutes(stats.speakMinutes), '1 分 300 字（スピーチ・動画の台本）'],
  ];
  return (
    <div class="panel-inner">
      {sel.stats && (
        <p class="sel-note" role="status">
          選択中の範囲: <strong class="num">{fmt(sel.stats.noSpace)} 字</strong>（空白・改行を含むと {fmt(sel.stats.total)} 字）
        </p>
      )}
      <dl class="stat-table">
        {rows.map(([k, v, note]) => (
          <div class="stat-row" key={k}>
            <dt>
              {k}
              {note && <small>{note}</small>}
            </dt>
            <dd class="num">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// ---- 目標・媒体 ----------------------------------------------------------------

const MODE_LABEL: Record<TargetMode, string> = { max: '〜字以内', range: '〜から〜字', approx: '〜字程度' };

export function TargetPanel({ text, stats, settings, set }: { text: string; stats: Stats; settings: Settings; set: SetSettings }) {
  const t = settings.target;
  const [draft, setDraft] = useState<Target>(t ?? { mode: 'max', a: 800 });
  const [error, setError] = useState('');
  const count = stats[settings.basis];
  const ev = t ? evaluateTarget(count, t) : null;
  const preset = findPreset(settings.preset) ?? PRESETS[0];
  const pr = evaluatePreset(text, preset);
  const all = useMemo(() => PRESETS.map((p) => evaluatePreset(text, p)), [text]);

  const apply = (next: Target) => {
    if (!isValidTarget(next)) {
      setError('文字数は 1 以上の数字で入れてください。');
      return;
    }
    setError('');
    setDraft(next);
    set({ target: next });
  };
  const num = (v: string) => Number(v.replace(/[,，\s]/g, '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)));

  return (
    <div class="panel-inner">
      <section class="card" aria-labelledby="target-h">
        <h3 id="target-h">目標文字数</h3>
        {ev && t ? (
          <div class={`target-status st-${ev.state}`}>
            <div class="target-top">
              <span class="target-count num">
                {fmt(count)}
                <small> / {targetLabel(t)}</small>
              </span>
              <span class="badge">{ev.state === 'ok' ? '範囲内' : ev.state === 'over' ? 'オーバー' : ev.state === 'under' ? '不足' : '未入力'}</span>
            </div>
            <Meter value={ev.progress} state={ev.state} label={`目標 ${targetLabel(t)} に対する文字数`} minMark={ev.minMark} />
            <p class="target-msg" data-testid="target-msg">
              {ev.message}
            </p>
          </div>
        ) : (
          <p class="muted">目標を決めると、あと何字・何字オーバーかを表示します。</p>
        )}
        <form
          class="target-form"
          onSubmit={(e) => {
            e.preventDefault();
            apply(draft);
          }}
        >
          <fieldset class="seg">
            <legend class="sr-only">目標の書き方</legend>
            {(Object.keys(MODE_LABEL) as TargetMode[]).map((m) => (
              <label key={m} class={draft.mode === m ? 'on' : ''}>
                <input type="radio" name="tmode" value={m} checked={draft.mode === m} onChange={() => setDraft({ ...draft, mode: m, b: m === 'range' ? (draft.b ?? Math.round(draft.a * 1.25)) : draft.b })} />
                {MODE_LABEL[m]}
              </label>
            ))}
          </fieldset>
          <div class="target-inputs">
            <label>
              <span>{draft.mode === 'range' ? '下限' : draft.mode === 'max' ? '上限' : '目安'}</span>
              <input type="text" inputMode="numeric" value={String(draft.a || '')} onInput={(e) => setDraft({ ...draft, a: num((e.currentTarget as HTMLInputElement).value) })} aria-label={draft.mode === 'range' ? '下限の文字数' : '目標の文字数'} />
              <span>字</span>
            </label>
            {draft.mode === 'range' && (
              <label>
                <span>上限</span>
                <input type="text" inputMode="numeric" value={String(draft.b || '')} onInput={(e) => setDraft({ ...draft, b: num((e.currentTarget as HTMLInputElement).value) })} aria-label="上限の文字数" />
                <span>字</span>
              </label>
            )}
            <button type="submit" class="btn primary sm">
              設定
            </button>
          </div>
          {error && (
            <p class="error" role="alert">
              {error}
            </p>
          )}
          <label class="inline-select">
            <span>数え方</span>
            <select value={settings.basis} onChange={(e) => set({ basis: (e.currentTarget as HTMLSelectElement).value as CountBasis })}>
              {(Object.keys(BASIS_LABEL) as CountBasis[]).map((b) => (
                <option key={b} value={b}>
                  {BASIS_LABEL[b]}
                </option>
              ))}
            </select>
          </label>
        </form>
        <div class="chips" role="group" aria-label="よく使う目標">
          {QUICK_TARGETS.map((q) => (
            <button key={targetLabel(q)} type="button" class={`chip${t && targetLabel(t) === targetLabel(q) ? ' on' : ''}`} onClick={() => apply(q)}>
              {targetLabel(q)}
            </button>
          ))}
          {t && (
            <button type="button" class="chip ghost" onClick={() => set({ target: null })}>
              目標を解除
            </button>
          )}
        </div>
      </section>

      <section class="card" aria-labelledby="preset-h">
        <h3 id="preset-h">SNS・媒体の上限</h3>
        <label class="inline-select full">
          <span>媒体</span>
          <select value={preset.id} onChange={(e) => set({ preset: (e.currentTarget as HTMLSelectElement).value })} aria-label="媒体を選ぶ">
            {PRESET_GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {PRESETS.filter((p) => p.group === g).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}（{fmt(p.limit)}
                    {p.unit === 'x' ? '・全角 140' : p.unit === 'half' ? '・半角' : ''}）
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div class={`preset-big ${pr.over ? 'st-over' : pr.under ? 'st-under' : pr.used ? 'st-ok' : 'st-empty'}`} data-testid="preset-result">
          <p class="preset-remaining">
            {pr.over ? (
              <>
                <span class="label">オーバー</span>
                <strong class="num">{pr.remainingLabel}</strong>
              </>
            ) : (
              <>
                <span class="label">残り</span>
                <strong class="num">{pr.remainingLabel}</strong>
              </>
            )}
          </p>
          <Meter value={pr.ratio} state={pr.over ? 'over' : pr.under ? 'under' : pr.used ? 'ok' : 'empty'} label={`${preset.label}の上限に対する文字数`} minMark={preset.min ? preset.min / preset.limit : undefined} />
          <p class="muted small">
            {preset.label}: {pr.usedLabel} / {fmt(preset.limit)}
            {pr.under && preset.min ? `（${fmt(preset.min)} 字以上が目安）` : ''}
          </p>
          {preset.id.startsWith('instagram') && <p class="small">ハッシュタグ: {countHashtags(text)} / 30 個</p>}
          {preset.note && <p class="hint">{preset.note}</p>}
        </div>
        <details class="all-presets">
          <summary>すべての媒体で確認する</summary>
          <table class="preset-table">
            <thead>
              <tr>
                <th scope="col">媒体</th>
                <th scope="col">上限</th>
                <th scope="col">残り</th>
              </tr>
            </thead>
            <tbody>
              {all.map((r) => (
                <tr key={r.preset.id} class={r.over ? 'over' : ''}>
                  <th scope="row">
                    <button type="button" class="linkish" onClick={() => set({ preset: r.preset.id })}>
                      {r.preset.label}
                    </button>
                  </th>
                  <td class="num">{fmt(r.preset.limit)}</td>
                  <td class="num">{r.over ? `✕ ${fmt(-r.remaining)} 超過` : `○ ${fmt(r.remaining)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
    </div>
  );
}

// ---- チェック ----------------------------------------------------------------

export function CheckPanel({
  text,
  issues,
  settings,
  set,
  active,
  onPick,
}: {
  text: string;
  issues: Issue[];
  settings: Settings;
  set: SetSettings;
  active: number | null;
  onPick: (i: number) => void;
}) {
  const warn = issues.filter((i) => i.severity === 'warn').length;
  const byRule = useMemo(() => {
    const m = new Map<RuleId, number>();
    for (const i of issues) m.set(i.rule, (m.get(i.rule) ?? 0) + 1);
    return m;
  }, [issues]);
  const shown = issues.slice(0, 300);
  const excerpt = (iss: Issue) => {
    const s = text.slice(iss.start, iss.end);
    const arr = Array.from(s);
    return arr.length > 40 ? `${arr.slice(0, 18).join('')}…${arr.slice(-14).join('')}` : s;
  };
  return (
    <div class="panel-inner">
      <div class="check-summary" role="status" aria-live="polite">
        {!text.trim() ? (
          <p class="muted">文章を入力すると、気になる箇所をここに表示します。</p>
        ) : issues.length === 0 ? (
          <p class="ok-msg">✓ 気になる箇所は見つかりませんでした。</p>
        ) : (
          <p>
            <strong class="num">{issues.length} 件</strong>の指摘（要確認 {warn}・参考 {issues.length - warn}）
          </p>
        )}
      </div>
      <div class="check-opts">
        <label class="inline-select">
          <span>文の長さの上限</span>
          <select value={String(settings.maxSentence)} onChange={(e) => set({ maxSentence: Number((e.currentTarget as HTMLSelectElement).value) })}>
            {[40, 60, 80, 100, 120].map((n) => (
              <option key={n} value={n}>
                {n} 字を超える文
              </option>
            ))}
          </select>
        </label>
        <Switch checked={settings.highlight} onChange={(v) => set({ highlight: v })} label="本文にハイライト" />
      </div>
      <details class="rules">
        <summary>チェックする項目（{RULES.filter((r) => settings.rules[r.id] !== false).length}/{RULES.length}）</summary>
        <ul>
          {RULES.map((r) => (
            <li key={r.id}>
              <label class="check">
                <input type="checkbox" checked={settings.rules[r.id] !== false} onChange={(e) => set({ rules: { ...settings.rules, [r.id]: (e.currentTarget as HTMLInputElement).checked } })} />
                <span>
                  {r.label}
                  {byRule.get(r.id) ? <em class="count"> {byRule.get(r.id)}</em> : null}
                  <small>{r.desc}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </details>
      {shown.length > 0 && (
        <ol class="issues" aria-label="指摘の一覧">
          {shown.map((iss, i) => (
            <li key={`${iss.rule}-${iss.start}-${iss.end}`}>
              <button type="button" class={`issue sev-${iss.severity}${active === i ? ' active' : ''}`} onClick={() => onPick(i)} aria-current={active === i ? 'true' : undefined}>
                <span class="issue-tag">{RULE_LABEL[iss.rule]}</span>
                <q class="issue-text">{excerpt(iss)}</q>
                <span class="issue-msg">{iss.message}</span>
                {iss.hint && <span class="issue-hint">{iss.hint}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
      {issues.length > shown.length && <p class="muted small">ほか {issues.length - shown.length} 件</p>}
      <p class="hint">機械的に見つけやすいものに絞った簡易チェックです。文脈によっては問題のない表現も指摘します。</p>
    </div>
  );
}

// ---- 整形 --------------------------------------------------------------------

export function FormatPanel({
  onApply,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  hasSelection,
}: {
  onApply: (id: TransformId) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
}) {
  const groups = [...new Set(TRANSFORMS.map((t) => t.group))];
  return (
    <div class="panel-inner">
      <div class="undo-row">
        <button type="button" class="btn sm" onClick={onUndo} disabled={!canUndo}>
          ↶ 元に戻す
        </button>
        <button type="button" class="btn sm" onClick={onRedo} disabled={!canRedo}>
          ↷ やり直す
        </button>
      </div>
      <p class="hint">{hasSelection ? '選択している範囲だけに適用します。' : '本文全体に適用します（範囲を選択すると、その部分だけに適用）。'}</p>
      {groups.map((g) => (
        <section key={g} class="fmt-group" aria-label={g}>
          <h3>{g}</h3>
          <div class="fmt-grid">
            {TRANSFORMS.filter((t) => t.group === g).map((t) => (
              <button key={t.id} type="button" class="fmt-btn" onClick={() => onApply(t.id)}>
                <span>{t.label}</span>
                <small>{t.desc}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---- 分析 --------------------------------------------------------------------

export function AnalyzePanel({ text, focusWord, onWord }: { text: string; focusWord: string | null; onWord: (w: string | null) => void }) {
  const kinds = useMemo(() => kindBreakdown(text), [text]);
  const words = useMemo(() => wordRanking(text, 20), [text]);
  const sent = useMemo(() => {
    const ss = splitSentences(text)
      .map((s) => Array.from(s.text.replace(/\s/g, '')).length)
      .filter((n) => n > 0);
    if (!ss.length) return null;
    return { avg: Math.round(ss.reduce((a, b) => a + b, 0) / ss.length), max: Math.max(...ss), n: ss.length };
  }, [text]);
  const maxCount = words[0]?.count ?? 1;
  return (
    <div class="panel-inner">
      <section class="card" aria-labelledby="kind-h">
        <h3 id="kind-h">文字の種類</h3>
        {kinds.total === 0 ? (
          <p class="muted">文章を入力すると、ひらがな・カタカナ・漢字などの割合を表示します。</p>
        ) : (
          <>
            <div class="kind-bar" aria-hidden="true">
              {KIND_ORDER.filter((k) => kinds.counts[k] > 0).map((k) => (
                <span key={k} class={`kb kb-${k}`} style={{ flexGrow: kinds.counts[k] }} />
              ))}
            </div>
            <table class="kind-table">
              <tbody>
                {KIND_ORDER.map((k) => (
                  <tr key={k}>
                    <th scope="row">
                      <span class={`dot kb-${k}`} aria-hidden="true" />
                      {KIND_LABEL[k]}
                    </th>
                    <td class="num">{fmt(kinds.counts[k])} 字</td>
                    <td class="num">{kinds.total ? ((kinds.counts[k] / kinds.total) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p class="advice" data-testid="kanji-rate">
              {kanjiAdvice(kinds.kanjiRate, kinds.total)}
            </p>
          </>
        )}
      </section>
      {sent && (
        <section class="card" aria-labelledby="sent-h">
          <h3 id="sent-h">文の長さ</h3>
          <p>
            平均 <strong class="num">{sent.avg} 字</strong>・最長 <strong class="num">{sent.max} 字</strong>（{sent.n} 文）
          </p>
          <p class="hint">一文は 40〜60 字ほどが読みやすい目安です。</p>
        </section>
      )}
      <section class="card" aria-labelledby="word-h">
        <h3 id="word-h">よく使う語</h3>
        {words.length === 0 ? (
          <p class="muted">2 回以上出てくる語などを、多い順に表示します。</p>
        ) : (
          <>
            <p class="hint">語を押すと本文の中の位置をハイライトします。</p>
            <ol class="ranking">
              {words.map((w) => (
                <li key={w.word}>
                  <button type="button" class={`rank-btn${focusWord === w.word ? ' on' : ''}`} aria-pressed={focusWord === w.word} onClick={() => onWord(focusWord === w.word ? null : w.word)}>
                    <span class="rank-word">{w.word}</span>
                    <span class="rank-bar" style={{ width: `${(w.count / maxCount) * 100}%` }} aria-hidden="true" />
                    <span class="rank-count num">{w.count} 回</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}

// ---- 原稿用紙 ----------------------------------------------------------------

export function GenkouPanel({ text, settings, set }: { text: string; settings: Settings; set: SetSettings }) {
  const [rows, setRows] = useState(20);
  const cols = 20;
  const r = useMemo(() => layoutGenkou(text, { cols, rows, indent: settings.genkouIndent, halfPair: settings.genkouHalfPair }), [text, rows, settings.genkouIndent, settings.genkouHalfPair]);
  const MAX_PAGES = 5;
  const pages: string[][][] = [];
  for (let p = 0; p < Math.min(r.pages, MAX_PAGES); p++) pages.push(r.lines.slice(p * rows, (p + 1) * rows));
  return (
    <div class="panel-inner">
      <div class="genkou-summary">
        <p class="genkou-big" data-testid="genkou-result">
          <strong class="num">{describeGenkou(r, rows)}</strong>
        </p>
        <p class="muted small">
          {cols * rows} 字詰めで {fmt(r.lineCount)} 行（{r.pagesExact.toFixed(2)} 枚分）
          {r.hangs > 0 && `・行頭の句読点などのぶら下げ ${r.hangs} 回`}
        </p>
      </div>
      <div class="genkou-opts">
        <label class="inline-select">
          <span>用紙の種類</span>
          <select value={String(rows)} onChange={(e) => setRows(Number((e.currentTarget as HTMLSelectElement).value))}>
            <option value="20">400 字詰め（20×20）</option>
            <option value="10">200 字詰め（20×10）</option>
          </select>
        </label>
        <Switch checked={settings.genkouIndent} onChange={(v) => set({ genkouIndent: v })} label="段落の頭を 1 字下げ" />
        <Switch checked={settings.genkouHalfPair} onChange={(v) => set({ genkouHalfPair: v })} label="半角英数字は 2 字で 1 マス" />
      </div>
      {pages.length > 0 ? (
        <div class="genkou-pages">
          {pages.map((pg, pi) => (
            <figure key={pi} class="genkou-page">
              <figcaption>{pi + 1} 枚目</figcaption>
              <div class="genkou-grid" style={{ '--cols': cols }} role="img" aria-label={`原稿用紙 ${pi + 1} 枚目のプレビュー`}>
                {Array.from({ length: rows }, (_, li) => (pg[li] ?? Array(cols).fill('')).map((c, ci) => <span key={`${li}-${ci}`} class={`gc${c.length > 1 && !/^[A-Za-z0-9]{2}$/.test(c) ? ' hang' : ''}`}>{c}</span>))}
              </div>
            </figure>
          ))}
          {r.pages > MAX_PAGES && <p class="muted small">プレビューは {MAX_PAGES} 枚目まで表示しています。</p>}
        </div>
      ) : (
        <p class="muted">文章を入力すると、原稿用紙に書いたときのマス目を表示します。</p>
      )}
      <p class="hint">改行ごとに新しい行から書き、句読点や閉じかっこが行頭に来るときは前の行の最後のマスにぶら下げて数えます（近似）。</p>
    </div>
  );
}
