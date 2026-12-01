import { useEffect, useMemo } from 'preact/hooks';
import { HIREI_ROWS, SOURCES, YUUKYUU_TABLE, YUUKYUU_YEARS } from '../core/config.ts';
import { leaveToCsv } from '../core/csv.ts';
import { balance, fiveDay, grantsUntil, kubunLabel, kubunOf, recordDays, type LeaveRecord, type LeaveUnit } from '../core/leave.ts';
import { newId, type LeaveSettings } from '../core/store.ts';
import { daysBetween, fmtDateJa, isDate } from '../core/time.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Disclaim, download, fmt, Note, Num, Seg, Select, Src, TextIn } from './ui.tsx';

const dayStr = (v: number) => `${fmt(v, 2)} 日`;
const slash = (d: string) => d.replace(/-0?/g, '/');
const UNIT_LABEL: Record<LeaveUnit, string> = { day: '1 日', half: '半日', hour: '時間単位' };

export function Yuukyuu() {
  const { data, update, preset } = useApp();
  const lv = data.leave;
  // パートのランディングから来て、まだ何も入れていなければ週 3 日の例にする
  useEffect(() => {
    if (preset === 'part' && !lv.hire && lv.weekDays === 5 && lv.weekHours === 40) update((d) => ({ ...d, leave: { ...d.leave, weekDays: 3, weekHours: 18, dailyHours: 6 } }));
  }, []);
  return (
    <>
      <Fuyo />
      {isDate(lv.hire) ? (
        <Zan />
      ) : (
        <>
          <Card title="有給の残り日数（時効 2 年）" id="zan">
            <Note tone="info">上で入社日を入れると、時効を考えた残り日数を計算します。</Note>
          </Card>
          <Card title="年 5 日の取得義務" id="gonichi">
            <Note tone="info">上で入社日を入れると、年 5 日の期限と進み具合を表示します。</Note>
          </Card>
        </>
      )}
      <Kiroku />
      <FuyoTable />
      <Disclaim />
    </>
  );
}

const useLeave = () => {
  const { update } = useApp();
  return (p: Partial<LeaveSettings>) => update((d) => ({ ...d, leave: { ...d.leave, ...p } }));
};

function Fuyo() {
  const { data, today } = useApp();
  const lv = data.leave;
  const setL = useLeave();
  const k = kubunOf(lv);
  const g = grantsUntil(lv.hire, k, today);
  const last = g.grants.at(-1);
  return (
    <Card title="有給休暇の付与日数" id="fuyo" lead="入社日と、週に何日・何時間働く契約かを入れると、付与される日数と次の付与日がわかります。パート・アルバイトにも付与されます（比例付与）。">
      <div class="grid2">
        <TextIn label="入社日（雇い入れの日）" type="date" value={lv.hire} onChange={(v) => setL({ hire: v })} testid="l-hire" />
        <Select
          label="週の所定労働日数"
          value={String(lv.weekDays)}
          testid="l-weekdays"
          options={[
            { value: '5', label: '週 5 日以上' },
            { value: '4', label: '週 4 日' },
            { value: '3', label: '週 3 日' },
            { value: '2', label: '週 2 日' },
            { value: '1', label: '週 1 日' },
            { value: '0', label: '決まっていない（年の日数で）' },
          ]}
          onChange={(v) => setL({ weekDays: Number(v) })}
        />
        <Num label="週の所定労働時間" value={lv.weekHours} digits={1} unit="時間" max={168} onChange={(v) => setL({ weekHours: v })} testid="l-weekhours" hint="30 時間以上なら週 4 日以下でも通常の付与" />
        {lv.weekDays === 0 && <Num label="1 年間の所定労働日数" value={lv.yearDays} unit="日" max={366} onChange={(v) => setL({ yearDays: v })} testid="l-yeardays" />}
        <Num label="1 日の所定労働時間" value={lv.dailyHours} digits={2} unit="時間" max={24} onChange={(v) => setL({ dailyHours: v })} testid="l-dailyhours" hint="時間単位で取った分を日数に直すのに使う" />
      </div>
      <div class="result" aria-live="polite">
        <p class="kubun" data-testid="l-kubun">
          区分: <b>{kubunLabel(k)}</b>
        </p>
        {!isDate(lv.hire) ? (
          <Note tone="info">入社日を入れると、付与日と残り日数を計算します。</Note>
        ) : k === 'none' ? (
          <Note tone="warn">1 年間の所定労働日数が 48 日未満のときは、法律上の付与の対象になりません。</Note>
        ) : (
          <div class="bigs">
            <Big label={last ? `直近の付与（${fmtDateJa(last.date)}）` : 'まだ付与されていません'} value={last ? dayStr(last.days) : '0 日'} testid="l-last" tone={last ? 'main' : 'plain'} sub={last ? `時効 ${fmtDateJa(last.expires)} から使えない` : '入社から 6 か月で最初の付与'} />
            {g.next && <Big label="次の付与" value={dayStr(g.next.days)} sub={`${fmtDateJa(g.next.date)}（あと ${daysBetween(today, g.next.date)} 日）`} tone="plain" testid="l-next" />}
          </div>
        )}
        <p class="hint">入社日から 6 か月続けて勤め、全労働日の 8 割以上出勤した前提です。会社がそろえて付与する日（基準日）を決めていると、日付や日数が前倒しになることがあります。</p>
      </div>
    </Card>
  );
}

