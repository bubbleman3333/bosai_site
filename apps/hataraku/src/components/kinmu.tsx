import { useMemo, useState } from 'preact/hooks';
import { importTimecard, timecardToCsv, type DayEntry } from '../core/csv.ts';
import { fixEntry } from '../core/store.ts';
import { EMPTY_ENTRY, monthOfData, timecardRows } from '../core/summary.ts';
import { addDays, addMonths, fmtClock, fmtDateJa, fmtHM, fmtJa, WEEK_JA, type Rounding } from '../core/time.ts';
import { calcDay, LEGAL_DAY, minBreak, totalWork, type DayKind } from '../core/work.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Check, Disclaim, download, Lines, Note, Num, pickFile, Seg, Select, TimeIn } from './ui.tsx';

const KIND_OPTS: { value: DayKind; label: string }[] = [
  { value: 'auto', label: '曜日どおり' },
  { value: 'work', label: '出勤日' },
  { value: 'off', label: '所定休日' },
  { value: 'legal', label: '法定休日' },
];
const RES_LABEL = { work: '出勤日', off: '所定休日', legal: '法定休日' } as const;

export const ymLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return `${y}年${m}月`;
};

/** その日の入力を書きかえる（全部空なら消す） */
export function useDays() {
  const { update } = useApp();
  const setDay = (date: string, patch: Partial<DayEntry>) =>
    update((d) => {
      const next = fixEntry({ ...(d.days[date] ?? EMPTY_ENTRY), ...patch });
      const days = { ...d.days };
      if (next) days[date] = next;
      else delete days[date];
      return { ...d, days };
    });
  return setDay;
}

export function Kinmu() {
  const { preset } = useApp();
  return (
    <>
      <Punch />
      <DayCalc yakin={preset === 'yakin'} />
      <Timecard />
      <RulesCard />
      <Disclaim />
    </>
  );
}

/** 今日の打刻メモ（スマホで毎日） */
function Punch() {
  const { data, today, nowMin, toast } = useApp();
  const setDay = useDays();
  const [f, setF] = useForm('punch', { breakFrom: '', breakDate: '' });
  const yest = addDays(today, -1);
  const t = data.days[today];
  const y = data.days[yest];
  // 昨日に出勤だけあって退勤がない（夜勤）なら、退勤は昨日の記録に入れる
  const target = !t?.start && y?.start && !y.end ? yest : today;
  const e = data.days[target] ?? EMPTY_ENTRY;
  const now = () => fmtClock(nowMin());
  const calc = calcDay(e, data.rounding);
  const onBreak = !!f.breakFrom && f.breakDate === target;
  return (
    <Card title="今日の打刻メモ" id="punch" lead="ボタンを押すと、今の時刻をこの端末のタイムカードに書きます（あとで直せます）。会社の正式な打刻の代わりにはなりません。">
      <p class="punch-date">
        {fmtDateJa(target)}
        {target === yest && <span class="badge">夜勤の続き</span>}
      </p>
      <div class="punch-btns">
        <button
          type="button"
          class="btn punch in"
          data-testid="punch-in"
          disabled={!!e.start}
          onClick={() => {
            setDay(today, { start: now() });
            toast(`出勤 ${now()} を記録しました`);
          }}
        >
          出勤
          <span>{e.start || '—'}</span>
        </button>
        <button
          type="button"
          class="btn punch brk"
          data-testid="punch-break"
          disabled={!e.start || !!e.end}
          onClick={() => {
            if (!onBreak) {
              setF({ breakFrom: now(), breakDate: target });
              toast(`休憩を始めました（${now()}）`);
            } else {
              const range = `${f.breakFrom}-${now()}`;
              setDay(target, { brk: e.brk ? `${e.brk}, ${range}` : range });
              setF({ breakFrom: '', breakDate: '' });
              toast(`休憩 ${range} を記録しました`);
            }
          }}
        >
          {onBreak ? '休憩おわり' : '休憩'}
          <span>{onBreak ? `${f.breakFrom}〜` : e.brk || '—'}</span>
        </button>
        <button
          type="button"
          class="btn punch out"
          data-testid="punch-out"
          disabled={!e.start || !!e.end}
          onClick={() => {
            if (onBreak) setF({ breakFrom: '', breakDate: '' });
            setDay(target, { end: now() });
            toast(`退勤 ${now()} を記録しました`);
          }}
        >
          退勤
          <span>{e.end || '—'}</span>
        </button>
      </div>
      {calc.work > 0 && (
        <p class="punch-sum" data-testid="punch-sum">
          実働 <b>{fmtJa(calc.work)}</b>（休憩 {fmtJa(calc.brk)}）{calc.night > 0 && `・深夜 ${fmtJa(calc.night)}`}
        </p>
      )}
    </Card>
  );
}

