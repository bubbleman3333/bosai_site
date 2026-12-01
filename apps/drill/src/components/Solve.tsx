/** 採点モード: 画面で解いて自動で採点（タイマー・記録・まちがえた問題） */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Field, Problem } from '../gen/types.ts';
import { checkProblem } from '../lib/grade.ts';
import { fmtMs } from '../lib/records.ts';
import { AnswerValue, ExprView, ProblemBody } from './Sheet.tsx';

export type FinishInfo = { best: number | null; prevBest: number | null; streak: number };

type Props = {
  problems: Problem[];
  title: string;
  onFinish: (results: boolean[], ms: number) => FinishInfo;
  onExit: () => void;
  onNew: () => void;
  onRetry: (problems: Problem[]) => void;
  now?: () => number;
};

const inputMode = (f: Field) => (f.kind === 'frac' || f.kind === 'text' || f.kind === 'cmp' ? 'text' : f.answer.includes('.') ? 'decimal' : 'numeric');
const placeholder = (f: Field) => (f.kind === 'frac' ? '例 3/4' : f.kind === 'text' ? '例 3/6' : f.kind === 'cmp' ? '＞＜＝' : '');

export function Solve({ problems, title, onFinish, onExit, onNew, onRetry, now = Date.now }: Props) {
  const [inputs, setInputs] = useState<string[][]>(() => problems.map((p) => p.fields.map(() => '')));
  const [results, setResults] = useState<boolean[][] | null>(null);
  const [info, setInfo] = useState<FinishInfo | null>(null);
  const start = useRef(now());
  const [elapsed, setElapsed] = useState(0);
  const [finalMs, setFinalMs] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (results) return;
    const id = setInterval(() => setElapsed(now() - start.current), 1000);
    return () => clearInterval(id);
  }, [results]);

  useEffect(() => {
    root.current?.querySelector<HTMLInputElement>('input.ans-in')?.focus({ preventScroll: true });
    root.current?.scrollIntoView({ block: 'start' });
  }, []);

  const filled = inputs.filter((a) => a.every((x) => x.trim())).length;

  const grade = () => {
    const r = problems.map((p, i) => checkProblem(p, inputs[i]));
    const ms = now() - start.current;
    setResults(r);
    setFinalMs(ms);
    setInfo(onFinish(r.map((x) => x.every(Boolean)), ms));
    requestAnimationFrame(() => document.getElementById('solve-result')?.focus());
  };

  const setVal = (i: number, k: number, v: string) => setInputs((prev) => prev.map((a, x) => (x === i ? a.map((b, y) => (y === k ? v : b)) : a)));

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    const all = [...(root.current?.querySelectorAll<HTMLInputElement>('input.ans-in') ?? [])];
    const i = all.indexOf(e.currentTarget as HTMLInputElement);
    if (i >= 0 && i < all.length - 1) all[i + 1].focus();
    else grade();
  };

  const ok = results?.map((r) => r.every(Boolean));
  const correct = ok?.filter(Boolean).length ?? 0;
  const missed = useMemo(() => (ok ? problems.filter((_, i) => !ok[i]) : []), [ok]);

  const field = (i: number, k: number) => {
    const p = problems[i];
    const f = p.fields[k];
    if (!f) return null;
    const done = results !== null;
    const right = results?.[i][k];
    const label = `(${i + 1}) の答え${p.fields.length > 1 ? `（${f.label ?? f.suffix ?? `${k + 1} つめ`}）` : ''}`;
    return (
      <span class={`in-wrap${done ? (right ? ' ok' : ' ng') : ''}`}>
        <input
          class="ans-in"
          type="text"
          inputMode={inputMode(f)}
          autoComplete="off"
          spellcheck={false}
          aria-label={label}
          placeholder={placeholder(f)}
          value={inputs[i][k]}
          readOnly={done}
          size={Math.max(2, f.answer.length + 1)}
          onInput={(e) => setVal(i, k, (e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => onKey(e as KeyboardEvent)}
          data-q={i + 1}
        />
        {f.kind === 'cmp' && !done ? (
          <span class="cmp-btns">
            {['>', '<', '='].map((c) => (
              <button key={c} type="button" class="btn-mini" aria-label={`(${i + 1}) に ${c === '>' ? '大なり' : c === '<' ? '小なり' : 'イコール'}`} onClick={() => setVal(i, k, c)}>
                {c === '>' ? '＞' : c === '<' ? '＜' : '＝'}
              </button>
            ))}
          </span>
        ) : null}
      </span>
    );
  };

  return (
    <div class="solve" ref={root} data-testid="solve">
      <div class="solve-bar" role="region" aria-label="採点モードの操作">
        <p class="solve-title">{title}</p>
        <p class="timer" aria-live="off">
          <span class="vh">かかった時間</span>⏱ {fmtMs(finalMs ?? elapsed)}
        </p>
        {!results ? (
          <p class="progress">
            {filled}/{problems.length} 問 入力ずみ
          </p>
        ) : null}
        <div class="solve-actions">
          {!results ? (
            <button type="button" class="btn primary" onClick={grade}>
              答え合わせ
            </button>
          ) : null}
          <button type="button" class="btn" onClick={onExit}>
            プリントにもどる
          </button>
        </div>
      </div>

      {results && ok ? (
        <section class="result" id="solve-result" tabIndex={-1} aria-labelledby="res-h" data-testid="solve-result">
          <h2 id="res-h" class="res-score">
            {correct === problems.length ? '🎉 ぜんぶ正解！' : `${correct} / ${problems.length} 問 正解`}
          </h2>
          <p class="res-line">
            タイム {fmtMs(finalMs ?? 0)}
            {info && correct === problems.length && info.prevBest !== null && (finalMs ?? 0) < info.prevBest ? <strong class="best"> ベスト更新！</strong> : null}
            {info?.best !== null && info?.best !== undefined ? <span class="muted">（このプリントのベスト {fmtMs(info.best)}）</span> : null}
          </p>
          {info ? <p class="res-line streak-line">📅 {info.streak} 日連続で取り組んでいます</p> : null}
          <div class="res-actions">
            {missed.length ? (
              <button type="button" class="btn primary" onClick={() => onRetry(missed)}>
                まちがえた {missed.length} 問をもう一度
              </button>
            ) : null}
            <button type="button" class="btn" onClick={() => onRetry(problems)}>
              同じ問題をもう一度
            </button>
            <button type="button" class="btn" onClick={onNew}>
              新しい問題で
            </button>
          </div>
        </section>
      ) : null}

      <ol class="solve-list">
        {problems.map((p, i) => {
          const boxes = new Set((p.expr ?? []).flatMap((t) => (t.t === 'box' ? [t.field ?? 0] : [])));
          const inline = p.view === 'expr' && p.fields.every((_, k) => boxes.has(k));
          const mark = ok ? (ok[i] ? 'ok' : 'ng') : '';
          return (
            <li key={i} class={`s-q view-${p.view} ${mark}`} data-q={i + 1}>
              <span class="q-no">
                ({i + 1}){mark ? <span class={`mark ${mark}`} aria-label={mark === 'ok' ? '正解' : '不正解'}>{mark === 'ok' ? '○' : '×'}</span> : null}
              </span>
              <div class="s-body">
                {inline ? (
                  <div class="expr-q">
                    {p.text ? <span class="q-note">{p.text}</span> : null}
                    <ExprView toks={p.expr!} p={p} renderBox={(k) => field(i, k)} />
                  </div>
                ) : (
                  <>
                    <ProblemBody p={{ ...p, view: p.view, fields: [] }} />
                    <div class="s-fields">
                      {p.fields.map((f, k) => (
                        <span key={k} class="s-field">
                          {f.label ? <span class="lbl">{f.label}</span> : null}
                          {field(i, k)}
                          {f.suffix ? <span class="sfx">{f.suffix}</span> : null}
                        </span>
                      ))}
                    </div>
                  </>
                )}
                {ok && !ok[i] ? (
                  <p class="correct">
                    正しい答え:{' '}
                    {p.fields.map((f, k) => (
                      <span key={k} class="c-val">
                        {f.label ?? ''}
                        <AnswerValue f={f} />
                        {f.suffix ?? ''}
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {!results ? (
        <div class="solve-foot">
          <button type="button" class="btn primary big" onClick={grade}>
            答え合わせ
          </button>
          <p class="muted small">Enter で次の答えへ。最後の答えで Enter を押すと答え合わせします。分数は「3/4」、帯分数は「1と2/3」と入力します。</p>
        </div>
      ) : null}
    </div>
  );
}
