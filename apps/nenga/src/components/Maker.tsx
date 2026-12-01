import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { DATE_STYLES, GASHI, NEWS, RECIPIENTS, RELATIONS, TONES, type DateStyle, type News, type Recipient, type Relation, type Tone } from '../data/phrases.ts';
import { effectiveTone, makeProposals, makerNotes, proposalText, type Proposal } from '../lib/bunrei.ts';
import { targetYear } from '../lib/dates.ts';
import { etoOf } from '../lib/eto.ts';
import { KEYS, read, write } from '../lib/storage.ts';
import { Editor } from './Editor.tsx';
import { Lines, PhraseActions } from './Phrase.tsx';
import { SelectField, Seg, Warn } from './ui.tsx';

type Sel = { recipient: Recipient; relation: Relation; news: News; tone: Tone; dateStyle: DateStyle };

function initial(preset?: string): Sel {
  const r = RECIPIENTS.find((x) => x.id === preset);
  const saved = read<Partial<Sel>>(KEYS.maker, {});
  const base: Sel = { recipient: 'joushi', relation: 'ue', news: 'none', tone: 'polite', dateStyle: 'reiwa-gantan' };
  if (r) return { ...base, recipient: r.id, relation: r.relation, tone: r.id === 'yuujin' ? 'casual' : 'polite', dateStyle: saved.dateStyle ?? base.dateStyle };
  const ok = <T extends string>(v: unknown, list: { id: T }[]) => (list.some((x) => x.id === v) ? (v as T) : undefined);
  return {
    recipient: ok(saved.recipient, RECIPIENTS) ?? base.recipient,
    relation: ok(saved.relation, RELATIONS) ?? base.relation,
    news: ok(saved.news, NEWS) ?? base.news,
    tone: ok(saved.tone, TONES) ?? base.tone,
    dateStyle: ok(saved.dateStyle, DATE_STYLES as unknown as { id: DateStyle }[]) ?? base.dateStyle,
  };
}

export function Maker({ preset }: { preset?: string }) {
  const app = useApp();
  const year = targetYear(app.now);
  const [s, setS] = useState<Sel>(() => initial(preset));
  const [seed, setSeed] = useState(0);
  const [edit, setEdit] = useState<{ p: Proposal; n: number } | null>(null);
  const editRef = useRef<HTMLDivElement>(null);
  useEffect(() => void write(KEYS.maker, s), [s]);
  const input = { ...s, year };
  const props = makeProposals(input, 4, seed);
  const notes = makerNotes(input);
  const r = RECIPIENTS.find((x) => x.id === s.recipient)!;
  const ue = s.relation === 'ue' || !!r.formalOnly;
  const set = (p: Partial<Sel>) => {
    setS({ ...s, ...p });
    setSeed(0);
  };
  const eto = etoOf(year);
  // スマホでは注意を最初は閉じて、提案を先に見せる
  const [compact] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 720px)').matches);

  return (
    <div class="maker">
      <p class="year-note">
        {year} 年（{eto.kanshi}・{eto.shi}年）の年賀状の文例を作ります。
      </p>
      <div class="card form-card">
        <Seg
          label="相手"
          name="recipient"
          value={s.recipient}
          options={RECIPIENTS.map((x) => ({ v: x.id, label: x.label }))}
          onChange={(v) => {
            const rr = RECIPIENTS.find((x) => x.id === v)!;
            set({ recipient: v, relation: rr.relation });
          }}
        />
        <Seg label="関係" name="relation" value={s.relation} options={RELATIONS.map((x) => ({ v: x.id, label: x.label }))} onChange={(v) => set({ relation: v })} />
        <Seg label="近況" name="news" value={s.news} options={NEWS.map((x) => ({ v: x.id, label: x.label }))} onChange={(v) => set({ news: v })} />
        <Seg label="トーン" name="tone" value={s.tone} options={TONES.map((x) => ({ v: x.id, label: x.label }))} onChange={(v) => set({ tone: v })} />
        <SelectField label="日付の書き方" value={s.dateStyle} options={DATE_STYLES.map((x) => ({ v: x.id, label: x.id === 'seireki-gantan' ? `${year}年を漢数字で　元旦` : x.label }))} onChange={(v) => set({ dateStyle: v })} />
      </div>

      <div class="notes" data-testid="notes">
        {notes
          .filter((n) => n.level === 'warn')
          .map((n) => (
            <Warn key={n.text} level={n.level}>
              {n.text}
            </Warn>
          ))}
        <details class="notes-more" open={!compact}>
          <summary>この相手への書き方の注意（{notes.filter((n) => n.level === 'info').length}）</summary>
          <ul>
            {notes
              .filter((n) => n.level === 'info')
              .map((n) => (
                <li key={n.text}>{n.text}</li>
              ))}
          </ul>
        </details>
      </div>

      <h3 class="h-sub">
        提案（{r.label}・{effectiveTone(s) === 'polite' ? '丁寧' : 'カジュアル'}）
      </h3>
      <ol class="proposals" aria-live="polite" data-testid="proposals">
        {props.map((p, i) => {
          const n = seed * 4 + i + 1;
          const text = proposalText(p);
          return (
            <li class="proposal card" key={p.id}>
              <p class="proposal-no">案 {n}</p>
              <p class="gashi">{p.gashi}</p>
              <Lines text={p.body.join('\n')} />
              {p.date && <p class="date-line">{p.date}</p>}
              <p class="soegaki">
                <span class="tag">添え書き</span>
                {p.soegaki}
              </p>
              <PhraseActions
                text={text}
                from={`文例メーカー（${r.label}）`}
                label={`案 ${n}`}
                onEdit={() => {
                  setEdit({ p, n });
                  requestAnimationFrame(() => editRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
                }}
              />
            </li>
          );
        })}
      </ol>
      <div class="actions center">
        <button type="button" class="btn" onClick={() => setSeed(seed + 1)} data-testid="more">
          <span aria-hidden="true">↻</span> ほかの案を出す
        </button>
        {seed > 0 && (
          <button type="button" class="btn ghost" onClick={() => setSeed(0)}>
            最初の案に戻る
          </button>
        )}
      </div>

      <div ref={editRef}>
        {edit ? (
          <Editor key={`${edit.p.id}-${s.recipient}`} initial={proposalText(edit.p)} title={`${r.label}あて（案 ${edit.n}）`} ue={ue} focus />
        ) : (
          <Editor key="blank" initial="" title={`${r.label}あて`} ue={ue} />
        )}
      </div>

      <details class="card guide">
        <summary>賀詞（新年のあいさつの言葉）の使い分け</summary>
        <table class="table">
          <caption class="sr-only">賀詞と使える相手</caption>
          <thead>
            <tr>
              <th scope="col">賀詞</th>
              <th scope="col">目上</th>
              <th scope="col">説明</th>
            </tr>
          </thead>
          <tbody>
            {GASHI.map((g) => (
              <tr key={g.text}>
                <th scope="row">{g.text}</th>
                <td>{g.kind === 'formal' || g.kind === 'sentence' ? '○' : '×'}</td>
                <td>{g.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
