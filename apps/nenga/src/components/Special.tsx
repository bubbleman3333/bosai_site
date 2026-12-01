import { useRef, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { JIMAI, KANCHU, MOCHU_REPLY, RELATIVES, SPECIAL_GUIDE, SPECIAL_KINDS, mochuSamples, type MochuInput, type Sample, type SpecialKind } from '../data/special.ts';
import { targetYear } from '../lib/dates.ts';
import { Editor } from './Editor.tsx';
import { Lines, PhraseActions } from './Phrase.tsx';
import { Card, SelectField, Seg, TextField } from './ui.tsx';

export function Special({ mode }: { mode?: string }) {
  const app = useApp();
  const [kind, setKind] = useState<SpecialKind>(() => (SPECIAL_KINDS.find((k) => k.id === mode)?.id ?? 'jimai') as SpecialKind);
  const [edit, setEdit] = useState<Sample | null>(null);
  const editRef = useRef<HTMLDivElement>(null);
  const sendYear = targetYear(app.now) - 1;
  const [m, setM] = useState<MochuInput>({ relative: '父', name: '', month: null, age: null, ageStyle: 'man', sendYear, sendMonth: 12 });
  const k = SPECIAL_KINDS.find((x) => x.id === kind)!;
  const guide = SPECIAL_GUIDE[kind];
  const samples = kind === 'jimai' ? JIMAI : kind === 'mochu' ? mochuSamples(m) : kind === 'mochu-reply' ? MOCHU_REPLY : KANCHU;
  const ageNum = (v: string) => {
    const n = Number(v.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)));
    return v.trim() && Number.isInteger(n) && n > 0 && n < 130 ? n : null;
  };
  return (
    <div>
      <Seg
        label="種類"
        name="special-kind"
        value={kind}
        options={SPECIAL_KINDS.map((x) => ({ v: x.id, label: x.label }))}
        onChange={(v) => {
          setKind(v);
          setEdit(null);
        }}
      />
      <Card title={`${k.label}の時期とマナー`} class="guide-card">
        <ul class="bullets">
          {[...guide.timing, ...guide.manners].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Card>
      {kind === 'mochu' && (
        <Card title="亡くなった方の情報" class="form-card">
          <div class="grid2">
            <SelectField label="続柄" value={m.relative} options={RELATIVES.map((r) => ({ v: r, label: r }))} onChange={(v) => setM({ ...m, relative: v })} testId="mochu-relative" />
            <TextField label="名前（省略可）" value={m.name} onInput={(v) => setM({ ...m, name: v })} placeholder="例: 一郎" testId="mochu-name" />
            <SelectField
              label="亡くなった月（本年）"
              value={m.month ? String(m.month) : ''}
              options={[{ v: '', label: '書かない' }, ...Array.from({ length: 12 }, (_, i) => ({ v: String(i + 1), label: `${i + 1} 月` }))]}
              onChange={(v) => setM({ ...m, month: v ? Number(v) : null })}
              testId="mochu-month"
            />
            <TextField label="年齢（省略可）" value={m.age ? String(m.age) : ''} onInput={(v) => setM({ ...m, age: ageNum(v) })} inputMode="numeric" placeholder="例: 88" testId="mochu-age" />
          </div>
          <Seg label="年齢の書き方" name="age-style" value={m.ageStyle} options={[{ v: 'man', label: '満年齢（八十八歳で）' }, { v: 'kyonen', label: '享年（享年八十八にて）' }]} onChange={(v) => setM({ ...m, ageStyle: v })} />
          <Seg label="差し出す月" name="send-month" value={String(m.sendMonth) as '11' | '12'} options={[{ v: '11', label: '十一月' }, { v: '12', label: '十二月' }]} onChange={(v) => setM({ ...m, sendMonth: Number(v) as 11 | 12 })} />
          <p class="small muted">数字は漢数字に変換して文例に入れます。</p>
        </Card>
      )}
      <ol class="proposals" data-testid="special-list" aria-live="polite">
        {samples.map((s, i) => (
          <li class={`proposal card${k.check === 'mochu' ? ' is-mochu' : ''}`} key={s.id}>
            <p class="proposal-no">
              {s.title}
              <span class="when">{s.when}</span>
            </p>
            <Lines text={s.lines.join('\n')} />
            <PhraseActions
              text={s.lines.join('\n')}
              from={k.label}
              label={`${k.label}の文例 ${i + 1}`}
              onEdit={() => {
                setEdit(s);
                requestAnimationFrame(() => editRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
              }}
            />
          </li>
        ))}
      </ol>
      <div ref={editRef}>{edit && <Editor key={edit.id + kind} initial={edit.lines.join('\n')} title={`${k.label}（${edit.title}）`} mode={k.check} ue focus />}</div>
    </div>
  );
}