function Zan() {
  const { data, today, go } = useApp();
  const lv = data.leave;
  const setL = useLeave();
  const k = kubunOf(lv);
  const b = useMemo(() => balance(lv.hire, k, lv.records, lv.dailyHours, today, lv.priorUsed), [lv, today]);
  const five = useMemo(() => fiveDay(lv.hire, k, lv.records, today), [lv, today]);
  const pct = five ? Math.min(100, (five.taken / 5) * 100) : 0;
  return (
    <>
      <Card title="有給の残り日数（時効 2 年）" id="zan" lead="付与から 2 年で使えなくなる（時効）ことを考えて、今使える日数を出します。使った日は古い付与分から引きます。">
        <div class="bigs">
          <Big label="今使える残り" value={dayStr(b.left)} testid="l-left" sub={b.planned ? `ほかに予定 ${dayStr(b.planned)}` : undefined} />
          {b.nextExpire && <Big label="次に時効で消える分" value={dayStr(b.nextExpire.days)} tone="warn" sub={`${fmtDateJa(b.nextExpire.date)}に消える`} testid="l-expire" />}
        </div>
        {b.over > 0 && <Note tone="warn">付与された日数を {dayStr(b.over)} 超えて使った記録があります。日付や入社日を確かめてください（記録の日にまだ付与されていなかった可能性があります）。</Note>}
        <div class="table-wrap" tabIndex={0} role="region" aria-label="付与ごとの残り">
          <table class="lines nowrap-th" data-testid="l-grants">
            <caption class="sr-only">付与ごとの残り</caption>
            <thead>
              <tr>
                <th scope="col">付与日</th>
                <th scope="col">付与</th>
                <th scope="col">使った</th>
                <th scope="col">残り</th>
                <th scope="col">時効</th>
              </tr>
            </thead>
            <tbody>
              {b.grants.slice(-4).map((g) => (
                <tr key={g.date} class={g.expired ? 'zero' : ''}>
                  <th scope="row">{slash(g.date)}</th>
                  <td>{dayStr(g.days)}</td>
                  <td>{dayStr(g.used)}</td>
                  <td>{g.expired ? `消えた ${dayStr(g.lost)}` : dayStr(g.left)}</td>
                  <td>{slash(g.expires)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Num label="このツールに記録していない、今の有給から使った日数" value={lv.priorUsed} digits={3} unit="日" max={100} onChange={(v) => setL({ priorUsed: v })} testid="l-prior" hint="使い始める前に取った分。給与明細の「有給残」と合わせるときに" class="narrow" />
      </Card>
      <Card title="年 5 日の取得義務" id="gonichi" lead="10 日以上付与された人は、付与日（基準日）から 1 年以内に 5 日取ることになっています（会社が時季を決めて取らせる義務）。">
        {!five ? (
          <Note tone="info">まだ 10 日以上の付与がないため、対象になっていません。</Note>
        ) : (
          <div class="result" data-testid="l-five">
            <p class="five-period">
              {fmtDateJa(five.start)} 〜 <b>{fmtDateJa(five.deadline)}</b>（{five.daysLeft >= 0 ? `あと ${five.daysLeft} 日` : '期間が終わりました'}）
            </p>
            <div class="meter" role="progressbar" aria-label="年 5 日の取得" aria-valuemin={0} aria-valuemax={5} aria-valuenow={five.taken}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <p class="five-num" data-testid="l-five-num">
              取った日数 <b>{fmt(five.taken, 1)}</b> / 5 日{five.planned ? `（予定 ${fmt(five.planned, 1)} 日）` : ''}
              {five.need > 0 ? <span class="warn-text">　あと {fmt(five.need, 1)} 日</span> : <span class="good-text">　達成</span>}
            </p>
            <p class="hint">半日単位は 0.5 日として数えます。時間単位で取った分は 5 日に数えません。</p>
          </div>
        )}
        <p class="src">
          出典: <Src s={SOURCES.yuukyuu5} />
        </p>
        <p>
          <button type="button" class="linklike" onClick={() => go('yuukyuu', 'kiroku')}>
            取った日を記録する ↓
          </button>
        </p>
      </Card>
    </>
  );
}

function Kiroku() {
  const { data, update, today, toast } = useApp();
  const lv = data.leave;
  const [f, setF] = useForm('leaveForm', { date: '', unit: 'day', hours: 1, memo: '' });
  const date = f.date || today;
  const list = [...lv.records].sort((a, b) => (a.date < b.date ? 1 : -1));
  const add = () => {
    if (!isDate(date)) return;
    const unit = f.unit as LeaveUnit;
    const r: LeaveRecord = { id: newId('l'), date, unit, hours: unit === 'hour' ? Math.max(0.25, f.hours) : 0, memo: f.memo.slice(0, 60) };
    update((d) => ({ ...d, leave: { ...d.leave, records: [...d.leave.records, r] } }));
    setF({ memo: '' });
    toast(`${fmtDateJa(date)}（${UNIT_LABEL[unit]}）を記録しました`);
  };
  return (
    <Card title="有給を取った日の記録" id="kiroku" lead="取った日（これから取る予定の日も）を記録すると、残り日数と年 5 日の進み具合に反映します。記録はこの端末の中だけに保存します。">
      <div class="grid3">
        <TextIn label="日付" type="date" value={date} onChange={(v) => setF({ date: v })} testid="lr-date" />
        <Seg
          label="単位"
          value={f.unit as LeaveUnit}
          testid="lr-unit"
          options={[
            { value: 'day', label: '1 日' },
            { value: 'half', label: '半日' },
            { value: 'hour', label: '時間' },
          ]}
          onChange={(v) => setF({ unit: v })}
        />
        {f.unit === 'hour' && <Num label="時間" value={f.hours} digits={2} unit="時間" max={24} onChange={(v) => setF({ hours: v })} testid="lr-hours" />}
        <TextIn label="メモ（任意）" value={f.memo} onChange={(v) => setF({ memo: v })} max={60} testid="lr-memo" />
      </div>
      <div class="actions">
        <button type="button" class="btn primary" onClick={add} data-testid="lr-add">
          記録する
        </button>
        <button type="button" class="btn" disabled={!lv.records.length} onClick={() => download('hataraku-yuukyuu.csv', leaveToCsv(lv.records), 'text/csv')}>
          CSV で保存
        </button>
      </div>
      {list.length > 0 && (
        <ul class="leave-list" data-testid="lr-list">
          {list.slice(0, 60).map((r) => (
            <li key={r.id} class={r.date > today ? 'plan' : ''}>
              <span class="ld">{fmtDateJa(r.date)}</span>
              <span class="lu">
                {UNIT_LABEL[r.unit]}
                {r.unit === 'hour' ? `（${fmt(r.hours, 2)} 時間 = ${fmt(recordDays(r, lv.dailyHours), 3)} 日）` : ''}
                {r.date > today && <span class="badge">予定</span>}
              </span>
              {r.memo && <span class="lm">{r.memo}</span>}
              <button
                type="button"
                class="btn small ghost"
                aria-label={`${fmtDateJa(r.date)}の記録を削除`}
                onClick={() => {
                  const before = data.leave.records;
                  update((d) => ({ ...d, leave: { ...d.leave, records: d.leave.records.filter((x) => x.id !== r.id) } }));
                  toast('記録を削除しました', () => update((d) => ({ ...d, leave: { ...d.leave, records: before } })));
                }}
              >
                削除
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function FuyoTable() {
  const { data } = useApp();
  const k = kubunOf(data.leave);
  return (
    <Card title="付与日数の表" id="fuyo-table" lead="勤続年数（入社からの期間）ごとに付与される日数です。いまの区分の行に色を付けています。">
      <div class="table-wrap" tabIndex={0} role="region" aria-label="有給休暇の付与日数の表">
        <table class="lines grid-table" data-testid="fuyo-grid">
          <caption class="sr-only">有給休暇の付与日数（勤続年数ごと）</caption>
          <thead>
            <tr>
              <th scope="col">区分</th>
              {YUUKYUU_YEARS.map((y) => (
                <th scope="col" key={y}>
                  {y}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr class={k === 'normal' ? 'hl' : ''}>
              <th scope="row">通常（週 30 時間以上、または週 5 日以上・年 217 日以上）</th>
              {YUUKYUU_TABLE.normal.map((d, i) => (
                <td key={i}>{d}</td>
              ))}
            </tr>
            {HIREI_ROWS.map((r) => (
              <tr key={r.key} class={k === r.key ? 'hl' : ''}>
                <th scope="row">
                  {r.week}（年 {r.year}）
                </th>
                {YUUKYUU_TABLE[r.key].map((d, i) => (
                  <td key={i}>{d}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="hint">比例付与は、週の所定労働時間が 30 時間未満で、週 4 日以下（週が決まっていなければ年 216 日以下）の人です。</p>
      <p class="src">
        出典: <Src s={SOURCES.yuukyuu} />・<Src s={SOURCES.yuukyuuFaq} />
      </p>
    </Card>
  );
}