/** 1 日の実働の計算 */
function DayCalc({ yakin }: { yakin: boolean }) {
  const { data, update, toast, go } = useApp();
  const setDay = useDays();
  const [f, setF] = useForm('day', yakin ? { start: '22:00', end: '7:00', brk: '2:00-3:00', date: '' } : { start: '9:00', end: '18:00', brk: '60', date: '' });
  const c = calcDay(f, data.rounding);
  const over = Math.max(0, c.work - LEGAL_DAY);
  const need = minBreak(c.work);
  return (
    <Card title="1 日の勤務時間（実働）" id="day-calc" lead="出勤・退勤・休憩から、実働と深夜（22〜5 時）の時間を出します。退勤が出勤より早いときは日をまたいだ夜勤として計算します。">
      <div class="grid3">
        <TimeIn label="出勤" value={f.start} onChange={(v) => setF({ start: v })} testid="d-start" placeholder="9:00" invalid={!!c.error && c.error.includes('出勤')} />
        <TimeIn label="退勤" value={f.end} onChange={(v) => setF({ end: v })} testid="d-end" placeholder="18:00" invalid={!!c.error && c.error.includes('退勤')} />
        <TimeIn label="休憩" value={f.brk} onChange={(v) => setF({ brk: v })} testid="d-brk" placeholder="60 / 12:00-13:00" invalid={!!c.error && c.error.includes('休憩')} />
      </div>
      <p class="hint">休憩は「60」「1:00」のように長さで、または「12:00-13:00」のように時刻で（夜勤で深夜に休んだときは時刻で入れると深夜の時間が正確になります）。</p>
      {c.error ? (
        <Note tone="warn">{c.error}</Note>
      ) : (
        !c.empty && (
          <div class="result" aria-live="polite">
            <div class="bigs">
              <Big label="実働" value={fmtHM(c.work)} sub={fmtJa(c.work)} testid="d-work" />
              <Big label="深夜（22〜5 時）" value={fmtHM(c.night)} tone={c.night ? 'accent' : 'plain'} testid="d-night" />
              <Big label="8 時間を超えた分" value={fmtHM(over)} tone={over ? 'warn' : 'plain'} sub="法定外残業の目安" testid="d-over" />
            </div>
            <Lines
              caption="1 日の内訳"
              rows={[
                { label: '出勤 → 退勤', value: `${fmtClock(c.start)} → ${c.overnight ? '翌 ' + fmtClock(c.end - 1440) : fmtClock(c.end)}` },
                { label: '拘束時間', value: fmtJa(c.span) },
                { label: '休憩', value: fmtJa(c.brk) },
                { label: '実働', value: fmtJa(c.work), strong: true },
              ]}
            />
            {c.breakShort > 0 && (
              <Note tone="warn">
                <span data-testid="break-warn">
                  実働が {c.work > LEGAL_DAY ? '8' : '6'} 時間を超えるときの休憩は、労働基準法で少なくとも {need} 分とされています（今は {c.brk} 分）。
                </span>
              </Note>
            )}
            {data.rounding.mode === 'daily' && <Note tone="warn">いまは {data.rounding.unit} 分単位の丸めで計算しています（下の「勤務のルール」で変えられます）。</Note>}
            <div class="row-actions">
              <label class="inline">
                <span>この日に入れる</span>
                <input type="date" value={f.date || data.month + '-01'} onInput={(e) => setF({ date: (e.currentTarget as HTMLInputElement).value })} data-testid="d-date" />
              </label>
              <button
                type="button"
                class="btn"
                data-testid="d-add"
                onClick={() => {
                  const date = f.date || data.month + '-01';
                  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
                  setDay(date, { start: f.start, end: f.end, brk: f.brk });
                  update((d) => ({ ...d, month: date.slice(0, 7) }));
                  toast(`${fmtDateJa(date)} のタイムカードに入れました`);
                  go('kinmu', 'timecard');
                }}
              >
                タイムカードに入れる
              </button>
            </div>
          </div>
        )
      )}
    </Card>
  );
}

