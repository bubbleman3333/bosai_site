/**
 * 印刷面（1 枚の紙）。寸法はすべて mm。画面のプレビューと印刷で同じものを使う。
 * 色はテーマ（--k-*）から。画面がダークモードでも紙は白。
 */
import type { JSX } from 'preact';
type Css = Record<string, string | number>;
import { daysInMonth, fromSerial, toISO, toSerial, weekday } from '../lib/date.ts';
import { eventsOn, type CalEvent, type Member } from '../lib/events.ts';
import { holidayName, holidaysOfYear } from '../lib/holidays.ts';
import { kyureki, kyurekiLabel, rokuyou, sekki, warekiYear, weekNumber } from '../lib/koyomi.ts';
import { BINDING_MM, FONT_SCALE, HOLES, HOLE_X, deskCard, marginOf, monthWeeks, multiGrid, yearGrid, type PageSize, type PageSpec, type YM } from '../lib/layout.ts';
import type { Settings } from '../lib/settings.ts';
import { themeOf } from '../lib/themes.ts';

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
/** 白黒印刷のときの家族の記号 */
export const MARKS = ['●', '■', '▲', '◆', '★', '✚', '◎', '♦'];

export type SheetCtx = { s: Settings; size: PageSize; photo: string | null };

type Variant = 'mini' | 'full' | 'desk' | 'refill';

function dayClass(serial: number, s: Settings, inMonth: boolean): string {
  const wd = weekday(serial);
  const hol = s.show.holidays && holidayName(serial);
  const c = ['d'];
  if (!inMonth) c.push('out');
  if (hol || (wd === 0 && s.show.sunColor)) c.push('sun');
  else if (wd === 6 && s.show.satColor) c.push('sat');
  if (hol) c.push('hol');
  return c.join(' ');
}

function Chips({ events, members, mono, max }: { events: CalEvent[]; members: Member[]; mono: boolean; max: number }) {
  if (!events.length) return null;
  const shown = events.slice(0, max);
  return (
    <ul class="ev">
      {shown.map((e) => (
        <li key={e.id} style={{ '--c': members[e.member]?.color ?? '#333' } as Css}>
          {mono ? <span class="mk">{MARKS[e.member % MARKS.length]}</span> : null}
          {e.title}
        </li>
      ))}
      {events.length > max ? <li class="more">ほか {events.length - max} 件</li> : null}
    </ul>
  );
}

function MonthHead({ ym, s, variant }: { ym: YM; s: Settings; variant: Variant }) {
  if (variant === 'mini')
    return (
      <div class="mh mh-mini">
        <b>{ym.m}</b>
        <span>月</span>
        <small>{EN[ym.m - 1]}</small>
      </div>
    );
  return (
    <div class="mh">
      <b class="mh-num">{ym.m}</b>
      <span class="mh-en">{EN[ym.m - 1]}</span>
      <span class="mh-year">
        {ym.y}
        {s.show.wareki ? <small> {warekiYear(ym.y)}</small> : null}
      </span>
    </div>
  );
}

