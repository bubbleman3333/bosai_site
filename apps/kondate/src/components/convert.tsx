import { useMemo, useState } from 'preact/hooks';
import { FOODS, GROUPS, foodById, gramsPer, searchFoods } from '../data/foods.ts';
import { OVEN_GUIDE, OVEN_NOTE, RENJI_GUIDE, RENJI_NOTE } from '../data/guides.ts';
import { cToF, fToC, fromGrams, gasFromElectric, gramsToHousehold, mmss, moldRatio, ratioText, roundText, scaleLines, toGrams, wattSeconds, type Shape, type SpoonUnit } from '../core/units.ts';
import { useApp } from './ctx.ts';
import { Seg, Stepper } from './ui.tsx';

export type ConvMode = 'spoon' | 'people' | 'mold' | 'watt' | 'oven';
const MODES: { id: ConvMode; label: string }[] = [
  { id: 'spoon', label: 'スプーン' },
  { id: 'people', label: '人数' },
  { id: 'mold', label: '型' },
  { id: 'watt', label: 'レンジ' },
  { id: 'oven', label: 'オーブン' },
];

export function ConvertView(props: { mode: ConvMode; onMode: (m: ConvMode) => void; food?: string }) {
  return (
    <section aria-labelledby="conv-h" class="panel">
      <h2 id="conv-h" class="panel-h">
        分量の換算
      </h2>
      <Seg label="換算の種類" value={props.mode} options={MODES} onChange={props.onMode} testid="conv-mode" />
      {props.mode === 'spoon' && <SpoonConv food={props.food} />}
      {props.mode === 'people' && <PeopleConv />}
      {props.mode === 'mold' && <MoldConv />}
      {props.mode === 'watt' && <WattConv />}
      {props.mode === 'oven' && <OvenConv />}
    </section>
  );
}

type InUnit = SpoonUnit | 'g';
const UNIT_LABEL: Record<InUnit, string> = { tbsp: '大さじ', tsp: '小さじ', cup: 'カップ', g: 'g' };

