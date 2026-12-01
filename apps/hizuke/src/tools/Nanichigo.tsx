import { addMonths, fmtNum, formatJa, fromISO, toISO, weekday, WEEKDAYS } from '../lib/date.ts';
import { addBusinessDays, DEFAULT_BIZ } from '../lib/business.ts';
import { holidayName } from '../lib/holidays.ts';
import { toWareki } from '../lib/wareki.ts';
import { DateField, QUICK_TODAY } from '../components/DateField.tsx';
import { Chips, Facts, Note, NumField, ResultCard, Segmented, Toggle } from '../components/ui.tsx';
import { num, type ToolDef, type ToolProps } from './types.ts';

type Unit = 'd' | 'w' | 'm' | 'y';
const UNIT_LABEL: Record<Unit, string> = { d: '日', w: '週間', m: 'か月', y: '年' };

export function offset(base: number, n: number, unit: Unit, opts: { first: boolean; biz: boolean }): { serial: number; clamped: boolean } {
  if (unit === 'd') {
    if (opts.biz) return { serial: addBusinessDays(base, n, DEFAULT_BIZ), clamped: false };
    const adj = opts.first && n !== 0 ? (n > 0 ? -1 : 1) : 0;
    return { serial: base + n + adj, clamped: false };
  }
  if (unit === 'w') return { serial: base + n * 7, clamped: false };
  return addMonths(base, unit === 'm' ? n : n * 12);
}

const PRESETS: Array<[number, Unit]> = [
  [7, 'd'], [10, 'd'], [14, 'd'], [30, 'd'], [60, 'd'], [90, 'd'], [100, 'd'], [180, 'd'], [365, 'd'], [1000, 'd'],
  [1, 'w'], [2, 'w'], [1, 'm'], [3, 'm'], [6, 'm'], [1, 'y'],
];

function View({ p, set, today }: ToolProps) {
  const base = fromISO(p.base);
  const n = Math.trunc(num(p.n, 0));
  const unit = (['d', 'w', 'm', 'y'].includes(p.unit) ? p.unit : 'd') as Unit;
  const before = p.dir === 'before';
  const first = p.first === '1';
  const biz = p.biz === '1' && unit === 'd';
  const valid = base !== null && Number.isFinite(n) && Math.abs(n) <= 100_000;
  let body = null;
  if (valid) {
    const signed = before ? -n : n;
    const r = offset(base, signed, unit, { first, biz });
    const w = toWareki(r.serial);
    const hol = holidayName(r.serial);
    const phrase = `${formatJa(base)}の${fmtNum(n)}${biz ? '営業日' : UNIT_LABEL[unit]}${before ? '前' : '後'}`;
    const summary = `${phrase}は ${formatJa(r.serial)}${hol ? `・${hol}` : ''}`;
    body = (
      <ResultCard
        label={phrase}
        big={
          <>
            <span class="big-num">{formatJa(r.serial, { weekday: false })}</span>
            <span class={`big-wd wd-${weekday(r.serial)} ${hol ? 'wd-hol' : ''}`}>（{WEEKDAYS[weekday(r.serial)]}）</span>
          </>
        }
        sub={
          <>
            {w?.text}
            {hol && <span class="hol-name">{hol}</span>}
            {r.serial === today && <span class="today-badge">今日</span>}
          </>
        }
        summary={summary}
        peek={formatJa(r.serial)}
        ics={{ events: [{ title: `${fmtNum(n)}${UNIT_LABEL[unit]}${before ? '前' : '後'}`, serial: r.serial, description: summary }], name: 'date' }}
      >
        {r.clamped && <Note>その月に同じ日が無いため、月末にしました（例: 1/31 の 1 か月後 → 2/28）。</Note>}
        {first && unit === 'd' && !biz && <Note>基準日を 1 日目として数えています（{fmtNum(n)}日目）。</Note>}
        <Facts
          items={[
            ['今日から', r.serial === today ? '今日' : r.serial > today ? `あと${fmtNum(r.serial - today)}日` : `${fmtNum(today - r.serial)}日前`],
            ['基準日との差', `${fmtNum(Math.abs(r.serial - base))}日`],
            ['日付（数字）', toISO(r.serial).replace(/-/g, '/'), toISO(r.serial).replace(/-/g, '/')],
          ]}
        />
      </ResultCard>
    );
  }
  return (
    <div class="tool-grid">
      <div class="inputs card">
        <DateField label="基準日" value={p.base} onChange={(v) => set({ base: v })} today={today} quick={[QUICK_TODAY]} id="nan-base" />
        <div class="inline-fields">
          <NumField label="日数・期間" value={p.n} onChange={(v) => set({ n: v })} min={0} max={100000} id="nan-n" />
          <Segmented label="単位" value={unit} onChange={(v) => set({ unit: v })} options={(['d', 'w', 'm', 'y'] as Unit[]).map((u) => ({ value: u, label: UNIT_LABEL[u] }))} />
        </div>
        <Segmented label="向き" value={before ? 'before' : 'after'} onChange={(v) => set({ dir: v === 'before' ? 'before' : '' })} options={[{ value: 'after', label: '後' }, { value: 'before', label: '前' }]} />
        {unit === 'd' && (
          <>
            <Toggle label="基準日を 1 日目に数える" hint="お食い初め（生後 100 日）など" checked={first} onChange={(v) => set({ first: v ? '1' : '' })} />
            <Toggle label="営業日で数える（土日祝を除く）" checked={p.biz === '1'} onChange={(v) => set({ biz: v ? '1' : '' })} />
          </>
        )}
        <Chips
          label="よく使う日数"
          items={PRESETS.map(([pn, pu]) => ({ label: `${pn}${UNIT_LABEL[pu]}${before ? '前' : '後'}`, on: n === pn && unit === pu, onClick: () => set({ n: String(pn), unit: pu }) }))}
        />
      </div>
      <div class="output">
        {body ?? <Note tone="warn">基準日と日数を正しく入力すると、日付が表示されます。</Note>}
        {base !== null && <QuickTable base={base} before={before} today={today} />}
      </div>
    </div>
  );
}

function QuickTable({ base, before }: { base: number; before: boolean; today: number }) {
  const rows: Array<[number, Unit]> = [[7, 'd'], [10, 'd'], [14, 'd'], [30, 'd'], [50, 'd'], [100, 'd'], [180, 'd'], [200, 'd'], [300, 'd'], [365, 'd'], [500, 'd'], [1000, 'd'], [1, 'm'], [3, 'm'], [6, 'm'], [1, 'y'], [3, 'y'], [5, 'y'], [10, 'y']];
  return (
    <section class="card quick-table" aria-labelledby="qt-h">
      <h2 id="qt-h" class="card-h">{formatJa(base)}の{before ? '○日前' : '○日後'}一覧</h2>
      <table class="simple">
        <tbody>
          {rows.map(([n, u]) => {
            const r = offset(base, before ? -n : n, u, { first: false, biz: false }).serial;
            const hol = holidayName(r);
            return (
              <tr key={`${n}${u}`}>
                <th scope="row">
                  {n}
                  {UNIT_LABEL[u]}
                  {before ? '前' : '後'}
                </th>
                <td>
                  {formatJa(r, { weekday: false })}
                  <span class={`wd wd-${weekday(r)} ${hol ? 'wd-hol' : ''}`}>（{WEEKDAYS[weekday(r)]}）</span>
                  {hol && <span class="hol-name">{hol}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export const nanichigo: ToolDef = {
  id: 'nanichigo',
  defaults: (today) => ({ base: toISO(today), n: '100', unit: 'd', dir: '', first: '', biz: '' }),
  View,
};
