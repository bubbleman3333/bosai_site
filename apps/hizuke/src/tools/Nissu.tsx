import { countWeekdays, diffYMD, fmtNum, formatJa, fromISO, fromSerial, toISO, toSerial, WEEKDAYS } from '../lib/date.ts';
import { countBusinessDays, DEFAULT_BIZ } from '../lib/business.ts';
import { holidaysBetween } from '../lib/holidays.ts';
import { DateField, QUICK_TODAY, type Quick } from '../components/DateField.tsx';
import { Facts, Note, ResultCard, Toggle } from '../components/ui.tsx';
import type { ToolDef, ToolProps } from './types.ts';

const QUICK_A: Quick[] = [
  QUICK_TODAY,
  { label: '今年の元日', get: (t) => toSerial(fromSerial(t).y, 1, 1) },
  { label: '年度初め（4/1）', get: (t) => { const { y, m } = fromSerial(t); return toSerial(m >= 4 ? y : y - 1, 4, 1); } },
];
const QUICK_B: Quick[] = [
  QUICK_TODAY,
  { label: '大みそか', get: (t) => toSerial(fromSerial(t).y, 12, 31) },
  { label: '年度末（3/31）', get: (t) => { const { y, m } = fromSerial(t); return toSerial(m >= 4 ? y + 1 : y, 3, 31); } },
  { label: 'クリスマス', get: (t) => { const { y } = fromSerial(t); const s = toSerial(y, 12, 25); return s >= t ? s : toSerial(y + 1, 12, 25); } },
];

function View({ p, set, today }: ToolProps) {
  const a = fromISO(p.a);
  const b = fromISO(p.b);
  const inc = p.inc === '1';
  const ok = a !== null && b !== null;
  let body = null;
  if (ok) {
    const diff = b - a;
    const abs = Math.abs(diff);
    const span = abs + (inc ? 1 : 0);
    const ymd = diffYMD(a, b);
    const [lo, hi] = diff >= 0 ? [a, b] : [b, a];
    const biz = countBusinessDays(lo, hi, DEFAULT_BIZ);
    const wds = countWeekdays(lo, hi);
    const hols = holidaysBetween(lo, hi);
    const dirWord = diff === 0 ? '同じ日' : diff > 0 ? (a === today ? 'あと' : '後') : '前';
    const ymdText = `${ymd.years ? `${ymd.years}年` : ''}${ymd.months ? `${ymd.months}か月` : ''}${ymd.days || (!ymd.years && !ymd.months) ? `${ymd.days}日` : ''}`;
    const weeks = `${Math.floor(span / 7)}週${span % 7 ? `${span % 7}日` : ''}`;
    const label = inc ? `${formatJa(lo)}〜${formatJa(hi)}（両端を含む）` : `${formatJa(a)} から ${formatJa(b)} まで`;
    const big = inc ? `${fmtNum(span)}日間` : diff === 0 ? '0日（同じ日）' : `${fmtNum(abs)}日${diff < 0 ? '前' : ''}`;
    const summary = `${label}: ${inc ? `${fmtNum(span)}日間` : diff === 0 ? '0日' : `${fmtNum(abs)}日${diff > 0 ? '' : '（逆方向）'}`}（${weeks}・${ymdText}）`;
    body = (
      <ResultCard
        label={label}
        big={
          <>
            {dirWord === 'あと' && !inc && <span class="big-pre">あと</span>}
            <span class="big-num">{big}</span>
          </>
        }
        sub={inc ? `差は ${fmtNum(abs)} 日。初日も数えると ${fmtNum(span)} 日間です` : `両端を含めると ${fmtNum(abs + 1)} 日間`}
        summary={summary}
        peek={`${dirWord === 'あと' && !inc ? 'あと' : ''}${big}`}
      >
        <Facts
          items={[
            ['週と日', weeks, weeks],
            ['年・月・日', `${ymdText}${diff < 0 ? '前' : ''}`, ymdText],
            ['か月（満）', `${ymd.years * 12 + ymd.months}か月${ymd.days ? `と${ymd.days}日` : ''}`],
            ['時間', `${fmtNum(span * 24)}時間`, `${span * 24}`],
            ['営業日（土日祝を除く）', `${fmtNum(biz.business)}日`, `${biz.business}`],
            ['土日', `${fmtNum(biz.weekend)}日`],
            ['祝日・休日', `${fmtNum(hols.length)}日`],
          ]}
        />
        <div class="weekday-bars" aria-label="曜日ごとの日数（両端を含む）">
          {wds.map((c, i) => (
            <div class={`wbar wd-${i}`} key={i}>
              <span class="wbar-n">{c}</span>
              <span class="wbar-fill" style={{ height: `${Math.round((c / Math.max(1, ...wds)) * 100)}%` }} />
              <span class="wbar-l">{WEEKDAYS[i]}</span>
            </div>
          ))}
        </div>
        {hols.length > 0 && hols.length <= 24 && (
          <details class="mini-list">
            <summary>期間中の祝日・休日（{hols.length}日）</summary>
            <ul>
              {hols.map((h) => (
                <li key={h.serial}>
                  {formatJa(h.serial)} {h.name}
                </li>
              ))}
            </ul>
          </details>
        )}
      </ResultCard>
    );
  }
  return (
    <div class="tool-grid">
      <div class="inputs card">
        <DateField label="開始日" value={p.a} onChange={(v) => set({ a: v })} today={today} quick={QUICK_A} id="nissu-a" />
        <div class="swap-row">
          <button type="button" class="btn btn-ghost small" onClick={() => set({ a: p.b, b: p.a })}>
            ⇅ 入れかえ
          </button>
        </div>
        <DateField label="終了日" value={p.b} onChange={(v) => set({ b: v })} today={today} quick={QUICK_B} id="nissu-b" />
        <Toggle label="当日を含む（両端を含む）" hint="期間の「○日間」を数えるとき" checked={inc} onChange={(v) => set({ inc: v ? '1' : '' })} />
      </div>
      <div class="output">{body ?? <Note tone="warn">日付を正しく入力すると、日数が表示されます。</Note>}</div>
    </div>
  );
}

export const nissu: ToolDef = {
  id: 'nissu',
  defaults: (today) => ({ a: toISO(today), b: toISO(toSerial(fromSerial(today).y, 12, 31) === today ? today + 1 : toSerial(fromSerial(today).y, 12, 31)), inc: '' }),
  View,
};
