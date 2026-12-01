import { fmtNum, formatJa, fromISO, fromSerial, toISO, toSerial, weekday, WEEKDAYS } from '../lib/date.ts';
import { ageSummary, schoolMilestones } from '../lib/age.ts';
import { DateField, QUICK_TODAY } from '../components/DateField.tsx';
import { Facts, Note, ResultCard } from '../components/ui.tsx';
import type { ToolDef, ToolProps } from './types.ts';

function View({ p, set, today, base }: ToolProps) {
  const birth = fromISO(p.birth);
  const on = fromISO(p.on) ?? today;
  const school = p.focus === 'school';
  let body = null;
  if (birth !== null && on >= birth) {
    const a = ageSummary(birth, on);
    const ymd = `${a.ymd.years}歳${a.ymd.months}か月${a.ymd.days}日`;
    const nb = a.nextBirthday;
    const onLabel = on === today ? '今日' : formatJa(on);
    const summary = `${formatJa(birth)}生まれ（${a.wareki?.text ?? ''}）: ${onLabel}時点で満${a.age}歳（数え年${a.kazoe}歳）・${a.grade.label}・干支 ${a.eto.label}・${a.zodiac}`;
    const ms = schoolMilestones(birth);
    body = (
      <>
        <ResultCard
          label={`${formatJa(birth)}生まれ・${onLabel}時点`}
          big={
            <>
              <span class="big-pre">満</span>
              <span class="big-num">{a.age}歳</span>
            </>
          }
          sub={
            <>
              数え年 {a.kazoe}歳・{ymd}
              {nb.days === 0 && <span class="today-badge">お誕生日おめでとうございます</span>}
            </>
          }
          summary={summary}
          peek={`満${a.age}歳（数え年${a.kazoe}歳）`}
          ics={{ events: [{ title: `誕生日（${nb.age}歳）`, serial: nb.serial, alarmDaysBefore: 1 }], name: 'birthday' }}
        >
          <Facts
            items={[
              ['学年', `${a.grade.label}${a.hayaumare ? '（早生まれ）' : ''}`],
              ['生年月日（和暦）', `${a.wareki?.text ?? '—'}（${WEEKDAYS[weekday(birth)]}曜日）`, a.wareki?.text ?? ''],
              ['次の誕生日', nb.days === 0 ? '今日' : `${formatJa(nb.serial)}・あと${fmtNum(nb.days)}日（${nb.age}歳）`],
              ['干支', `${a.eto.emoji} ${a.eto.label}・${a.eto.kanshi}（${a.eto.kanshiReading}）`],
              ['星座', a.zodiac],
              ['生まれてから', `${fmtNum(a.daysLived)}日（生まれた日を 1 日目とすると${fmtNum(a.daysLived + 1)}日目）`],
              (a.yaku.male || a.yaku.female) ? ['厄年（数え年）', [a.yaku.male && `男性 ${a.yaku.male}`, a.yaku.female && `女性 ${a.yaku.female}`].filter(Boolean).join('・')] : null,
              a.longevity.length > 0 && ['長寿のお祝い', a.longevity.map((l) => `${l.name}（${l.reading}）`).join('・')],
            ]}
          />
        </ResultCard>
        <section class={`card milestones ${school ? 'focus' : ''}`} aria-labelledby="ms-h">
          <h2 id="ms-h" class="card-h">入学・卒業の年（ストレートの場合）</h2>
          <table class="simple">
            <tbody>
              {ms.map((m) => (
                <tr key={m.label} class={m.y === fromSerial(today).y ? 'hl' : ''}>
                  <th scope="row">{m.label}</th>
                  <td>{m.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="small muted">
            学年早見表は <a href={`${base}gakunen/`}>学年早見表</a>、年ごとの一覧は <a href={`${base}nenrei-hayamihyou/`}>年齢早見表</a> へ。
          </p>
        </section>
      </>
    );
  }
  return (
    <div class="tool-grid">
      <div class="inputs card">
        <DateField label="生年月日" value={p.birth} onChange={(v) => set({ birth: v })} today={today} id="age-birth" hint="例: 1990/5/3・H2.5.3・平成2年5月3日" />
        <DateField label="いつの時点の年齢？（基準日）" value={p.on || toISO(today)} onChange={(v) => set({ on: v === toISO(today) ? '' : v })} today={today} quick={[QUICK_TODAY, { label: '今年の大みそか', get: (t) => toSerial(fromSerial(t).y, 12, 31) }, { label: '来年の 4/1', get: (t) => toSerial(fromSerial(t).y + 1, 4, 1) }]} id="age-on" />
      </div>
      <div class="output">
        {body ??
          (birth !== null && on < birth ? (
            <Note tone="warn">基準日が生年月日より前です。</Note>
          ) : (
            <section class="result tone-muted" data-testid="result">
              <p class="result-label">年齢・学年・干支・星座</p>
              <p class="result-empty">生年月日を入力すると、満年齢・数え年・学年（早生まれ）・干支・星座・次の誕生日まであと何日かが表示されます。</p>
            </section>
          ))}
      </div>
    </div>
  );
}

export const nenrei: ToolDef = {
  id: 'nenrei',
  defaults: (_today, init) => ({ birth: '', on: init?.on ?? '', focus: init?.focus ?? '' }),
  View,
};
