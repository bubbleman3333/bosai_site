import { useState } from 'preact/hooks';
import { CLOSINGS, CUSHION, JIKOU, OPENINGS, jikouCasualLine, jikouFormalLine, scenes, type Phrase } from '../data/kotoba.ts';
import { CopyBtn, FavBtn, Seg, SelectField } from './ui.tsx';

export type KotobaMode = 'cushion' | 'opening' | 'closing' | 'jikou';
const MODES: { v: KotobaMode; label: string }[] = [
  { v: 'cushion', label: 'クッション言葉' },
  { v: 'opening', label: '書き出し' },
  { v: 'closing', label: '結び（締め）' },
  { v: 'jikou', label: '時候の挨拶' },
];
const LISTS: Record<Exclude<KotobaMode, 'jikou'>, Phrase[]> = { cushion: CUSHION, opening: OPENINGS, closing: CLOSINGS };
const isMode = (x?: string): x is KotobaMode => MODES.some((m) => m.v === x);

function PhraseList({ list, from }: { list: Phrase[]; from: string }) {
  const [scene, setScene] = useState('all');
  const sc = scenes(list);
  const shown = scene === 'all' ? list : list.filter((p) => p.scene === scene);
  return (
    <>
      <Seg label="場面" name="scene" value={scene} options={[{ v: 'all', label: 'すべて' }, ...sc.map((s) => ({ v: s, label: s }))]} onChange={setScene} />
      <ul class="phrase-list" data-testid="phrase-list">
        {shown.map((p, i) => (
          <li class="card phrase" key={p.text}>
            <p class="entry-tag">{p.scene}</p>
            <p class="phrase-text">{p.text}</p>
            {p.ex && (
              <p class="entry-ex">
                <span class="ex-label">例</span>
                {p.ex}
              </p>
            )}
            {p.note && <p class="entry-note">{p.note}</p>}
            <div class="entry-actions">
              <CopyBtn text={p.text} aria={`${from} ${i + 1}「${p.text}」をコピー`} />
              {p.ex && <CopyBtn text={p.ex} label="例文をコピー" aria={`${from} ${i + 1}の例文をコピー`} />}
              <FavBtn text={p.ex ?? p.text} from={from} name={`${from} ${i + 1}`} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function JikouView({ month0 }: { month0: number }) {
  const [month, setMonth] = useState(String(month0));
  const j = JIKOU.find((x) => x.month === Number(month)) ?? JIKOU[0];
  const groups: { h: string; lines: string[]; note: string }[] = [
    { h: '改まった書き出し（〇〇の候）', lines: j.formal.map(jikouFormalLine), note: '案内状・お礼状など改まった文書に。' },
    { h: 'やわらかい書き出し', lines: j.casual.map(jikouCasualLine), note: '親しい取引先へのメールや手紙に。' },
    { h: '結びの挨拶', lines: j.closing.map((c) => `${c}。`), note: '本文の最後、「敬具」などの前に。' },
  ];
  return (
    <div class="jikou" data-testid="jikou">
      <SelectField label="月" value={month} options={JIKOU.map((x) => ({ v: String(x.month), label: `${x.month} 月` }))} onChange={setMonth} testId="jikou-month" />
      {groups.map((g) => (
        <section class="card" key={g.h} aria-label={`${j.month} 月の${g.h}`}>
          <h3>
            {j.month} 月の{g.h}
          </h3>
          <p class="small muted">{g.note}</p>
          <ul class="jikou-list">
            {g.lines.map((l, i) => (
              <li key={l}>
                <p class="phrase-text">{l}</p>
                <div class="entry-actions">
                  <CopyBtn text={l} aria={`${g.h} ${i + 1}をコピー`} />
                  <FavBtn text={l} from={`時候の挨拶（${j.month}月）`} name={`${g.h} ${i + 1}`} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function Kotoba({ mode, month }: { mode?: string; month: number }) {
  const [m, setM] = useState<KotobaMode>(isMode(mode) ? mode : 'cushion');
  return (
    <div class="kotoba">
      <Seg<KotobaMode> label="種類" name="kotoba-mode" value={m} options={MODES} onChange={setM} />
      {m === 'jikou' ? <JikouView month0={month} /> : <PhraseList key={m} list={LISTS[m]} from={MODES.find((x) => x.v === m)!.label} />}
    </div>
  );
}
