import { useEffect, useState } from 'preact/hooks';
import { fmtNum, formatJa, fromISO, fromSerial, toISO, weekday, WEEKDAYS } from '../lib/date.ts';
import { computeDeadline, countdown, RULE_LABEL, type Adjust, type DeadlineRule } from '../lib/deadline.ts';
import { countBusinessDays, DEFAULT_BIZ, encodeBiz, type BizOptions } from '../lib/business.ts';
import { holidayName } from '../lib/holidays.ts';
import { toWareki } from '../lib/wareki.ts';
import { DateField, QUICK_TODAY } from '../components/DateField.tsx';
import { Chips, Facts, Note, NumField, ResultCard, Segmented, Toggle } from '../components/ui.tsx';
import { BizSettings, bizOf } from './Eigyoubi.tsx';
import { num, type ToolDef, type ToolProps } from './types.ts';

const RULES: DeadlineRule[] = ['days', 'weeks', 'months', 'years', 'monthEnd', 'monthDay', 'business', 'before'];
const PRESETS: Array<{ label: string; rule: DeadlineRule; n: number; day?: number }> = [
  { label: '7 日以内', rule: 'days', n: 7 },
  { label: '14 日以内', rule: 'days', n: 14 },
  { label: '30 日以内', rule: 'days', n: 30 },
  { label: '3 か月以内', rule: 'months', n: 3 },
  { label: '当月末', rule: 'monthEnd', n: 0 },
  { label: '翌月末', rule: 'monthEnd', n: 1 },
  { label: '翌月 10 日', rule: 'monthDay', n: 1, day: 10 },
  { label: '5 営業日以内', rule: 'business', n: 5 },
  { label: '1 年以内', rule: 'years', n: 1 },
  { label: '30 日前', rule: 'before', n: 30 },
];

function ruleText(rule: DeadlineRule, n: number, day: number) {
  switch (rule) {
    case 'days': return `${n}日以内`;
    case 'weeks': return `${n}週間以内`;
    case 'months': return `${n}か月以内`;
    case 'years': return `${n}年以内`;
    case 'monthEnd': return n === 0 ? '当月末' : n === 1 ? '翌月末' : `${n}か月後の月末`;
    case 'monthDay': return `${n === 1 ? '翌月' : `${n}か月後の`}${day >= 31 ? '末日' : `${day}日`}`;
    case 'business': return `${n}営業日以内`;
    case 'before': return `${n}日前`;
  }
}

/** 締め切り日の終わり（23:59:59）までの残り時間 */
function useClock(enabled: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}

function Countdown({ deadline }: { deadline: number }) {
  const now = useClock(true);
  const { y, m, d } = fromSerial(deadline);
  const end = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
  const ms = end - now;
  if (ms < 0) return <p class="clock past">締め切り日を過ぎています</p>;
  const sec = Math.floor(ms / 1000);
  const dd = Math.floor(sec / 86400);
  const hh = Math.floor((sec % 86400) / 3600);
  const mm = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  const p2 = (n: number) => String(n).padStart(2, '0');
  return (
    <p class="clock" role="timer" aria-label={`締め切り日の終わりまで ${dd}日${hh}時間${mm}分`}>
      <span aria-hidden="true">
        締め切り日の終わりまで <b>{dd}</b>日 <b>{p2(hh)}</b>:<b>{p2(mm)}</b>:<b>{p2(ss)}</b>
      </span>
    </p>
  );
}

