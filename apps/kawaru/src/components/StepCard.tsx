import { useState } from 'preact/hooks';
import { guessMojibake } from '../lib/mojibake.ts';
import { OP_MAP, type ParamDef, type Params, type Step, type StepResult } from '../lib/ops.ts';
import { emptyRule, rulesFromTable, type Rule } from '../lib/replace.ts';
import type { RuleSet } from '../lib/storage.ts';

type Props = {
  step: Step;
  index: number;
  total: number;
  result?: StepResult;
  /** このステップに入る文字列（文字化けの候補を出すため） */
  inputText: string;
  onChange: (p: Params) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  ruleSets: RuleSet[];
  onSaveRuleSet: (name: string, rules: Rule[]) => void;
  onDeleteRuleSet: (name: string) => void;
  onUseText: (text: string) => void;
  onCopyText: (text: string) => void;
};

export function StepCard(props: Props) {
  const { step, index, total, result } = props;
  const op = OP_MAP.get(step.op)!;
  const set = (k: string, v: Params[string]) => props.onChange({ ...step.p, [k]: v });
  const id = (k: string) => `s${index}-${step.op}-${k}`;
  const out = result?.out;
  return (
    <li class="step" data-testid="step" data-op={step.op}>
      <div class="step-head">
        <h3 class="step-title">
          {total > 1 && <span class="step-no">{index + 1}</span>}
          {op.label}
        </h3>
        <div class="step-tools">
          {total > 1 && (
            <>
              <button type="button" class="icon-btn" onClick={() => props.onMove(-1)} disabled={index === 0} aria-label={`${op.label} を上へ`} title="上へ">
                ↑
              </button>
              <button type="button" class="icon-btn" onClick={() => props.onMove(1)} disabled={index === total - 1} aria-label={`${op.label} を下へ`} title="下へ">
                ↓
              </button>
            </>
          )}
          <button type="button" class="icon-btn" onClick={props.onRemove} aria-label={`${op.label} をはずす`} title="はずす">
            ×
          </button>
        </div>
      </div>
      <p class="step-desc">{op.desc}</p>
      {op.params.length > 0 && (
        <div class="params">
          {op.params.map((d) => (
            <ParamField key={d.k} d={d} id={id(d.k)} value={step.p[d.k]} onChange={(v) => set(d.k, v)} {...(d.type === 'rules' ? { rulesProps: props, result, pre: `s${index}` } : {})} />
          ))}
        </div>
      )}
      {out?.error && step.op !== 'replace' && (
        <p class="step-msg is-error" role="alert">
          {out.error}
        </p>
      )}
      {out?.note && <p class="step-msg">{out.note}</p>}
      {step.op === 'mojibake' && <Candidates text={props.inputText} onUse={props.onUseText} onCopy={props.onCopyText} />}
    </li>
  );
}

function ParamField({ d, id, value, onChange, rulesProps, result, pre = '' }: { d: ParamDef; id: string; value: Params[string]; onChange: (v: Params[string]) => void; rulesProps?: Props; result?: StepResult; pre?: string }) {
  switch (d.type) {
    case 'bool':
      return (
        <label class="check" for={id}>
          <input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange((e.currentTarget as HTMLInputElement).checked)} />
          <span>{d.label}</span>
        </label>
      );
    case 'select':
      return (
        <div class="field">
          <label for={id}>{d.label}</label>
          <select id={id} value={String(value)} onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value)}>
            {d.options.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      );
    case 'text':
      return (
        <div class="field">
          <label for={id}>{d.label}</label>
          <input id={id} type="text" value={String(value)} placeholder={d.placeholder} spellcheck={false} autocomplete="off" onInput={(e) => onChange((e.currentTarget as HTMLInputElement).value)} />
        </div>
      );
    case 'number':
      return (
        <div class="field field-num">
          <label for={id}>{d.label}</label>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            value={String(value)}
            min={d.min}
            max={d.max}
            onInput={(e) => {
              const n = Number((e.currentTarget as HTMLInputElement).value);
              if (Number.isFinite(n) && (e.currentTarget as HTMLInputElement).value !== '') onChange(Math.min(d.max, Math.max(d.min, n)));
            }}
          />
        </div>
      );
    case 'rules':
      return <RulesEditor rules={(value as Rule[]) ?? []} onChange={onChange} p={rulesProps!} result={result} pre={pre} />;
  }
}