function num(v: string): number {
  const t = v.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).trim();
  const m = t.match(/^(\d+)\s*(?:と|\s)\s*(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  const f = t.match(/^(\d+)\/(\d+)$/);
  if (f) return Number(f[1]) / Number(f[2]);
  return t === '' ? NaN : Number(t);
}

function SpoonConv(props: { food?: string }) {
  const { store, set } = useApp();
  const [foodId, setFoodId] = useState(props.food && foodById(props.food) ? props.food : store.settings.foodId);
  const [q, setQ] = useState('');
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<InUnit>('tbsp');
  const food = foodById(foodId) ?? FOODS[0];
  const list = useMemo(() => searchFoods(q), [q]);
  const n = num(amount);
  const ok = Number.isFinite(n) && n >= 0;
  const g = ok ? (unit === 'g' ? n : toGrams(food, unit, n)) : NaN;
  const pick = (id: string) => {
    setFoodId(id);
    set((s) => ({ ...s, settings: { ...s.settings, foodId: id } }));
  };
  const quick: [string, number][] = [
    ['小さじ1/4', gramsPer(food, 'tsp') / 4],
    ['小さじ1/2', gramsPer(food, 'tsp') / 2],
    ['小さじ1', gramsPer(food, 'tsp')],
    ['大さじ1/2', gramsPer(food, 'tbsp') / 2],
    ['大さじ1', gramsPer(food, 'tbsp')],
    ['大さじ2', gramsPer(food, 'tbsp') * 2],
    ['大さじ3', gramsPer(food, 'tbsp') * 3],
    ['カップ1/2', gramsPer(food, 'cup') / 2],
    ['カップ1', gramsPer(food, 'cup')],
  ];
  return (
    <div class="conv">
      <div class="field-row">
        <div class="field grow">
          <label for="food-q">食品をさがす</label>
          <input id="food-q" type="search" placeholder="例: さとう・こむぎこ・マヨ" value={q} onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field grow">
          <label for="food-select">食品（{FOODS.length} 種類）</label>
          <select id="food-select" data-testid="food-select" value={food.id} onChange={(e) => pick((e.currentTarget as HTMLSelectElement).value)}>
            {GROUPS.map((gr) => {
              const fs = list.filter((f) => f.group === gr.id);
              return fs.length ? (
                <optgroup label={gr.name} key={gr.id}>
                  {fs.map((f) => (
                    <option value={f.id} key={f.id}>
                      {f.name}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
            {!list.some((f) => f.id === food.id) && <option value={food.id}>{food.name}</option>}
          </select>
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label for="conv-amount">量</label>
          <input id="conv-amount" data-testid="conv-amount" inputMode="decimal" value={amount} onInput={(e) => setAmount((e.currentTarget as HTMLInputElement).value)} aria-describedby="conv-hint" />
        </div>
        <div class="field">
          <span class="label" id="conv-unit-l">
            単位
          </span>
          <Seg label="単位" value={unit} options={(['tbsp', 'tsp', 'cup', 'g'] as InUnit[]).map((u) => ({ id: u, label: UNIT_LABEL[u] }))} onChange={setUnit} testid="conv-unit" />
        </div>
      </div>
      <p class="hint" id="conv-hint">
        「1と1/2」「1/2」「0.5」のように入れられます。
      </p>
      <div class="result" aria-live="polite" data-testid="conv-result">
        {ok ? (
          <>
            <p class="result-main">
              <span class="result-from">
                {food.name} {unit === 'g' ? `${roundText(n)}g` : `${UNIT_LABEL[unit]}${amount}`}
              </span>
              <span class="result-eq">＝</span>
              {unit === 'g' ? (
                <strong data-testid="conv-result-main">{gramsToHousehold(food, g)}</strong>
              ) : (
                <strong data-testid="conv-result-main">約 {roundText(g)} g</strong>
              )}
            </p>
            <dl class="result-grid">
              <div>
                <dt>グラム</dt>
                <dd data-testid="conv-g">{roundText(g)} g</dd>
              </div>
              <div>
                <dt>大さじ</dt>
                <dd>{roundText(fromGrams(food, 'tbsp', g))} 杯</dd>
              </div>
              <div>
                <dt>小さじ</dt>
                <dd>{roundText(fromGrams(food, 'tsp', g))} 杯</dd>
              </div>
              <div>
                <dt>カップ</dt>
                <dd>{roundText(fromGrams(food, 'cup', g))} 杯</dd>
              </div>
              <div class="wide">
                <dt>家庭の計量で</dt>
                <dd data-testid="conv-household">{gramsToHousehold(food, g)}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p class="result-main muted">量を数字で入れてください。</p>
        )}
        {food.note && <p class="food-note">{food.note}</p>}
      </div>
      <div class="quick-wrap" role="region" aria-labelledby="food-quick-cap" tabindex={0}>
        <table class="quick">
          <caption id="food-quick-cap">{food.name}の重さの目安</caption>
          <thead>
            <tr>
              <th scope="col">量</th>
              <th scope="col">重さ</th>
            </tr>
          </thead>
          <tbody>
            {quick.map(([label, w]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{roundText(w)} g</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="note">数値は家庭で量ったときの一般的な目安を、このツールのために独自にまとめたものです。商品・詰め方・湿り気で変わります。大さじ 15 mL・小さじ 5 mL・カップ 200 mL で、すりきりで量ったときの値です。</p>
    </div>
  );
}

const SAMPLE = '豚ロース薄切り肉 200g\n玉ねぎ 1/2個\nしょうゆ 大さじ1と1/2\nみりん 大さじ1\n砂糖 小さじ1\nしょうが 1かけ\n塩 少々';

function PeopleConv() {
  const { recipes } = useApp();
  const [from, setFrom] = useState(2);
  const [to, setTo] = useState(5);
  const [text, setText] = useState(SAMPLE);
  const rows = useMemo(() => scaleLines(text, from, to), [text, from, to]);
  const loadRecipe = (id: string) => {
    const r = recipes.find((x) => x.id === id);
    if (!r) return;
    setFrom(r.serves);
    setText(r.ings.map(([n, a]) => `${n} ${a}`).join('\n'));
  };
  return (
    <div class="conv">
      <div class="field-row">
        <Stepper id="people-from" label="元のレシピ" value={from} min={1} max={20} unit="人分" onChange={setFrom} />
        <span class="arrow" aria-hidden="true">
          →
        </span>
        <Stepper id="people-to" label="作りたい量" value={to} min={1} max={30} unit="人分" onChange={setTo} />
      </div>
      <p class="ratio" data-testid="people-ratio">
        材料を <strong>×{ratioText(to / from)}</strong> 倍にします
      </p>
      <div class="field">
        <label for="people-recipe">レシピから読みこむ（任意）</label>
        <select id="people-recipe" onChange={(e) => loadRecipe((e.currentTarget as HTMLSelectElement).value)} value="">
          <option value="">選んでください</option>
          {recipes.map((r) => (
            <option value={r.id} key={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </div>
      <div class="field">
        <label for="people-input">材料（1 行に 1 つ。「名前 分量」）</label>
        <textarea id="people-input" data-testid="people-input" rows={6} value={text} onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)} />
      </div>
      <div class="quick-wrap" role="region" aria-labelledby="people-cap" tabindex={0}>
        <table class="quick scale" data-testid="people-out">
          <caption id="people-cap">
            {from} 人分 → {to} 人分
          </caption>
          <thead>
            <tr>
              <th scope="col">材料</th>
              <th scope="col">{from} 人分</th>
              <th scope="col">{to} 人分</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{r.name}</th>
                <td>{r.before || '—'}</td>
                <td>
                  <strong>{r.after || '—'}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="note">大さじ・小さじ・カップは「大さじ1と小さじ1/2」のように、家庭の計量スプーンで量れる形（小さじ 1/4 きざみ）にします。塩・こしょう・しょうゆなどの調味料は、量を増やすとき控えめにして味を見ながら足すと失敗しにくくなります。</p>
    </div>
  );
}

const SHAPES: { id: Shape; label: string }[] = [
  { id: 'round', label: '丸型' },
  { id: 'square', label: '角型' },
  { id: 'rect', label: '長方形' },
];

function MoldSide(props: { id: string; title: string; shape: Shape; a: number; b: number; onShape: (s: Shape) => void; onA: (v: number) => void; onB: (v: number) => void }) {
  return (
    <fieldset class="mold-side">
      <legend>{props.title}</legend>
      <Seg label={`${props.title}の形`} value={props.shape} options={SHAPES} onChange={props.onShape} />
      <div class="field-row">
        <div class="field">
          <label for={`${props.id}-a`}>{props.shape === 'round' ? '直径' : props.shape === 'square' ? '一辺' : '縦'}（cm）</label>
          <input id={`${props.id}-a`} type="number" inputMode="decimal" min={1} max={60} value={props.a} onInput={(e) => props.onA(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
        {props.shape === 'rect' && (
          <div class="field">
            <label for={`${props.id}-b`}>横（cm）</label>
            <input id={`${props.id}-b`} type="number" inputMode="decimal" min={1} max={60} value={props.b} onInput={(e) => props.onB(Number((e.currentTarget as HTMLInputElement).value))} />
          </div>
        )}
      </div>
    </fieldset>
  );
}

function MoldConv() {
  const [fs, setFs] = useState<Shape>('round');
  const [fa, setFa] = useState(18);
  const [fb, setFb] = useState(18);
  const [ts, setTs] = useState<Shape>('round');
  const [ta, setTa] = useState(21);
  const [tb, setTb] = useState(21);
  const [text, setText] = useState('卵 3個\n砂糖 90g\n薄力粉 90g\nバター 20g\n牛乳 大さじ1');
  const ok = fa > 0 && ta > 0 && (fs !== 'rect' || fb > 0) && (ts !== 'rect' || tb > 0);
  const ratio = ok ? moldRatio({ shape: fs, a: fa, b: fb }, { shape: ts, a: ta, b: tb }) : NaN;
  const rows = ok ? scaleLines(text, 1, ratio) : [];
  return (
    <div class="conv">
      <div class="mold">
        <MoldSide id="mold-from" title="レシピの型" shape={fs} a={fa} b={fb} onShape={setFs} onA={setFa} onB={setFb} />
        <MoldSide id="mold-to" title="使う型" shape={ts} a={ta} b={tb} onShape={setTs} onA={setTa} onB={setTb} />
      </div>
      <p class="ratio" aria-live="polite" data-testid="mold-ratio">
        {ok ? (
          <>
            材料を <strong>×{ratioText(ratio)}</strong> 倍に（面積の比。高さは同じとして）
          </>
        ) : (
          '大きさを入れてください'
        )}
      </p>
      <div class="field">
        <label for="mold-input">材料（任意。1 行に 1 つ）</label>
        <textarea id="mold-input" rows={5} value={text} onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)} />
      </div>
      {rows.length > 0 && (
        <ul class="scaled" data-testid="mold-out">
          {rows.map((r, i) => (
            <li key={i}>
              <span>{r.name}</span>
              <span>
                {r.before} → <strong>{r.after}</strong>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div class="quick-wrap" role="region" aria-labelledby="mold-cap" tabindex={0}>
        <table class="quick">
          <caption id="mold-cap">丸型の大きさと材料の倍率（18cm を 1 とする）</caption>
          <thead>
            <tr>
              <th scope="col">直径</th>
              <th scope="col">倍率</th>
            </tr>
          </thead>
          <tbody>
            {[12, 15, 18, 21, 24].map((d) => (
              <tr key={d}>
                <th scope="row">{d}cm</th>
                <td>×{ratioText(moldRatio({ shape: 'round', a: 18 }, { shape: 'round', a: d }))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="note">卵は「2と1/2個」のように半端になったら、溶いてから量（1 個 約 50g）で合わせると作りやすくなります。型が深さも違うときや、焼き時間は目安どおりにならないので、竹串を刺して確かめてください。</p>
    </div>
  );
}

const WATTS = [500, 600, 700, 800, 1000];

function WattConv() {
  const [from, setFrom] = useState(500);
  const [min, setMin] = useState(2);
  const [sec, setSec] = useState(0);
  const total = Math.max(0, (Number(min) || 0) * 60 + (Number(sec) || 0));
  return (
    <div class="conv">
      <div class="field-row">
        <div class="field">
          <label for="watt-from">レシピ・表示のワット数</label>
          <select id="watt-from" value={from} onChange={(e) => setFrom(Number((e.currentTarget as HTMLSelectElement).value))}>
            {WATTS.map((w) => (
              <option value={w} key={w}>
                {w}W
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="watt-min">分</label>
          <input id="watt-min" type="number" inputMode="numeric" min={0} max={60} value={min} onInput={(e) => setMin(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
        <div class="field">
          <label for="watt-sec">秒</label>
          <input id="watt-sec" type="number" inputMode="numeric" min={0} max={59} step={10} value={sec} onInput={(e) => setSec(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
      </div>
      <ul class="watt-list" aria-live="polite" data-testid="watt-out">
        {WATTS.map((w) => (
          <li key={w} class={w === from ? 'is-from' : ''}>
            <span class="watt">{w}W</span>
            <strong>{total ? mmss(wattSeconds(total, from, w)) : '—'}</strong>
          </li>
        ))}
      </ul>
      <p class="note">時間 × 元のワット数 ÷ 使うワット数 で計算し、10 秒きざみ（1 分未満は 5 秒）に丸めています。{RENJI_NOTE}</p>
      <div class="quick-wrap" role="region" aria-labelledby="renji-cap" tabindex={0}>
        <table class="quick">
          <caption id="renji-cap">よく温める物の目安</caption>
          <thead>
            <tr>
              <th scope="col">物</th>
              <th scope="col">500W</th>
              <th scope="col">600W</th>
              <th scope="col">700W</th>
            </tr>
          </thead>
          <tbody>
            {RENJI_GUIDE.map((r) => (
              <tr key={r.item}>
                <th scope="row">{r.item}</th>
                <td>{mmss(wattSeconds(r.sec600, 600, 500))}</td>
                <td>{mmss(r.sec600)}</td>
                <td>{mmss(wattSeconds(r.sec600, 600, 700))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OvenConv() {
  const [c, setC] = useState(180);
  const [f, setF] = useState(350);
  const gas = gasFromElectric(c);
  return (
    <div class="conv">
      <div class="field-row">
        <div class="field">
          <label for="oven-c">電気オーブンのレシピの温度（℃）</label>
          <input id="oven-c" type="number" inputMode="numeric" min={50} max={300} step={10} value={c} onInput={(e) => setC(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
      </div>
      <p class="ratio" aria-live="polite" data-testid="oven-gas">
        ガスオーブンなら <strong>{c > 0 ? `${gas.low}〜${gas.high}℃` : '—'}</strong> が目安
      </p>
      <div class="field-row">
        <div class="field">
          <label for="oven-f">海外のレシピの温度（℉）</label>
          <input id="oven-f" type="number" inputMode="numeric" min={100} max={600} step={25} value={f} onInput={(e) => setF(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
        <p class="ratio" aria-live="polite" data-testid="oven-c-out">
          ＝ <strong>{Math.round(fToC(f))}℃</strong>（{c}℃ ＝ {Math.round(cToF(c))}℉）
        </p>
      </div>
      <div class="quick-wrap" role="region" aria-labelledby="oven-cap" tabindex={0}>
        <table class="quick">
          <caption id="oven-cap">温度と時間の一般的な目安（電気オーブン・予熱あり）</caption>
          <thead>
            <tr>
              <th scope="col">料理</th>
              <th scope="col">温度</th>
              <th scope="col">時間</th>
            </tr>
          </thead>
          <tbody>
            {OVEN_GUIDE.map((r) => (
              <tr key={r.item}>
                <th scope="row">{r.item}</th>
                <td>{r.temp}</td>
                <td>{r.time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="note">{OVEN_NOTE}</p>
    </div>
  );
}