function View({ p, set, today }: ToolProps) {
  const start = fromISO(p.start);
  const rule = (RULES.includes(p.rule as DeadlineRule) ? p.rule : 'days') as DeadlineRule;
  const n = Math.max(0, Math.trunc(num(p.n, 0)));
  const day = Math.min(31, Math.max(1, Math.trunc(num(p.day, 10))));
  const adjust = (['next', 'prev'].includes(p.adj) ? p.adj : 'none') as Adjust;
  const includeFirst = p.inc === '1';
  const biz = bizOf(p.bz);
  const title = p.title ?? '';
  const alarm = p.alarm ?? '1';
  const setBiz = (o: BizOptions) => set({ bz: encodeBiz(o) === encodeBiz(DEFAULT_BIZ) ? '' : encodeBiz(o) });
  let body = null;
  if (start !== null && n <= 10000) {
    const r = computeDeadline({ start, rule, n, includeFirst, day, adjust }, biz);
    const cd = countdown(today, r.serial);
    const hol = holidayName(r.serial);
    const rt = ruleText(rule, n, day);
    const name = title.trim() || `締め切り（${rt}）`;
    const bizLeft = cd.days > 0 ? countBusinessDays(today + 1, r.serial, biz).business : 0;
    const summary = `${name}: ${formatJa(r.serial)}（起算日 ${formatJa(start)}・${rt}）`;
    body = (
      <ResultCard
        label={`${formatJa(start)}から${rt}`}
        tone={cd.past ? 'muted' : cd.days <= 3 ? 'warn' : undefined}
        big={
          <>
            <span class="big-num">{formatJa(r.serial, { weekday: false })}</span>
            <span class={`big-wd wd-${weekday(r.serial)} ${hol ? 'wd-hol' : ''}`}>（{WEEKDAYS[weekday(r.serial)]}）</span>
          </>
        }
        sub={
          <>
            <strong class="countdown" data-testid="countdown">
              {cd.isToday ? '今日が締め切りです' : cd.past ? `${fmtNum(-cd.days)}日過ぎています` : `あと${fmtNum(cd.days)}日`}
            </strong>
            {!cd.past && !cd.isToday && <span>（{cd.weeks ? `${cd.weeks}週${cd.restDays}日` : `${cd.restDays}日`}・営業日で{fmtNum(bizLeft)}日）</span>}
          </>
        }
        summary={summary}
        peek={`${formatJa(r.serial)} ${cd.isToday ? '今日' : cd.past ? '期限切れ' : `あと${fmtNum(cd.days)}日`}`}
        ics={{ events: [{ title: name, serial: r.serial, description: `${summary}\n${r.note}`, alarmDaysBefore: alarm === '' ? null : Number(alarm) }], name: title.trim() || '締め切り' }}
      >
        {!cd.past && <Countdown deadline={r.serial} />}
        {r.adjusted && (
          <Note>
            期間の末日 {formatJa(r.raw)} は{holidayName(r.raw) ?? (weekday(r.raw) === 0 ? '日曜' : weekday(r.raw) === 6 ? '土曜' : '休み')}のため、{adjust === 'next' ? '翌営業日' : '前営業日'}にしました。
          </Note>
        )}
        <Facts
          items={[
            ['数え方', r.note],
            ['和暦', toWareki(r.serial)?.text ?? '—'],
            ['起算日からの日数', `${fmtNum(r.serial - start)}日`],
          ]}
        />
      </ResultCard>
    );
  }
  return (
    <div class="tool-grid">
      <div class="inputs card">
        <DateField label={rule === 'before' ? '期日（イベントの日など）' : '起算日（通知を受けた日・申請日など）'} value={p.start} onChange={(v) => set({ start: v })} today={today} quick={[QUICK_TODAY]} id="kigen-start" />
        <Chips label="よくある期限" items={PRESETS.map((x) => ({ label: x.label, on: x.rule === rule && x.n === n && (x.day === undefined || x.day === day), onClick: () => set({ rule: x.rule, n: String(x.n), ...(x.day ? { day: String(x.day) } : {}) }) }))} />
        <div class="field">
          <label class="field-label" for="kigen-rule">
            期限の決め方
          </label>
          <select id="kigen-rule" value={rule} onChange={(e) => set({ rule: (e.target as HTMLSelectElement).value })}>
            {RULES.map((r) => (
              <option value={r} key={r}>
                {RULE_LABEL[r]}
              </option>
            ))}
          </select>
        </div>
        <div class="inline-fields">
          <NumField label={rule === 'monthEnd' || rule === 'monthDay' ? '何か月後' : rule === 'business' ? '営業日数' : '数'} value={p.n} onChange={(v) => set({ n: v })} min={0} max={10000} id="kigen-n" />
          {rule === 'monthDay' && <NumField label="日（31 = 月末）" value={p.day ?? '10'} onChange={(v) => set({ day: v })} min={1} max={31} id="kigen-day" />}
        </div>
        {['days', 'weeks', 'months', 'years', 'business'].includes(rule) && (
          <Toggle label="初日（起算日）を含める" hint="法律の期間は原則含めません（初日不算入）" checked={includeFirst} onChange={(v) => set({ inc: v ? '1' : '' })} />
        )}
        <Segmented
          label="期限が休みの日に当たったら"
          value={adjust}
          onChange={(v) => set({ adj: v === 'none' ? '' : v })}
          options={[
            { value: 'none', label: 'そのまま' },
            { value: 'next', label: '翌営業日' },
            { value: 'prev', label: '前営業日' },
          ]}
        />
        {(adjust !== 'none' || rule === 'business') && <BizSettings value={biz} onChange={setBiz} today={today} />}
        <div class="field">
          <label class="field-label" for="kigen-title">
            予定の名前（カレンダー用・任意）
          </label>
          <input id="kigen-title" type="text" maxLength={60} value={title} placeholder="例: 転居届の提出" onInput={(e) => set({ title: (e.target as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label class="field-label" for="kigen-alarm">
            カレンダーの通知
          </label>
          <select id="kigen-alarm" value={alarm} onChange={(e) => set({ alarm: (e.target as HTMLSelectElement).value })}>
            <option value="">通知なし</option>
            <option value="0">当日 9:00</option>
            <option value="1">前日 9:00</option>
            <option value="3">3 日前 9:00</option>
            <option value="7">1 週間前 9:00</option>
          </select>
        </div>
      </div>
      <div class="output">
        {body ?? <Note tone="warn">起算日と数を正しく入力すると、期限が表示されます。</Note>}
        <Note>一般的な数え方（民法の期間の計算）による目安です。役所・裁判所・契約の期限は、提出先の案内も確かめてください。</Note>
      </div>
    </div>
  );
}

export const kigen: ToolDef = {
  id: 'kigen',
  defaults: (today) => ({ start: toISO(today), rule: 'days', n: '14', day: '10', inc: '', adj: '', title: '', alarm: '1', bz: '' }),
  View,
};
