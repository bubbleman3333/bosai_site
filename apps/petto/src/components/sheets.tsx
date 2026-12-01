/** 印刷用のシート（迷子のチラシ・預けるときの申し送り）。A4 縦 1 枚。印刷のときは #print-root にだけ描く */
import { render, type ComponentChildren } from 'preact';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { KIND_LABEL } from '../core/age.ts';
import { jaDate } from '../core/date.ts';
import { factorById, foodPlan } from '../core/food.ts';
import { CARE_LABEL, nextDue, sortWeights } from '../core/records.ts';
import type { Pet, Store } from '../core/types.ts';
import { AppCtx } from './ctx.ts';
import { petAge } from './home.tsx';
import { Avatar, fmtNum, Section } from './ui.tsx';

type Kind = 'flyer' | 'sheet';

const sexText = (p: Pet) => (p.sex === 'male' ? 'オス' : p.sex === 'female' ? 'メス' : '');

function Flyer(props: { pet: Pet; today: string; kg?: number }) {
  const p = props.pet;
  const n = p.notes ?? {};
  const age = petAge(p, props.today);
  const facts: [string, string][] = [
    ['種類', [p.species === 'cat' ? '猫' : '犬', p.breed].filter(Boolean).join('・')],
    ['毛の色・模様', p.color],
    ['性別・年齢', [sexText(p), age ? `${age.text}${p.birthdayGuess ? '（推定）' : ''}` : ''].filter(Boolean).join('・')],
    ['大きさ', [p.species === 'dog' ? KIND_LABEL[p.size] : '', props.kg ? `約${fmtNum(props.kg, 1)}kg` : ''].filter(Boolean).join('・')],
    ['首輪・服', n.collar ?? ''],
    ['特徴', n.feature ?? ''],
    ['性格', n.temper ?? ''],
  ];
  return (
    <article class="sheet flyer" data-sheet="flyer">
      <p class="fl-head">{p.species === 'cat' ? '迷い猫' : '迷い犬'}をさがしています</p>
      <div class="fl-photo">{p.photo ? <img src={p.photo} alt={`${p.name}の写真`} /> : <Avatar pet={p} size={260} />}</div>
      <p class="fl-name">
        なまえ: <b>{p.name}</b>
      </p>
      <dl class="fl-facts">
        {facts
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <div class="fl-lost">
        <p>
          いなくなった日: <b>{n.lostDate ? jaDate(n.lostDate) : '　　年　　月　　日'}</b>
        </p>
        <p>
          いなくなった場所: <b>{n.lostPlace || ''}</b>
        </p>
      </div>
      {n.message && <p class="fl-msg">{n.message}</p>}
      <div class="fl-contact">
        <p>見かけた方・保護された方は、ご連絡をお願いします</p>
        <p class="fl-tel">{n.contact || '連絡先: '}</p>
      </div>
    </article>
  );
}

function Handover(props: { pet: Pet; store: Store; today: string }) {
  const p = props.pet;
  const n = p.notes ?? {};
  const age = petAge(p, props.today);
  const kg = sortWeights(props.store.weights.filter((w) => w.petId === p.id)).pop()?.kg;
  const f = p.food;
  const plan = kg && f?.kcal100 ? foodPlan({ kg: f.targetKg ?? kg, factor: factorById(f.factorId ?? '')?.value ?? 1, kcal100: f.kcal100, times: f.times ?? 2, treatKcal: f.treatKcal }) : null;
  const care = props.store.care.filter((c) => c.petId === p.id);
  const rows: [string, string][] = [
    ['ごはん', [n.foodName, n.foodAmount || (plan ? `1回 約${Math.round(plan.perMeal)}g × ${plan.times}回（1日 約${Math.round(plan.perDay)}g）` : ''), n.foodTime].filter(Boolean).join(' ／ ')],
    ['お水', n.water ?? ''],
    ['お薬', n.medicine ?? ''],
    ['散歩・運動', n.walk ?? ''],
    ['トイレ', n.toilet ?? ''],
    ['苦手なこと・注意', n.dislikes ?? ''],
    ['体のこと・持病', n.health ?? ''],
    ['かかりつけの動物病院', n.hospital ?? ''],
    ['飼い主の連絡先', n.owner ?? ''],
    ['緊急のときの連絡先', n.emergency ?? ''],
    ['そのほか', n.other ?? ''],
  ];
  return (
    <article class="sheet handover" data-sheet="sheet">
      <header class="ho-head">
        <div class="ho-photo">{p.photo ? <img src={p.photo} alt={`${p.name}の写真`} /> : <Avatar pet={p} size={120} />}</div>
        <div>
          <p class="ho-title">お世話の申し送り</p>
          <p class="ho-name">{p.name}</p>
          <p>
            {[p.species === 'cat' ? '猫' : '犬', p.breed, sexText(p), age ? age.text : '', kg ? `${fmtNum(kg, 1)}kg` : '', p.neutered ? '避妊・去勢済み' : ''].filter(Boolean).join('・')}
          </p>
          <p>
            預ける期間: <b>{n.period || '　　月　　日 〜 　　月　　日'}</b>
          </p>
        </div>
      </header>
      <table class="ho-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {care.length > 0 && (
        <table class="ho-table ho-care">
          <caption>予防・ワクチン</caption>
          <tbody>
            {care.map((c) => {
              const due = nextDue(c);
              return (
                <tr key={c.id}>
                  <th scope="row">{c.title || CARE_LABEL[c.kind]}</th>
                  <td>
                    {c.last ? `前回 ${jaDate(c.last, false)}` : ''}
                    {due ? `　次回 ${jaDate(due, false)}` : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div class="ho-checks">
        <p>毎日のお世話: {p.checks.map((c) => `□ ${c.label}`).join('　')}</p>
      </div>
      <p class="ho-foot">体調の変化に気づいたら、飼い主とかかりつけの動物病院に連絡してください。</p>
    </article>
  );
}

/** 画面の幅に合わせて縮めて見せる（印刷は実寸） */
function Preview(props: { children: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => setScale(Math.min(1, el.clientWidth / 793.7));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div class="preview" ref={box} style={{ height: `${Math.round(1122.5 * scale)}px` }} aria-label="印刷の見本" role="img">
      <div class="preview-inner" style={{ transform: `scale(${scale})` }}>
        {props.children}
      </div>
    </div>
  );
}

function usePrintRoot(kind: Kind, make: () => ComponentChildren) {
  useEffect(() => {
    const root = document.getElementById('print-root');
    if (!root) return;
    document.body.dataset.print = kind;
    render(<>{make()}</>, root);
  });
  useEffect(
    () => () => {
      const root = document.getElementById('print-root');
      if (root) render(null, root);
      delete document.body.dataset.print;
    },
    [],
  );
}

const FIELDS: Record<Kind, { key: string; label: string; area?: boolean; type?: 'date' | 'text'; ph?: string }[]> = {
  flyer: [
    { key: 'lostDate', label: 'いなくなった日', type: 'date' },
    { key: 'lostPlace', label: 'いなくなった場所', ph: '例: ○○市△△町 □□公園の近く' },
    { key: 'collar', label: '首輪・服', ph: '例: 赤い首輪（鈴つき）' },
    { key: 'feature', label: '特徴', area: true, ph: '例: しっぽの先が白い・右耳が少し折れている' },
    { key: 'temper', label: '性格', ph: '例: こわがりで、追いかけると逃げます' },
    { key: 'message', label: 'ひとこと', area: true, ph: '例: 見かけたら、追いかけずにご連絡ください' },
    { key: 'contact', label: '連絡先（チラシに大きく出ます）', ph: '例: 090-xxxx-xxxx（飼い主 山田）' },
  ],
  sheet: [
    { key: 'period', label: '預ける期間', ph: '例: 12/28〜1/3' },
    { key: 'foodName', label: 'フードの名前' },
    { key: 'foodAmount', label: 'ごはんの量（空なら計算の結果を使う）' },
    { key: 'foodTime', label: 'ごはんの時間', ph: '例: 朝 7 時・夜 7 時' },
    { key: 'water', label: 'お水' },
    { key: 'medicine', label: 'お薬', area: true, ph: '例: 朝ごはんに混ぜて 1 錠' },
    { key: 'walk', label: '散歩・運動' },
    { key: 'toilet', label: 'トイレ' },
    { key: 'dislikes', label: '苦手なこと・注意', area: true },
    { key: 'health', label: '体のこと・持病', area: true },
    { key: 'hospital', label: 'かかりつけの動物病院（名前・電話）' },
    { key: 'owner', label: '飼い主の連絡先' },
    { key: 'emergency', label: '緊急のときの連絡先' },
    { key: 'other', label: 'そのほか', area: true },
  ],
};

export function PrintSheet(props: { kind: Kind }) {
  const { store, pet, today, updatePet, openPetForm } = useContext(AppCtx);
  const kind = props.kind;
  const kg = pet ? sortWeights(store.weights.filter((w) => w.petId === pet.id)).pop()?.kg : undefined;
  // 同じ vnode を 2 つの木に描かないよう、毎回作る
  const make = () => (pet ? kind === 'flyer' ? <Flyer pet={pet} today={today} kg={kg} /> : <Handover pet={pet} store={store} today={today} /> : null);
  usePrintRoot(kind, make);
  const title = kind === 'flyer' ? '迷子のチラシ（A4）' : '預けるときの申し送りシート（A4）';
  if (!pet)
    return (
      <Section id={kind} title={title}>
        <p>写真や特徴を入れるには、先にペットを登録してください。</p>
        <button type="button" class="btn primary big" onClick={() => openPetForm()}>
          ＋ ペットを登録する
        </button>
      </Section>
    );
  const n = pet.notes ?? {};
  const setNote = (k: string, v: string) => updatePet(pet.id, (p) => ({ ...p, notes: { ...(p.notes ?? {}), [k]: v } }));
  return (
    <Section id={kind} title={title} desc={kind === 'flyer' ? `${pet.name}の写真・なまえ・種類・毛の色は登録の情報から入ります。入力内容は外部に送りません。` : `${pet.name}の登録の情報・ごはんの計算・予定から自動で入ります。`}>
      <div class="form" data-testid={`${kind}-form`}>
        {FIELDS[kind].map((f) => (
          <div class="field" key={f.key}>
            <label for={`${kind}-${f.key}`}>{f.label}</label>
            {f.area ? (
              <textarea id={`${kind}-${f.key}`} rows={2} maxLength={400} placeholder={f.ph} value={n[f.key] ?? ''} onInput={(e) => setNote(f.key, (e.currentTarget as HTMLTextAreaElement).value)} />
            ) : f.type === 'date' ? (
              <input id={`${kind}-${f.key}`} type="date" value={n[f.key] ?? ''} onInput={(e) => setNote(f.key, (e.currentTarget as HTMLInputElement).value)} />
            ) : (
              <input id={`${kind}-${f.key}`} type="text" maxLength={120} placeholder={f.ph} value={n[f.key] ?? ''} onInput={(e) => setNote(f.key, (e.currentTarget as HTMLInputElement).value)} />
            )}
          </div>
        ))}
        <button type="button" class="btn ghost small" onClick={() => openPetForm(pet.id)}>
          写真・種類・毛の色を直す
        </button>
      </div>
      <div class="actions">
        <button type="button" class="btn primary big" data-testid={`${kind}-print`} onClick={() => window.print()}>
          🖨 印刷する
        </button>
        {kind === 'flyer' && (
          <button type="button" class="btn ghost" onClick={() => FIELDS.flyer.forEach((f) => f.key === 'contact' && setNote('contact', ''))}>
            連絡先を消す
          </button>
        )}
      </div>
      <p class="hint">印刷の画面で「PDF に保存」を選ぶと、コンビニのマルチコピー機でも印刷できます。用紙は A4 縦、余白なし（または最小）がおすすめです。</p>
      <Preview>{make()}</Preview>
    </Section>
  );
}
