import { useState } from 'preact/hooks';
import { fmtNum, formatJa, fromISO, fromSerial, toISO, weekday, WEEKDAYS } from '../lib/date.ts';
import { addBusinessDays, countBusinessDays, decodeBiz, DEFAULT_BIZ, encodeBiz, nthBusinessDayOfMonth, PRESET_CLOSED, rollToBusinessDay, type BizOptions, type ClosedRule } from '../lib/business.ts';
import { holidayName } from '../lib/holidays.ts';
import { DateField, QUICK_TODAY } from '../components/DateField.tsx';
import { Facts, Note, NumField, ResultCard, Segmented, Toggle } from '../components/ui.tsx';
import { num, type ToolDef, type ToolProps } from './types.ts';

export const bizOf = (v: string | undefined): BizOptions => decodeBiz(v ?? null) ?? DEFAULT_BIZ;

const sameRule = (a: ClosedRule, b: ClosedRule) => JSON.stringify(a) === JSON.stringify(b);

/** 休みの設定（曜日・祝日・会社の休み） */
export function BizSettings({ value, onChange, today, open }: { value: BizOptions; onChange: (o: BizOptions) => void; today: number; open?: boolean }) {
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const toggleWd = (i: number) => {
    const set = new Set(value.closedWeekdays);
    if (set.has(i)) set.delete(i);
    else set.add(i);
    onChange({ ...value, closedWeekdays: [...set].sort() });
  };
  const summary = [
    value.closedWeekdays.length ? value.closedWeekdays.map((i) => WEEKDAYS[i]).join('・') : '曜日の休みなし',
    value.holidays ? '祝日' : '祝日は営業',
    ...value.closed.map((c) => c.label),
  ].join('／');
  return (
    <details class="biz-settings" open={open}>
      <summary>
        休みの設定<span class="biz-sum">{summary}</span>
      </summary>
      <fieldset class="wd-pick">
        <legend class="field-label">休みにする曜日</legend>
        <div class="wd-row">
          {WEEKDAYS.map((w, i) => (
            <label key={w} class={`wd-opt wd-${i} ${value.closedWeekdays.includes(i) ? 'on' : ''}`}>
              <input type="checkbox" checked={value.closedWeekdays.includes(i)} onChange={() => toggleWd(i)} />
              <span>{w}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Toggle label="祝日（振替休日・国民の休日を含む）を休みにする" checked={value.holidays} onChange={(v) => onChange({ ...value, holidays: v })} />
      <div class="field-label" id="biz-preset-l">
        会社の休み
      </div>
      <div class="chips" role="group" aria-labelledby="biz-preset-l">
        {PRESET_CLOSED.map((pc) => {
          const on = value.closed.some((c) => sameRule(c, pc.rule));
          return (
            <button
              type="button"
              key={pc.id}
              class={`chip ${on ? 'on' : ''}`}
              aria-pressed={on}
              onClick={() => onChange({ ...value, closed: on ? value.closed.filter((c) => !sameRule(c, pc.rule)) : [...value.closed, pc.rule] })}
            >
              {pc.rule.label}
            </button>
          );
        })}
      </div>
      {value.closed.filter((c) => c.type === 'date').length > 0 && (
        <ul class="closed-list">
          {value.closed
            .filter((c) => c.type === 'date')
            .map((c) => (
              <li key={JSON.stringify(c)}>
                <span>
                  {c.type === 'date' && formatJa(fromISO(c.date)!)} {c.label}
                </span>
                <button type="button" class="btn btn-ghost small" onClick={() => onChange({ ...value, closed: value.closed.filter((x) => !sameRule(x, c)) })} aria-label={`${c.label}を削除`}>
                  削除
                </button>
              </li>
            ))}
        </ul>
      )}
      <div class="add-closed">
        <DateField label="休みの日を追加" value={date} onChange={setDate} today={today} id="biz-add-date" hint="創立記念日・臨時休業など" />
        <label class="field-label" for="biz-add-label">
          名前（任意）
        </label>
        <div class="add-row">
          <input id="biz-add-label" type="text" value={label} maxLength={30} placeholder="臨時休業" onInput={(e) => setLabel((e.target as HTMLInputElement).value.replace(/[|~]/g, ''))} />
          <button
            type="button"
            class="btn"
            disabled={fromISO(date) === null}
            onClick={() => {
              const s = fromISO(date);
              if (s === null) return;
              onChange({ ...value, closed: [...value.closed, { type: 'date', date: toISO(s), label: label.trim() || '会社の休み' }] });
              setLabel('');
            }}
          >
            追加
          </button>
        </div>
      </div>
    </details>
  );
}

function OffList({ offs }: { offs: Array<{ serial: number; reason: string }> }) {
  if (!offs.length) return null;
  return (
    <details class="mini-list">
      <summary>期間中の祝日・会社の休み（{offs.length}日）</summary>
      <ul>
        {offs.slice(0, 60).map((o) => (
          <li key={o.serial}>
            {formatJa(o.serial)} {o.reason}
          </li>
        ))}
      </ul>
    </details>
  );
}

function View({ p, set, today }: ToolProps) {
  const mode = p.mode === 'count' ? 'count' : 'add';
  const biz = bizOf(p.bz);
  const setBiz = (o: BizOptions) => set({ bz: encodeBiz(o) === encodeBiz(DEFAULT_BIZ) ? '' : encodeBiz(o) });
  const allClosed = biz.closedWeekdays.length >= 7;
  let body = null;
  if (mode === 'add') {
    const base = fromISO(p.base);
    const n = Math.trunc(num(p.n, 0));
    const before = p.dir === 'before';
    if (base !== null && Math.abs(n) <= 5000 && !allClosed) {
      const first = p.first === '1';
      const start = first ? rollToBusinessDay(base, biz, before ? -1 : 1) : base;
      const steps = first ? Math.max(0, n - 1) : n;
      const r = addBusinessDays(start, before ? -steps : steps, biz);
      const [lo, hi] = r >= base ? [base, r] : [r, base];
      const c = countBusinessDays(lo, hi, biz);
      const hol = holidayName(r);
      const phrase = `${formatJa(base)}の${fmtNum(n)}営業日${before ? '前' : '後'}`;
      body = (
        <ResultCard
          label={phrase}
          big={
            <>
              <span class="big-num">{formatJa(r, { weekday: false })}</span>
              <span class={`big-wd wd-${weekday(r)} ${hol ? 'wd-hol' : ''}`}>（{WEEKDAYS[weekday(r)]}）</span>
            </>
          }
          sub={`カレンダー上は${fmtNum(Math.abs(r - base))}日${r >= base ? '後' : '前'}・その間の休み ${fmtNum(c.weekend + c.holiday + c.company)}日`}
          summary={`${phrase}は ${formatJa(r)}`}
          peek={formatJa(r)}
          ics={{ events: [{ title: `${fmtNum(n)}営業日${before ? '前' : '後'}`, serial: r, description: `${phrase}` }], name: 'eigyoubi' }}
        >
          <Note>{first ? '基準日（休みなら次の営業日）を 1 営業日目として数えています。' : '基準日の翌営業日を 1 営業日目として数えています。'}</Note>
          <OffList offs={c.offs} />
        </ResultCard>
      );
    }
  } else {
    const from = fromISO(p.from);
    const to = fromISO(p.to);
    if (from !== null && to !== null && Math.abs(to - from) <= 366 * 50) {
      const c = countBusinessDays(from, to, biz);
      const { y, m } = fromSerial(from);
      const firstBd = nthBusinessDayOfMonth(y, m, 1, biz);
      const lastBd = nthBusinessDayOfMonth(y, m, -1, biz);
      const label = `${formatJa(Math.min(from, to))}〜${formatJa(Math.max(from, to))}（両端を含む）`;
      body = (
        <ResultCard label={label} big={<span class="big-num">{fmtNum(c.business)}営業日</span>} sub={`全${fmtNum(c.total)}日のうち`} summary={`${label}の営業日: ${c.business}日（全${c.total}日）`} peek={`${fmtNum(c.business)}営業日`}>
          <Facts
            items={[
              ['営業日', `${fmtNum(c.business)}日`, String(c.business)],
              ['土日など曜日の休み', `${fmtNum(c.weekend)}日`],
              ['祝日・休日', `${fmtNum(c.holiday)}日`],
              ['会社の休み', `${fmtNum(c.company)}日`],
              firstBd !== null && [`${m}月の第 1 営業日`, formatJa(firstBd)],
              lastBd !== null && [`${m}月の最終営業日`, formatJa(lastBd)],
            ]}
          />
          <OffList offs={c.offs} />
        </ResultCard>
      );
    }
  }
  return (
    <div class="tool-grid">
      <div class="inputs card">
        <Segmented
          label="計算すること"
          value={mode}
          onChange={(v) => set({ mode: v === 'count' ? 'count' : '' })}
          options={[
            { value: 'add', label: '○営業日後を求める' },
            { value: 'count', label: '営業日数を数える' },
          ]}
        />
        {mode === 'add' ? (
          <>
            <DateField label="基準日" value={p.base} onChange={(v) => set({ base: v })} today={today} quick={[QUICK_TODAY]} id="biz-base" />
            <div class="inline-fields">
              <NumField label="営業日数" value={p.n} onChange={(v) => set({ n: v })} min={0} max={5000} id="biz-n" />
              <Segmented label="向き" value={p.dir === 'before' ? 'before' : 'after'} onChange={(v) => set({ dir: v === 'before' ? 'before' : '' })} options={[{ value: 'after', label: '後' }, { value: 'before', label: '前' }]} />
            </div>
            <Toggle label="基準日を 1 営業日目に数える" checked={p.first === '1'} onChange={(v) => set({ first: v ? '1' : '' })} />
          </>
        ) : (
          <>
            <DateField label="開始日" value={p.from} onChange={(v) => set({ from: v })} today={today} quick={[QUICK_TODAY]} id="biz-from" />
            <DateField label="終了日" value={p.to} onChange={(v) => set({ to: v })} today={today} quick={[QUICK_TODAY]} id="biz-to" />
          </>
        )}
        <BizSettings value={biz} onChange={setBiz} today={today} />
      </div>
      <div class="output">{allClosed ? <Note tone="warn">すべての曜日が休みになっています。休みにする曜日を見直してください。</Note> : (body ?? <Note tone="warn">日付と営業日数を正しく入力すると、結果が表示されます。</Note>)}</div>
    </div>
  );
}

export const eigyoubi: ToolDef = {
  id: 'eigyoubi',
  defaults: (today) => {
    const { y, m } = fromSerial(today);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { mode: '', base: toISO(today), n: '5', dir: '', first: '', from: toISO(today - fromSerial(today).d + 1), to: `${y}-${String(m).padStart(2, '0')}-${last}`, bz: '' };
  },
  View,
};