/** 1 か月のカレンダー */
export function Month({ ym, s, variant }: { ym: YM; s: Settings; variant: Variant }) {
  const fixed = variant === 'mini';
  const weeks = monthWeeks(ym.y, ym.m, s.weekStart, fixed);
  const order = Array.from({ length: 7 }, (_, i) => (i + s.weekStart) % 7);
  const big = variant === 'full';
  const showWk = s.show.weekNo;
  const maxEv = variant === 'full' ? 4 : variant === 'refill' ? 2 : variant === 'desk' ? 1 : 0;
  return (
    <section class={`month v-${variant}${showWk ? ' has-wk' : ''}`} aria-label={`${ym.y}年${ym.m}月`} style={{ '--rows': weeks.length } as Css}>
      <MonthHead ym={ym} s={s} variant={variant} />
      <div class="grid">
        {showWk ? <span class="wh wk-h">週</span> : null}
        {order.map((w) => (
          <span key={w} class={`wh${w === 0 ? ' sun' : w === 6 ? ' sat' : ''}`}>
            {WD[w]}
          </span>
        ))}
        {weeks.map((row) => [
          showWk ? (
            <span key={`w${row[0]}`} class="wk">
              {weekNumber(s.weekStart === 1 ? row[0] : row[6], s.weekStart === 1 ? 'iso' : 'simple', s.weekStart)}
            </span>
          ) : null,
          ...row.map((serial) => {
            const inMonth = fromSerial(serial).m === ym.m;
            if (!inMonth && !s.show.otherDays) return <span key={serial} class="d blank" />;
            const hol = s.show.holidays ? holidayName(serial) : null;
            const evs = inMonth && maxEv ? eventsOn(s.events, serial) : [];
            const ky = inMonth && s.show.kyureki && variant !== 'mini' ? kyureki(serial) : null;
            const sk = inMonth && s.show.sekki && variant !== 'mini' ? sekki(serial) : null;
            const rk = inMonth && s.show.rokuyou && variant !== 'mini' ? rokuyou(serial) : null;
            const hasEv = inMonth && variant === 'mini' && eventsOn(s.events, serial).length > 0;
            return (
              <span key={serial} class={dayClass(serial, s, inMonth) + (hasEv ? ' has-ev' : '')} data-date={toISO(serial)}>
                <span class="dn">{fromSerial(serial).d}</span>
                {inMonth && variant !== 'mini' ? (
                  <span class="meta">
                    {rk ? <span class="rk">{rk}</span> : null}
                    {ky ? <span class="ky">旧{kyurekiLabel(ky)}</span> : null}
                  </span>
                ) : null}
                {inMonth && (hol || sk) && variant !== 'mini' ? <span class="hn">{[hol, sk].filter(Boolean).join('・')}</span> : null}
                {evs.length ? <Chips events={evs} members={s.members} mono={s.mono} max={maxEv} /> : null}
              </span>
            );
          }),
        ])}
      </div>
      {big && s.memo === 'bottom' ? <div class="memo memo-b" aria-label="メモ欄"><span>MEMO</span></div> : null}
    </section>
  );
}

function holidayLine(months: YM[]): string {
  const set = new Set(months.map((m) => `${m.y}-${m.m}`));
  const years = [...new Set(months.map((m) => m.y))];
  return years
    .flatMap((y) => holidaysOfYear(y))
    .filter((h) => {
      const d = fromSerial(h.serial);
      return set.has(`${d.y}-${d.m}`);
    })
    .map((h) => {
      const d = fromSerial(h.serial);
      return `${d.m}/${d.d} ${h.name}`;
    })
    .join('　');
}

function Legend({ s }: { s: Settings }) {
  const used = new Set(s.events.filter((e) => e.title.trim()).map((e) => e.member));
  if (!used.size) return null;
  return (
    <ul class="legend">
      {s.members.map((m, i) =>
        used.has(i) ? (
          <li key={i} style={{ '--c': m.color } as Css}>
            {s.mono ? MARKS[i % MARKS.length] : <i />}
            {m.name}
          </li>
        ) : null,
      )}
    </ul>
  );
}

function titleOf(s: Settings, months: YM[]): string {
  if (s.title.trim()) return s.title.trim();
  const a = months[0];
  const b = months[months.length - 1];
  return a.y === b.y ? `${a.y}年 カレンダー` : `${a.y}年${a.m}月〜${b.y}年${b.m}月`;
}

function YearPage({ months, s }: { months: YM[]; s: Settings }) {
  const g = yearGrid(s.orient);
  const first = months[0];
  return (
    <div class="pg-year" style={{ '--cols': g.cols, '--rws': g.rows } as Css}>
      <header class="ph">
        <h2 class="ph-title">{titleOf(s, months)}</h2>
        {s.show.wareki ? <span class="ph-sub">{warekiYear(first.y)}</span> : null}
      </header>
      <div class="ygrid">
        {months.map((m) => (
          <Month key={`${m.y}-${m.m}`} ym={m} s={s} variant="mini" />
        ))}
      </div>
      <footer class="pf">
        {s.show.holidays ? <p class="hol-line">{holidayLine(months)}</p> : null}
        <Legend s={s} />
      </footer>
    </div>
  );
}

