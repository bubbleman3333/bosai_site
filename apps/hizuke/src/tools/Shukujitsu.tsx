import { fmtNum, formatJa, fromSerial, toSerial, weekday, WEEKDAYS } from '../lib/date.ts';
import { holidaysOfYear, HOLIDAY_MAX_YEAR, HOLIDAY_MIN_YEAR, isForecastYear } from '../lib/holidays.ts';
import { countBusinessDays, DEFAULT_BIZ } from '../lib/business.ts';
import { longWeekends, monthGrid } from '../lib/calendar.ts';
import { yearWarekiLabel } from '../lib/wareki.ts';
import { Note, ResultCard } from '../components/ui.tsx';
import { num, type ToolDef, type ToolProps } from './types.ts';

function Month({ y, m, today, monday }: { y: number; m: number; today: number; monday: boolean }) {
  const grid = monthGrid(y, m, monday);
  const heads = monday ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  return (
    <table class="month">
      <caption>{m}月</caption>
      <thead>
        <tr>
          {heads.map((w) => (
            <th scope="col" key={w} class={`wd-${w}`}>
              <abbr title={`${WEEKDAYS[w]}曜日`}>{WEEKDAYS[w]}</abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {grid.map((row, i) => (
          <tr key={i}>
            {row.map((c) =>
              c.inMonth ? (
                <td key={c.serial} class={`wd-${c.weekday} ${c.holiday ? 'is-hol' : ''} ${c.serial === today ? 'is-today' : ''}`} title={c.holiday ?? undefined}>
                  {fromSerial(c.serial).d}
                  {c.holiday && <span class="sr-only">（{c.holiday}）</span>}
                </td>
              ) : (
                <td key={c.serial} class="out" aria-hidden="true" />
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function View({ p, set, today, settings, base }: ToolProps) {
  const thisYear = fromSerial(today).y;
  const y = Math.trunc(num(p.y, thisYear));
  const ok = y >= HOLIDAY_MIN_YEAR && y <= HOLIDAY_MAX_YEAR;
  const list = ok ? holidaysOfYear(y) : [];
  const biz = ok ? countBusinessDays(toSerial(y, 1, 1), toSerial(y, 12, 31), DEFAULT_BIZ).business : 0;
  const lw = ok ? longWeekends(y, DEFAULT_BIZ) : [];
  const upcoming = list.find((h) => h.serial >= today);
  const summary = `${y}年（${yearWarekiLabel(y)}）の祝日・休日 ${list.length}日\n${list.map((h) => `${formatJa(h.serial)} ${h.name}`).join('\n')}`;
  return (
    <div class="tool-grid single">
      <div class="inputs card year-pick">
        <button type="button" class="btn" onClick={() => set({ y: String(y - 1) })} disabled={y <= HOLIDAY_MIN_YEAR}>
          ◀ {y - 1}年
        </button>
        <div class="field">
          <label class="field-label" for="hol-y">
            年
          </label>
          <input id="hol-y" type="text" inputMode="numeric" value={p.y ?? String(thisYear)} onInput={(e) => set({ y: (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4) })} />
        </div>
        <button type="button" class="btn" onClick={() => set({ y: String(y + 1) })} disabled={y >= HOLIDAY_MAX_YEAR}>
          {y + 1}年 ▶
        </button>
      </div>
      {!ok ? (
        <Note tone="warn">
          {HOLIDAY_MIN_YEAR}〜{HOLIDAY_MAX_YEAR} 年の範囲で入力してください。
        </Note>
      ) : (
        <>
          <ResultCard
            label={`${y}年（${yearWarekiLabel(y)}）`}
            big={<span class="big-num">祝日・休日 {list.length}日</span>}
            sub={`土日祝を除く営業日 ${fmtNum(biz)}日・3 連休以上 ${lw.length}回${upcoming && y === thisYear ? `・次の祝日は ${formatJa(upcoming.serial)} ${upcoming.name}` : ''}`}
            summary={summary}
            ics={{ events: list.map((h) => ({ title: h.name, serial: h.serial, uid: `${toSerial(y, 1, 1)}-${h.serial}@hizuke-holiday` })), name: `祝日${y}` }}
          >
            {isForecastYear(y) && <Note>春分の日・秋分の日は予測です（前年 2 月の官報で確定します）。</Note>}
            <div class="hol-cols">
              <table class="simple hol-table">
                <caption class="sr-only">{y}年の祝日・休日</caption>
                <tbody>
                  {list.map((h) => (
                    <tr key={h.serial} class={`hk-${h.kind} ${h.serial < today ? 'past' : ''}`}>
                      <th scope="row">
                        {fromSerial(h.serial).m}/{fromSerial(h.serial).d}
                        <span class={`wd wd-${weekday(h.serial)}`}>（{WEEKDAYS[weekday(h.serial)]}）</span>
                      </th>
                      <td>{h.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div>
                <h2 class="card-h">3 連休以上（土日祝）</h2>
                <ul class="lw-list">
                  {lw.map((r) => (
                    <li key={r.from}>
                      <b>{r.days}連休</b> {fromSerial(r.from).m}/{fromSerial(r.from).d}（{WEEKDAYS[weekday(r.from)]}）〜{fromSerial(r.to).m}/{fromSerial(r.to).d}（{WEEKDAYS[weekday(r.to)]}）
                    </li>
                  ))}
                </ul>
                <p class="small muted">
                  営業日の計算は <a href={`${base}eigyoubi/`}>営業日計算</a> へ。
                </p>
              </div>
            </div>
          </ResultCard>
          <section class="card" aria-labelledby="cal-h">
            <h2 id="cal-h" class="card-h">
              {y}年のカレンダー
            </h2>
            <div class="months">
              {Array.from({ length: 12 }, (_, i) => (
                <Month key={i} y={y} m={i + 1} today={today} monday={settings.weekStartMonday} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export const shukujitsu: ToolDef = {
  id: 'shukujitsu',
  defaults: (today, init) => ({ y: init?.y ?? String(fromSerial(today).y) }),
  View,
};