function RulesEditor({ rules, onChange, p, result, pre }: { rules: Rule[]; onChange: (r: Rule[]) => void; p: Props; result?: StepResult; pre: string }) {
  const [csv, setCsv] = useState('');
  const [name, setName] = useState('');
  const upd = (i: number, r: Partial<Rule>) => onChange(rules.map((x, j) => (j === i ? { ...x, ...r } : x)));
  const counts = result?.out.counts ?? [];
  const errors = result?.out.errors ?? [];
  return (
    <div class="rules" data-testid="rules">
      <ol class="rule-list">
        {rules.map((r, i) => (
          <li key={i} class={`rule${r.on ? '' : ' is-off'}`} data-testid="rule">
            <div class="rule-main">
              <label class="sr-only" for={`${pre}-rf-${i}`}>
                {`ルール ${i + 1} の検索する文字`}
              </label>
              <input id={`${pre}-rf-${i}`} class="rule-from" type="text" value={r.from} placeholder={r.regex ? '正規表現' : '検索する文字'} spellcheck={false} autocomplete="off" onInput={(e) => upd(i, { from: (e.currentTarget as HTMLInputElement).value })} />
              <span class="rule-arrow" aria-hidden="true">
                →
              </span>
              <label class="sr-only" for={`${pre}-rt-${i}`}>
                {`ルール ${i + 1} の置換後の文字`}
              </label>
              <input id={`${pre}-rt-${i}`} class="rule-to" type="text" value={r.to} placeholder="置換後（空なら削除）" spellcheck={false} autocomplete="off" onInput={(e) => upd(i, { to: (e.currentTarget as HTMLInputElement).value })} />
              <button type="button" class="icon-btn" aria-label={`ルール ${i + 1} を削除`} title="ルールを削除" onClick={() => onChange(rules.filter((_, j) => j !== i))}>
                ×
              </button>
            </div>
            <div class="rule-opts">
              <label class="check small">
                <input type="checkbox" checked={r.on} onChange={(e) => upd(i, { on: (e.currentTarget as HTMLInputElement).checked })} />
                <span>使う</span>
              </label>
              <label class="check small">
                <input type="checkbox" checked={r.regex} onChange={(e) => upd(i, { regex: (e.currentTarget as HTMLInputElement).checked })} />
                <span>正規表現</span>
              </label>
              <label class="check small">
                <input type="checkbox" checked={r.ignoreCase} onChange={(e) => upd(i, { ignoreCase: (e.currentTarget as HTMLInputElement).checked })} />
                <span>大文字小文字を区別しない</span>
              </label>
              {r.on && r.from && <span class="rule-count">{errors[i] ? '' : `${counts[i] ?? 0} か所`}</span>}
            </div>
            {errors[i] && (
              <p class="step-msg is-error" role="alert" data-testid="rule-error">
                {errors[i]}
              </p>
            )}
          </li>
        ))}
      </ol>
      <div class="row-actions">
        <button type="button" class="btn small" onClick={() => onChange([...rules, emptyRule()])}>
          ＋ ルールを追加
        </button>
        {rules.length > 0 && (
          <button type="button" class="btn small ghost" onClick={() => onChange([])}>
            ルールを全部消す
          </button>
        )}
      </div>
      <details class="mini">
        <summary>CSV から作る・ルールを保存</summary>
        <div class="field">
          <label for={`${pre}-csv`}>「検索,置換」を 1 行ずつ（タブ区切りも可）</label>
          <textarea id={`${pre}-csv`} rows={3} value={csv} spellcheck={false} placeholder={'(株),株式会社\n下さい,ください'} onInput={(e) => setCsv((e.currentTarget as HTMLTextAreaElement).value)} />
        </div>
        <div class="row-actions">
          <button type="button" class="btn small" disabled={!csv.trim()} onClick={() => (onChange([...rules.filter((r) => r.from), ...rulesFromTable(csv)]), setCsv(''))}>
            ルールに足す
          </button>
        </div>
        <div class="field">
          <label for={`${pre}-rsname`}>ルールの名前</label>
          <input id={`${pre}-rsname`} type="text" value={name} maxLength={60} placeholder="例: 社内の表記ルール" onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="row-actions">
          <button type="button" class="btn small" disabled={!name.trim() || !rules.some((r) => r.from)} onClick={() => (p.onSaveRuleSet(name.trim(), rules), setName(''))}>
            ルールを保存
          </button>
        </div>
        {p.ruleSets.length > 0 && (
          <ul class="saved-list" aria-label="保存したルール">
            {p.ruleSets.map((rs) => (
              <li key={rs.name}>
                <span class="saved-name">{rs.name}</span>
                <span class="saved-meta">{rs.rules.length} 件</span>
                <button type="button" class="btn small" onClick={() => onChange(rs.rules.map((r) => ({ ...r })))}>
                  読みこむ
                </button>
                <button type="button" class="btn small ghost" aria-label={`ルール「${rs.name}」を削除`} onClick={() => p.onDeleteRuleSet(rs.name)}>
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}

function Candidates({ text, onUse, onCopy }: { text: string; onUse: (t: string) => void; onCopy: (t: string) => void }) {
  if (!text.trim()) return null;
  const g = guessMojibake(text.slice(0, 20000), 5);
  const lost = text.includes('\ufffd');
  return (
    <div class="cands" data-testid="cands">
      <h4 class="cands-h">候補（日本語らしい順）</h4>
      {g.candidates.length === 0 ? (
        <p class="step-msg">それらしい候補は見つかりませんでした。{lost ? '「\ufffd」の部分は元のデータが失われています。元のファイルがあれば「ファイルを開く」で読み直してください。' : ''}</p>
      ) : (
        <ol class="cand-list">
          {g.candidates.map((c) => (
            <li key={c.id} class="cand" data-testid="cand">
              <p class="cand-label">{c.label}</p>
              <p class="cand-text">{c.text.length > 200 ? `${c.text.slice(0, 200)}…` : c.text}</p>
              <div class="row-actions">
                <button type="button" class="btn small" onClick={() => onUse(c.text)}>
                  入力にする
                </button>
                <button type="button" class="btn small ghost" onClick={() => onCopy(c.text)}>
                  コピー
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