function MonthsPage({ months, s }: { months: YM[]; s: Settings }) {
  const single = months.length === 1;
  const g = multiGrid(Math.max(months.length, single ? 1 : s.layout === 'two' ? 2 : 3), s.orient);
  const side = single && s.memo === 'side';
  return (
    <div class={`pg-months${single ? ' single' : ''}${side ? ' with-side' : ''}`} style={{ '--cols': g.cols, '--rws': g.rows } as Css}>
      {s.title.trim() ? (
        <header class="ph ph-small">
          <h2 class="ph-title">{s.title.trim()}</h2>
        </header>
      ) : null}
      <div class="mgrid">
        {months.map((m) => (
          <Month key={`${m.y}-${m.m}`} ym={m} s={s} variant="full" />
        ))}
        {side ? <div class="memo memo-s" aria-label="メモ欄"><span>MEMO</span></div> : null}
      </div>
      <footer class="pf">
        <Legend s={s} />
      </footer>
    </div>
  );
}

function WeekPage({ start, s }: { start: number; s: Settings }) {
  const days = Array.from({ length: 7 }, (_, i) => start + i);
  const hours = Array.from({ length: s.hours.to - s.hours.from }, (_, i) => s.hours.from + i);
  const a = fromSerial(days[0]);
  const b = fromSerial(days[6]);
  const wk = weekNumber(s.weekStart === 1 ? start : start + 6, s.weekStart === 1 ? 'iso' : 'simple', s.weekStart);
  return (
    <div class="pg-week" style={{ '--hrs': hours.length } as Css}>
      <header class="ph ph-small">
        <h2 class="ph-title">
          {a.y}年{a.m}月{a.d}日〜{b.m}月{b.d}日
        </h2>
        <span class="ph-sub">
          {s.show.weekNo ? `第${wk}週` : ''}
          {s.show.wareki ? `　${warekiYear(a.y)}` : ''}
        </span>
      </header>
      <div class="wgrid">
        <span class="wcorner" />
        {days.map((d) => {
          const hol = s.show.holidays ? holidayName(d) : null;
          const rk = s.show.rokuyou ? rokuyou(d) : null;
          return (
            <span key={d} class={`wday ${dayClass(d, s, true)}`} data-date={toISO(d)}>
              <b>
                {fromSerial(d).m}/{fromSerial(d).d}
              </b>
              <span>（{WD[weekday(d)]}）</span>
              {rk ? <span class="rk">{rk}</span> : null}
              {hol ? <span class="hn">{hol}</span> : null}
            </span>
          );
        })}
        <span class="wlabel">終日</span>
        {days.map((d) => (
          <span key={`a${d}`} class="wall" data-date={toISO(d)}>
            <Chips events={eventsOn(s.events, d)} members={s.members} mono={s.mono} max={3} />
          </span>
        ))}
        {hours.map((h) => [
          <span key={`h${h}`} class="hr">{h}</span>,
          ...days.map((d) => <span key={`${d}-${h}`} class={`slot${weekday(d) === 0 || holidayName(d) ? ' off' : ''}`} />),
        ])}
      </div>
    </div>
  );
}

function DeskCard({ ym, s, flip }: { ym: YM | undefined; s: Settings; flip?: boolean }) {
  const card = deskCard(s.paper, s.orient);
  return (
    <div class={`desk-card${flip ? ' flip' : ''}`} style={{ width: `${card.w}mm`, height: `${card.h}mm` }}>
      {ym ? <Month ym={ym} s={s} variant="desk" /> : null}
    </div>
  );
}

function RefillPage({ ym, s, size }: { ym: YM; s: Settings; size: PageSize }) {
  const holes = HOLES[s.paper] ?? [];
  return (
    <div class="pg-refill" style={{ paddingLeft: `${BINDING_MM}mm` }}>
      {s.holes
        ? holes.map((y) => <span key={y} class="hole" style={{ left: `${HOLE_X}mm`, top: `${y}mm` }} aria-hidden="true" />)
        : null}
      <Month ym={ym} s={s} variant="refill" />
      <span class="cut" style={{ width: `${size.w}mm`, height: `${size.h}mm` }} aria-hidden="true" />
    </div>
  );
}

