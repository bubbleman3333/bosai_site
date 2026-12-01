import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { ageTable, humanAge, KIND_LABEL, kindOf, SIZE_HINT, STAGE_NOTE, STAGE_START, stageLabel, stageOf, type DogSize, type Species } from '../core/age.ts';
import { ageText, isDate, monthsBetween } from '../core/date.ts';
import { AppCtx } from './ctx.ts';
import { Section, Segmented } from './ui.tsx';

export function AgeView() {
  const { pet, today, init } = useContext(AppCtx);
  const fromPet = !!pet && (!init.sp || init.sp === pet.species);
  const [sp, setSp] = useState<Species>(fromPet ? pet!.species : init.sp === 'cat' ? 'cat' : 'dog');
  const [size, setSize] = useState<DogSize>(fromPet && pet ? pet.size : (['small', 'medium', 'large', 'giant'].includes(init.size) ? init.size : 'small') as DogSize);
  const [mode, setMode] = useState<'age' | 'birthday'>(fromPet && pet?.birthday ? 'birthday' : 'age');
  const [years, setYears] = useState(fromPet ? 0 : 3);
  const [months, setMonths] = useState(0);
  const [bd, setBd] = useState(fromPet && pet ? pet.birthday : '');

  // ペットを切り替えたら、そのペットで計算し直す
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (!pet) return;
    setSp(pet.species);
    setSize(pet.size);
    if (pet.birthday) {
      setMode('birthday');
      setBd(pet.birthday);
    }
  }, [pet?.id]);

  const kind = kindOf(sp, size);
  const total = mode === 'birthday' ? (isDate(bd) && bd <= today ? monthsBetween(bd, today) : null) : Math.max(0, Math.floor(years || 0)) * 12 + Math.min(11, Math.max(0, Math.floor(months || 0)));
  const human = total === null ? null : humanAge(kind, total);
  const stage = total === null ? null : stageOf(kind, total);
  const seniorIn = total === null ? 0 : STAGE_START[kind].senior - total;
  const rowYears = total === null ? -1 : Math.floor(total / 12);
  const table = ageTable(20);

  return (
    <>
      <Section id="age-calc" title="年齢を人間に換算">
        <Segmented<Species> name="age-sp" label="種類" value={sp} onChange={setSp} options={[{ value: 'dog', label: '🐕 犬' }, { value: 'cat', label: '🐈 猫' }]} testid="age-sp" />
        {sp === 'dog' && (
          <>
            <Segmented<DogSize>
              name="age-size"
              label="体の大きさ"
              value={size}
              onChange={setSize}
              testid="age-size"
              options={(['small', 'medium', 'large', 'giant'] as DogSize[]).map((k) => ({ value: k, label: KIND_LABEL[k].replace('犬', '') }))}
            />
            <p class="hint">{SIZE_HINT[size]}</p>
          </>
        )}
        <Segmented<'age' | 'birthday'> name="age-mode" label="入れ方" value={mode} onChange={setMode} options={[{ value: 'age', label: '年齢で' }, { value: 'birthday', label: '誕生日で' }]} />
        {mode === 'age' ? (
          <div class="row2">
            <div class="field">
              <label for="age-y">年齢（歳）</label>
              <input id="age-y" data-testid="age-years" type="number" inputMode="numeric" min="0" max="30" value={years} onInput={(e) => setYears(parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0)} />
            </div>
            <div class="field">
              <label for="age-m">と（か月）</label>
              <input id="age-m" data-testid="age-months" type="number" inputMode="numeric" min="0" max="11" value={months} onInput={(e) => setMonths(parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0)} />
            </div>
          </div>
        ) : (
          <div class="field">
            <label for="age-bd">誕生日</label>
            <input id="age-bd" data-testid="age-bd" type="date" max={today} value={bd} onInput={(e) => setBd((e.currentTarget as HTMLInputElement).value)} />
          </div>
        )}
        <div class="result" aria-live="polite" data-testid="age-result">
          {human === null ? (
            <p class="muted">誕生日を入れてください。</p>
          ) : (
            <>
              <p class="result-main">
                {KIND_LABEL[kind]}の {ageText(total!)} は、人間でいうと <b class="big">約{human}歳</b>
              </p>
              <p>
                ライフステージ: <b data-testid="age-stage">{stageLabel(kind, stage!)}</b>
                {seniorIn > 0 && stage === 'adult' ? `（シニア期まであと約 ${Math.ceil(seniorIn / 12)} 年）` : ''}
              </p>
              <p class="muted small">{STAGE_NOTE[stage!]}</p>
            </>
          )}
        </div>
        <p class="note">よく知られている換算表の考え方にもとづく目安です。犬種・個体差で変わります。体調の変化は獣医師に相談してください。</p>
      </Section>

      <Section id="stage" title="ライフステージの目安" desc="子ども期の終わり・シニア期・ハイシニア期の始まり（目安）">
        <div class="table-wrap" role="region" aria-labelledby="stage-h" tabindex={0}>
          <table class="tbl">
            <thead>
              <tr>
                <th scope="col">区分</th>
                <th scope="col">子ども期</th>
                <th scope="col">シニア</th>
                <th scope="col">ハイシニア</th>
              </tr>
            </thead>
            <tbody>
              {(['small', 'medium', 'large', 'giant', 'cat'] as const).map((k) => (
                <tr key={k} class={k === kind ? 'hl' : ''}>
                  <th scope="row">{KIND_LABEL[k]}</th>
                  <td>〜{STAGE_START[k].adult % 12 ? `${STAGE_START[k].adult}か月` : `${STAGE_START[k].adult / 12}歳`}</td>
                  <td>{STAGE_START[k].senior / 12}歳〜</td>
                  <td>{STAGE_START[k].highSenior / 12}歳〜</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="age-table" title="早見表（1〜20 歳）">
        <div class="table-wrap" role="region" aria-labelledby="age-table-h" tabindex={0}>
          <table class="tbl" data-testid="age-table">
            <thead>
              <tr>
                <th scope="col">年齢</th>
                {(['small', 'medium', 'large', 'giant', 'cat'] as const).map((k) => (
                  <th scope="col" key={k} class={k === kind ? 'hl' : ''}>
                    {KIND_LABEL[k]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={r.years} class={r.years === rowYears ? 'hl' : ''} aria-current={r.years === rowYears ? 'true' : undefined}>
                  <th scope="row">{r.years}歳</th>
                  <td>{r.small}</td>
                  <td>{r.medium}</td>
                  <td>{r.large}</td>
                  <td>{r.giant}</td>
                  <td>{r.cat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="hint">数字は人間に換算した年齢（歳）。1 歳までは {humanAge(kind, 6)} 歳（6 か月）のように月齢で育ちます。</p>
      </Section>
    </>
  );
}