/** 1 か月のタイムカード */
function Timecard() {
  const { data, update, toast, go, today } = useApp();
  const setDay = useDays();
  const [paste, setPaste] = useState('');
  const [errs, setErrs] = useState<string[]>([]);
  const m = useMemo(() => monthOfData(data), [data.days, data.month, data.rules, data.rounding]);
  const t = m.total;
  const ym = data.month;
  const setMonth = (n: number) => update((d) => ({ ...d, month: addMonths(`${d.month}-01`, n).slice(0, 7) }));
  const doImport = (text: string) => {
    const r = importTimecard(text, ym);
    setErrs(r.errors);
    if (!r.days.length) return;
    const before = data.days;
    update((d) => {
      const days = { ...d.days };
      for (const x of r.days) {
        const e = fixEntry(x.entry);
        if (e) days[x.date] = e;
      }
      const months = [...new Set(r.days.map((x) => x.date.slice(0, 7)))];
      return { ...d, days, month: months.length === 1 ? months[0] : d.month };
    });
    setPaste('');
    toast(`${r.days.length} 日分を取り込みました`, () => update((d) => ({ ...d, days: before })));
  };
  const monthHas = m.rows.some((r) => data.days[r.date]);
  return (
    <Card title="タイムカード（1 か月）" id="timecard" lead="1 か月の出勤・退勤・休憩を入れると、所定内・法定内残業・時間外（1 日 8 時間・週 40 時間を超えた分）・月 60 時間超・法定休日・深夜に自動で分けます。">
      <div class="month-nav">
        <button type="button" class="btn small ghost" onClick={() => setMonth(-1)} aria-label="前の月" data-testid="m-prev">
          ← 前の月
        </button>
        <p class="month-label" data-testid="m-label" aria-live="polite">
          {ymLabel(ym)}
        </p>
        <button type="button" class="btn small ghost" onClick={() => setMonth(1)} aria-label="次の月" data-testid="m-next">
          次の月 →
        </button>
      </div>
      {ym !== today.slice(0, 7) && (
        <p class="center">
          <button type="button" class="btn small ghost" onClick={() => update((d) => ({ ...d, month: today.slice(0, 7) }))}>
            今月に戻る
          </button>
        </p>
      )}
      <div class="table-wrap tc-wrap" tabIndex={0} role="region" aria-label={`${ymLabel(ym)}のタイムカード`}>
        <table class="tc" data-testid="timecard">
          <thead>
            <tr>
              <th scope="col">日</th>
              <th scope="col">区分</th>
              <th scope="col">出勤</th>
              <th scope="col">退勤</th>
              <th scope="col">休憩</th>
              <th scope="col">実働</th>
              <th scope="col">時間外</th>
              <th scope="col">深夜</th>
            </tr>
          </thead>
          <tbody>
            {m.rows.map((r) => {
              const e = data.days[r.date] ?? EMPTY_ENTRY;
              const d = Number(r.date.slice(8));
              const w = WEEK_JA[new Date(r.date + 'T00:00:00Z').getUTCDay()];
              const otAll = r.b.ot + r.b.ot60;
              const lbl = `${d}日`;
              return (
                <tr key={r.date} class={`k-${r.resolved} ${r.date === today ? 'today' : ''} ${r.calc.error ? 'err' : ''}`} data-date={r.date}>
                  <th scope="row">
                    {d}
                    <span class="wd">{w}</span>
                  </th>
                  <td>
                    <select aria-label={`${lbl}の区分`} value={e.kind} onChange={(ev) => setDay(r.date, { kind: (ev.currentTarget as HTMLSelectElement).value as DayKind })} title={RES_LABEL[r.resolved]}>
                      {KIND_OPTS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.value === 'auto' ? `${RES_LABEL[r.resolved]}` : o.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input class="tc-in" aria-label={`${lbl}の出勤`} value={e.start} placeholder="—" onChange={(ev) => setDay(r.date, { start: (ev.currentTarget as HTMLInputElement).value })} data-testid={`tc-start-${d}`} />
                  </td>
                  <td>
                    <input class="tc-in" aria-label={`${lbl}の退勤`} value={e.end} placeholder="—" onChange={(ev) => setDay(r.date, { end: (ev.currentTarget as HTMLInputElement).value })} data-testid={`tc-end-${d}`} />
                  </td>
                  <td>
                    <input class="tc-in brk" aria-label={`${lbl}の休憩`} value={e.brk} placeholder="—" onChange={(ev) => setDay(r.date, { brk: (ev.currentTarget as HTMLInputElement).value })} data-testid={`tc-brk-${d}`} />
                  </td>
                  <td class="num" data-testid={`tc-work-${d}`}>
                    {r.calc.error ? <span class="bad" title={r.calc.error}>要確認</span> : r.calc.work ? fmtHM(r.calc.work) : ''}
                  </td>
                  <td class="num">{r.resolved === 'legal' ? (r.b.hol ? <span class="tag-hol">休 {fmtHM(r.b.hol)}</span> : '') : otAll ? fmtHM(otAll) : ''}</td>
                  <td class="num">{r.b.night ? fmtHM(r.b.night) : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p class="hint">時刻は「9:00」「900」でも入ります。休憩は「60」または「12:00-13:00」。区分の「曜日どおり」は下の「勤務のルール」の曜日で決まります。</p>
      <div class="sum" id="month-summary" data-testid="month-summary">
        <h3 class="sub-h">{ymLabel(ym)}の集計</h3>
        <div class="bigs">
          <Big label="実働の合計" value={fmtHM(totalWork(t))} sub={`出勤 ${m.days} 日（うち法定休日 ${m.holDays} 日）`} testid="sum-work" />
          <Big label="時間外（法定外残業）" value={fmtHM(t.ot + t.ot60)} sub={t.ot60 ? `うち 60 時間超 ${fmtHM(t.ot60)}` : '1 日 8 時間・週 40 時間を超えた分'} tone={t.ot + t.ot60 ? 'warn' : 'plain'} testid="sum-ot" />
          <Big label="深夜（22〜5 時）" value={fmtHM(t.night)} tone={t.night ? 'accent' : 'plain'} testid="sum-night" />
        </div>
        <Lines
          caption="時間の内訳"
          testid="sum-lines"
          rows={[
            { label: '所定内', value: fmtHM(t.reg), id: 'reg' },
            { label: '法定内残業', sub: '所定を超え、1 日 8 時間・週 40 時間以内', value: fmtHM(t.inOT), id: 'inOT' },
            { label: '時間外（月 60 時間まで）', value: fmtHM(t.ot), id: 'ot', sub: t.weekOT ? `うち週 40 時間を超えた分 ${fmtHM(t.weekOT)}` : undefined },
            { label: '時間外（月 60 時間を超えた分）', value: fmtHM(t.ot60), id: 'ot60' },
            { label: '法定休日の労働', value: fmtHM(t.hol), id: 'hol' },
            { label: '深夜（上と重なる）', value: fmtHM(t.night), id: 'night', sub: `時間外と重なる分 ${fmtHM(t.nightOT + t.nightOT60)}・休日と重なる分 ${fmtHM(t.nightHol)}` },
            { label: '実働の合計', value: fmtHM(totalWork(t)), strong: true },
          ]}
        />
        {m.rows.some((r) => r.calc.error) && <Note tone="warn">読めない入力の日があります（「要確認」の行）。その日は集計に入っていません。</Note>}
        {m.rows.some((r) => r.calc.breakShort) && <Note tone="info">休憩が法律の最低（6 時間超 45 分・8 時間超 60 分）に足りない日があります: {m.rows.filter((r) => r.calc.breakShort).map((r) => Number(r.date.slice(8)) + '日').join('・')}</Note>}
        <p class="hint">月の初めと終わりの週は、この月の日だけで週 40 時間を数えます（前の月の分は入りません）。変形労働時間制・フレックスタイム制は扱いません。</p>
        <div class="actions">
          <button type="button" class="btn primary" data-testid="to-zangyou" onClick={() => go('zangyou', 'zangyou-calc')}>
            この時間で残業代を計算する →
          </button>
        </div>
      </div>
      <details class="import" id="tc-import">
        <summary>貼り付け・CSV で取り込む</summary>
        <p class="hint">Excel やスプレッドシートから「日付・出勤・退勤・休憩」の列をコピーして貼り付けます。日付は「12/1」や「1」（日だけ・{ymLabel(ym)}として読む）でも大丈夫です。見出しの行があれば列の並びが違っても読みます。</p>
        <label class="sr-only" for="tc-paste">貼り付ける内容</label>
        <textarea id="tc-paste" rows={5} value={paste} placeholder={'1\t9:00\t18:00\t60\n2\t9:00\t19:30\t1:00'} onInput={(e) => setPaste((e.currentTarget as HTMLTextAreaElement).value)} data-testid="tc-paste" />
        <div class="actions">
          <button type="button" class="btn primary" disabled={!paste.trim()} onClick={() => doImport(paste)} data-testid="tc-import">
            取り込む
          </button>
          <button
            type="button"
            class="btn"
            onClick={async () => {
              const text = await pickFile('.csv,.tsv,.txt,text/csv');
              if (text) doImport(text);
            }}
          >
            CSV ファイルを選ぶ
          </button>
        </div>
        {errs.length > 0 && (
          <ul class="errs" data-testid="tc-errors">
            {errs.slice(0, 8).map((x) => (
              <li key={x}>{x}</li>
            ))}
            {errs.length > 8 && <li>ほか {errs.length - 8} 件</li>}
          </ul>
        )}
      </details>
      <div class="actions">
        <button type="button" class="btn" data-testid="tc-csv" disabled={!monthHas} onClick={() => download(`hataraku-timecard-${ym}.csv`, timecardToCsv(timecardRows(m, data.days)), 'text/csv')}>
          CSV で保存
        </button>
        <button type="button" class="btn" data-testid="tc-print" onClick={() => go('meisai', 'print-opts')}>
          印刷（A4）
        </button>
        <button
          type="button"
          class="btn danger ghost"
          disabled={!monthHas}
          onClick={() => {
            const before = data.days;
            update((d) => ({ ...d, days: Object.fromEntries(Object.entries(d.days).filter(([k]) => !k.startsWith(ym))) }));
            toast(`${ymLabel(ym)}の記録を消しました`, () => update((d) => ({ ...d, days: before })));
          }}
        >
          この月を消す
        </button>
      </div>
    </Card>
  );
}

/** 勤務のルール（所定労働時間・週の起算日・休日の曜日・丸め） */
function RulesCard() {
  const { data, update } = useApp();
  const r = data.rules;
  const setR = (p: Partial<typeof r>) => update((d) => ({ ...d, rules: { ...d.rules, ...p } }));
  const setRound = (p: Partial<Rounding>) => update((d) => ({ ...d, rounding: { ...d.rounding, ...p } }));
  const dows = WEEK_JA.map((w, i) => ({ value: String(i), label: `${w}曜` }));
  return (
    <Card title="勤務のルール" id="rules" lead="会社の就業規則や雇用契約書に合わせると、法定内・法定外の分け方が正確になります。">
      <div class="grid3">
        <Num label="1 日の所定労働時間" value={r.shotei / 60} digits={2} unit="時間" max={24} onChange={(v) => setR({ shotei: Math.round(v * 60) })} testid="r-shotei" hint="例: 9〜18 時・休憩 1 時間なら 8" />
        <Select label="週の起算日" value={String(r.weekStart)} options={dows} onChange={(v) => setR({ weekStart: Number(v) })} hint="決まりがなければ日曜" />
        <Select label="法定休日の曜日" value={String(r.legalDow)} options={[...dows, { value: '-1', label: '決めない' }]} onChange={(v) => setR({ legalDow: Number(v) })} testid="r-legal" hint="週 1 日の休み。休日労働（35%）になる日" />
      </div>
      <fieldset class="dows">
        <legend>所定休日の曜日（会社の休み。法定休日以外）</legend>
        {WEEK_JA.map((w, i) => (
          <Check key={w} label={`${w}`} checked={r.offDows.includes(i)} onChange={(c) => setR({ offDows: c ? [...r.offDows, i].sort() : r.offDows.filter((x) => x !== i) })} />
        ))}
      </fieldset>
      <Seg
        label="時間の丸め（端数の処理）"
        value={data.rounding.mode}
        testid="r-round"
        options={[
          { value: 'none', label: '1 分単位（丸めない）' },
          { value: 'daily', label: '毎日の出退勤を丸める' },
          { value: 'month30', label: '月の合計を 30 分単位' },
        ]}
        onChange={(v) => setRound({ mode: v })}
      />
      {data.rounding.mode === 'daily' && (
        <>
          <Seg label="丸めの単位" value={String(data.rounding.unit) as '15'} options={(['5', '10', '15', '30'] as const).map((u) => ({ value: u, label: `${u} 分` }))} onChange={(v) => setRound({ unit: Number(v) as Rounding['unit'] })} testid="r-unit" />
          <Note tone="warn">出勤を切り上げ・退勤を切り捨てると、働いた時間が短く数えられます。労働時間は 1 分単位で数えるのが原則とされ、毎日の切り捨ては賃金の未払いになるおそれがあります。会社の計算を確かめるための目安として使ってください。</Note>
        </>
      )}
      {data.rounding.mode === 'month30' && <Note tone="info">1 か月の時間外・休日・深夜の合計で 30 分未満を切り捨て、30 分以上を 1 時間に切り上げます（一般に認められているとされる方法です）。残業代の計算にだけ使い、表の時間はそのままです。</Note>}
    </Card>
  );
}