function Cover({ s, months, photo }: { s: Settings; months: YM[]; photo: string | null }) {
  const y = months[0].y;
  return (
    <div class="pg-cover">
      {photo ? <img class="cover-photo" src={photo} alt="" /> : <div class="cover-art" aria-hidden="true" />}
      <div class="cover-text">
        <b class="cover-year">{y}</b>
        <span class="cover-title">{s.title.trim() || 'CALENDAR'}</span>
        {s.show.wareki ? <span class="cover-sub">{warekiYear(y)}</span> : null}
      </div>
    </div>
  );
}

/** 1 枚の紙 */
export function Sheet({ spec, ctx, index }: { spec: PageSpec; ctx: SheetCtx; index: number }) {
  const { s, size } = ctx;
  const th = themeOf(s.theme, s.mono);
  const months = monthsOf(s);
  const style = {
    width: `${size.w}mm`,
    height: `${size.h}mm`,
    '--pad': spec.kind === 'desk' && s.fold ? '0mm' : spec.kind === 'refill' ? '4mm' : `${marginOf(s.paper)}mm`,
    '--fs': FONT_SCALE[s.font] * baseFont(s, size),
    '--k-accent': th.accent,
    '--k-head': th.head,
    '--k-line': th.line,
    '--k-sat': th.sat,
    '--k-sun': th.sun,
    '--k-satbg': th.satBg,
    '--k-sunbg': th.sunBg,
    '--k-ink': th.ink,
  } as Css;
  let body: JSX.Element;
  switch (spec.kind) {
    case 'cover':
      body = <Cover s={s} months={months} photo={ctx.photo} />;
      break;
    case 'year':
      body = <YearPage months={spec.months} s={s} />;
      break;
    case 'months':
      body = <MonthsPage months={spec.months} s={s} />;
      break;
    case 'week':
      body = <WeekPage start={spec.start} s={s} />;
      break;
    case 'desk':
      body = s.fold ? (
        <div class="desk-fold">
          <DeskCard ym={spec.months[1]} s={s} flip />
          <span class="fold-line" aria-hidden="true">
            <span>山折り</span>
          </span>
          <DeskCard ym={spec.months[0]} s={s} />
        </div>
      ) : (
        <DeskCard ym={spec.months[0]} s={s} />
      );
      break;
    case 'refill':
      body = <RefillPage ym={spec.month} s={s} size={size} />;
      break;
  }
  return (
    <div class={`sheet k-${spec.kind} lay-${s.layout}${s.mono ? ' mono' : ''}`} style={style} data-page={index + 1} data-kind={spec.kind}>
      {body}
    </div>
  );
}

/** 用紙の大きさから決める文字の基準（mm） */
function baseFont(s: Settings, size: PageSize): number {
  const short = Math.min(size.w, size.h);
  if (s.layout === 'desk') return s.fold ? 2.6 : Math.max(2, short / 38);
  if (s.layout === 'refill') return Math.max(1.6, short / 40);
  return Math.max(2.4, Math.min(5.2, short / 62));
}

export function monthsOf(s: Settings): YM[] {
  const out: YM[] = [];
  const n = s.layout === 'year' ? 12 : s.count;
  for (let i = 0; i < n; i++) {
    const t = s.startMonth - 1 + i;
    out.push({ y: s.year + Math.floor(t / 12), m: (t % 12) + 1 });
  }
  return out;
}

/** 期間の最初と最後の日（ICS の範囲など） */
export function rangeOf(s: Settings): { from: number; to: number } {
  const ms = monthsOf(s);
  const a = ms[0];
  const b = ms[ms.length - 1];
  return { from: toSerial(a.y, a.m, 1), to: toSerial(b.y, b.m, daysInMonth(b.y, b.m)) };
}
