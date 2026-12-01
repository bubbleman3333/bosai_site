import { useState } from 'preact/hooks';
import { addDays, isYmd, jpDate, todayYmd } from '../lib/dates.ts';
import { gestAt, maternityLeaveStart, monthOf, postnatalLeaveEnd, pregnancy, trimesterOf } from '../lib/pregnancy.ts';
import { Card, Empty, NumField, Result, Seg, Sources, fmt0 } from './ui.tsx';

type Mode = 'lmp' | 'due';

/** 妊娠週数・出産予定日（日付の計算だけ。入力は保存しない） */
export function PregTool({ mode: mode0, today: today0 }: { mode?: string; today?: string }) {
  const today = today0 ?? todayYmd();
  const [mode, setMode] = useState<Mode>(mode0 === 'due' ? 'due' : 'lmp');
  const [date, setDate] = useState('');
  const [cycle, setCycle] = useState<number | null>(28);
  const [on, setOn] = useState('');
  const [multiple, setMultiple] = useState(false);
  const r = isYmd(date) ? pregnancy({ mode, date, cycle: cycle ?? 28, today }) : null;
  const tooFar = r && (r.today.total < -1 || r.today.weeks > 44);
  const atOn = r && isYmd(on) ? gestAt(r.lmp, on) : null;

  return (
    <div class="tool">
      <Seg
        label="わかっている日付"
        name="preg-mode"
        value={mode}
        options={[
          { v: 'lmp', label: '最終月経開始日から' },
          { v: 'due', label: '出産予定日から' },
        ]}
        onChange={(v) => {
          setMode(v);
          setDate('');
        }}
      />
      <Card title={mode === 'lmp' ? '最終月経が始まった日' : '医療機関で伝えられた出産予定日'}>
        <div class="field">
          <label for="preg-date">{mode === 'lmp' ? '最終月経開始日' : '出産予定日'}</label>
          <input id="preg-date" type="date" value={date} onInput={(e) => setDate((e.target as HTMLInputElement).value)} data-testid="preg-date" />
        </div>
        {mode === 'lmp' && <NumField label="月経周期（ふだんの日数）" unit="日" value={cycle} onChange={setCycle} min={20} max={45} step={1} digits={0} testId="preg-cycle" hint="28 日と違う場合は、その差だけ予定日をずらします（目安）" />}
        <p class="small">入力した日付は端末にも保存しません。</p>
      </Card>
      <Result testId="preg-result">
        {!r ? (
          <Empty>日付を入れると、今日の妊娠週数と出産予定日を計算します。</Empty>
        ) : (
          <>
            {tooFar && <p class="inline-note">今日は計算上の妊娠期間（0〜44 週）の外です。日付を確かめてください。</p>}
            <div class="preg-top">
              <div class="big-result">
                <p class="big-label">今日（{jpDate(today)}）は</p>
                <p class="big-num" data-testid="preg-week">
                  {r.today.total < 0 ? '—' : `妊娠 ${r.today.weeks} 週 ${r.today.days} 日`}
                </p>
                {r.today.total >= 0 && (
                  <p class="sub">
                    妊娠 {r.month} か月・{r.trimester}
                  </p>
                )}
              </div>
              <div class="big-result">
                <p class="big-label">出産予定日（40 週 0 日）</p>
                <p class="big-num due" data-testid="preg-due">
                  {jpDate(r.due)}
                </p>
                <p class="sub">{r.daysLeft >= 0 ? `あと ${fmt0(r.daysLeft)} 日` : `予定日から ${fmt0(-r.daysLeft)} 日`}</p>
              </div>
            </div>
            <dl class="kv">
              {mode === 'lmp' && (
                <div>
                  <dt>ネーゲレ概算法（月 −3 / +9・日 +7）</dt>
                  <dd data-testid="preg-naegele">{jpDate(r.naegele)}</dd>
                </div>
              )}
              {mode === 'due' && (
                <div>
                  <dt>計算上の最終月経開始日（予定日 − 280 日）</dt>
                  <dd data-testid="preg-lmp">{jpDate(r.lmp)}</dd>
                </div>
              )}
              <div>
                <dt>正期産の期間（37 週 0 日〜41 週 6 日）</dt>
                <dd>
                  {jpDate(addDays(r.lmp, 259))}〜{jpDate(addDays(r.lmp, 293))}
                </dd>
              </div>
            </dl>
            <div class="table-wrap" tabIndex={0} role="region" aria-label="主な週数になる日">
              <table class="table" data-testid="preg-milestones">
                <caption>主な週数になる日</caption>
                <thead>
                  <tr>
                    <th scope="col">時期</th>
                    <th scope="col">日付</th>
                  </tr>
                </thead>
                <tbody>
                  {r.milestones
                    .filter((m) => m.key !== 'leave')
                    .map((m) => (
                      <tr key={m.key} class={m.date <= today && today < addDays(m.date, 7) ? 'is-current' : m.date < today ? 'is-past' : undefined}>
                        <th scope="row">{m.label}</th>
                        <td>{jpDate(m.date)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p class="small">このツールは日付の計算だけを行います。週数ごとの赤ちゃんの成長の目安は扱いません。医療機関から伝えられた予定日・週数を優先してください。</p>
          </>
        )}
      </Result>
      {r && (
        <Card title="産休の日付の目安">
          <label class="check">
            <input type="checkbox" checked={multiple} onChange={(e) => setMultiple((e.target as HTMLInputElement).checked)} />
            多胎妊娠（双子など）
          </label>
          <dl class="kv">
            <div>
              <dt>産前休業を請求できる日（予定日の {multiple ? '14' : '6'} 週間前）</dt>
              <dd data-testid="preg-leave">{jpDate(maternityLeaveStart(r.due, multiple))}から</dd>
            </div>
            <div>
              <dt>産後休業（予定日に生まれた場合、翌日から 8 週間）</dt>
              <dd>{jpDate(postnatalLeaveEnd(r.due))}まで</dd>
            </div>
          </dl>
          <p class="small">実際の手続きや日数の数え方、手当は、勤務先や健康保険の窓口で確認してください（要確認）。</p>
        </Card>
      )}
      {r && (
        <Card title="指定した日の週数">
          <div class="field">
            <label for="preg-on">日付</label>
            <input id="preg-on" type="date" value={on} onInput={(e) => setOn((e.target as HTMLInputElement).value)} />
          </div>
          {atOn && (
            <p class="food-out" aria-live="polite" data-testid="preg-on-result">
              {jpDate(on)}は{' '}
              {atOn.total < 0 ? <strong>妊娠期間の前です</strong> : <strong>妊娠 {atOn.weeks} 週 {atOn.days} 日（{monthOf(atOn.weeks)} か月・{trimesterOf(atOn.weeks)}）</strong>}
            </p>
          )}
        </Card>
      )}
      <Sources
        formulas={['妊娠週数 =（日付 − 最終月経開始日）÷ 7（商が週・余りが日）', '出産予定日 = 最終月経開始日 + 280 日（周期が 28 日と違う場合は差の日数だけずらす）', 'ネーゲレ概算法: 月 − 3（引けなければ + 9）、日 + 7', '妊娠月数 = 週数 ÷ 4 の商 + 1、初期 〜13 週 6 日・中期 14 週 0 日〜27 週 6 日・後期 28 週 0 日〜', '産前休業: 予定日を含めて 42 日（多胎 98 日）前から']}
        ids={['jsog', 'naegele', 'lsa']}
        notes={['産前休業の開始日の数え方は、勤務先・健康保険の窓口で確認してください。']}
      />
    </div>
  );
}
