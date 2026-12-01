import { useState } from 'preact/hooks';
import { SLEEP_GUIDE, bedtimes, durationText, parseHhmm, sleepDuration, wakeTimes } from '../lib/daily.ts';
import { Card, Disclaimer, Empty, Result, Seg, Sources } from './ui.tsx';

type Mode = 'wake' | 'bed' | 'length';

export function SleepTool({ now }: { now?: Date }) {
  const [mode, setMode] = useState<Mode>('wake');
  const [wake, setWake] = useState('06:30');
  const [bed, setBed] = useState(() => {
    const d = now ?? new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [latency, setLatency] = useState('15');
  const [s1, setS1] = useState('23:30');
  const [s2, setS2] = useState('06:30');
  const lat = Number(latency);
  const w = parseHhmm(wake);
  const b = parseHhmm(bed);
  const l1 = parseHhmm(s1);
  const l2 = parseHhmm(s2);

  return (
    <div class="tool">
      <Seg
        label="計算すること"
        name="sleep-mode"
        value={mode}
        options={[
          { v: 'wake', label: '起きる時刻から' },
          { v: 'bed', label: '寝る時刻から' },
          { v: 'length', label: '睡眠時間' },
        ]}
        onChange={setMode}
        hideLabel
      />
      {mode !== 'length' && (
        <Card title={mode === 'wake' ? '起きたい時刻' : '寝床に入る時刻'}>
          <div class="field">
            <label for="sleep-time">{mode === 'wake' ? '起きる時刻' : '寝床に入る時刻'}</label>
            <input id="sleep-time" type="time" value={mode === 'wake' ? wake : bed} onInput={(e) => (mode === 'wake' ? setWake : setBed)((e.target as HTMLInputElement).value)} data-testid="sleep-time" />
          </div>
          <div class="field">
            <label for="sleep-lat">寝つくまでの時間</label>
            <select id="sleep-lat" value={latency} onChange={(e) => setLatency((e.target as HTMLSelectElement).value)}>
              {[0, 5, 10, 15, 20, 30].map((m) => (
                <option value={m} key={m}>
                  {m} 分
                </option>
              ))}
            </select>
          </div>
        </Card>
      )}
      {mode === 'length' && (
        <Card title="寝た時刻と起きた時刻">
          <div class="profile-grid">
            <div class="field">
              <label for="sleep-s1">寝た時刻</label>
              <input id="sleep-s1" type="time" value={s1} onInput={(e) => setS1((e.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label for="sleep-s2">起きた時刻</label>
              <input id="sleep-s2" type="time" value={s2} onInput={(e) => setS2((e.target as HTMLInputElement).value)} />
            </div>
          </div>
        </Card>
      )}
      <Result testId="sleep-result">
        {mode === 'wake' &&
          (w === null ? (
            <Empty>起きる時刻を入れてください。</Empty>
          ) : (
            <>
              <p class="big-label">{wake} に起きるなら、寝床に入る時刻の目安</p>
              <ul class="times" data-testid="sleep-bedtimes">
                {bedtimes(w, lat).map((o) => (
                  <li key={o.cycles} class={o.cycles === 5 ? 'is-rec' : undefined}>
                    <strong>{o.time}</strong>
                    <span>
                      睡眠 {durationText(o.sleepMin)}（90 分 × {o.cycles}）
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ))}
        {mode === 'bed' &&
          (b === null ? (
            <Empty>寝床に入る時刻を入れてください。</Empty>
          ) : (
            <>
              <p class="big-label">{bed} に寝床に入るなら、起きる時刻の目安</p>
              <ul class="times" data-testid="sleep-waketimes">
                {wakeTimes(b, lat).map((o) => (
                  <li key={o.cycles} class={o.cycles === 5 ? 'is-rec' : undefined}>
                    <strong>{o.time}</strong>
                    <span>
                      睡眠 {durationText(o.sleepMin)}（90 分 × {o.cycles}）
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ))}
        {mode === 'length' &&
          (l1 === null || l2 === null ? (
            <Empty>寝た時刻と起きた時刻を入れてください。</Empty>
          ) : (
            <div class="big-result">
              <p class="big-label">睡眠時間</p>
              <p class="big-num" data-testid="sleep-length">
                {durationText(sleepDuration(l1, l2))}
              </p>
              <p class="sub">{sleepDuration(l1, l2) < 360 ? '成人の目安（6 時間以上）より短めです' : '成人の目安（6 時間以上）を満たしています'}</p>
            </div>
          ))}
        <Disclaimer>90 分周期は個人差の大きい目安です。眠れない状態や日中の強い眠気が続くときは医師に相談してください。</Disclaimer>
      </Result>
      <Card title="年代別の睡眠時間の目安">
        <dl class="kv">
          {SLEEP_GUIDE.map((g) => (
            <div key={g.label}>
              <dt>{g.label}</dt>
              <dd>{g.text}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Sources formulas={['寝床に入る時刻 = 起きる時刻 − 90 分 × 周期 − 寝つくまでの時間', '起きる時刻 = 寝床に入る時刻 + 寝つくまでの時間 + 90 分 × 周期', '睡眠時間 = 起きた時刻 − 寝た時刻']} ids={['sleep']} />
    </div>
  );
}
