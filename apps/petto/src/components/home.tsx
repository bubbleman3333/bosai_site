import { useContext, useState } from 'preact/hooks';
import { humanAge, kindOf, stageLabel, stageOf } from '../core/age.ts';
import { ageText, jaDate, monthsBetween } from '../core/date.ts';
import { CARE_ICON, checkStreak, dueText, isBigChange, MEDICINE_CHECK, sortWeights, upcoming, weightChange } from '../core/records.ts';
import { uid } from '../core/store.ts';
import type { Pet } from '../core/types.ts';
import { AppCtx } from './ctx.ts';
import { Avatar, fmtNum, Modal, PetFace, Section } from './ui.tsx';

/** 登録したペットの切り替え（全画面の上） */
export function PetSwitcher() {
  const { store, pet, update, openPetForm } = useContext(AppCtx);
  if (!store.pets.length) return null;
  return (
    <nav class="pets" aria-label="ペットの切り替え">
      <ul>
        {store.pets.map((p) => (
          <li key={p.id}>
            <button type="button" class={`pet-chip ${pet?.id === p.id ? 'on' : ''}`} aria-pressed={pet?.id === p.id} onClick={() => update((s) => ({ ...s, current: p.id }))}>
              <Avatar pet={p} size={28} />
              <span>{p.name}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" class="pet-chip add" onClick={() => openPetForm()} data-testid="add-pet">
            ＋ 追加
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function petAge(p: Pet, today: string) {
  if (!p.birthday) return null;
  const months = monthsBetween(p.birthday, today);
  const kind = kindOf(p.species, p.size);
  return { months, text: ageText(months), human: humanAge(kind, months), stage: stageLabel(kind, stageOf(kind, months)), kind };
}

function Welcome() {
  const { openPetForm, go } = useContext(AppCtx);
  return (
    <section class="card welcome" aria-labelledby="welcome-h">
      <div class="welcome-art" aria-hidden="true">
        <PetFace species="dog" size={64} seed="a" />
        <PetFace species="cat" size={64} seed="bb" />
      </div>
      <h2 id="welcome-h">うちの子を登録しましょう</h2>
      <p>なまえと誕生日を入れると、人間に換算した年齢・ごはんの量・体重のグラフ・毎日のお世話のチェック・ワクチンの次回日がまとめて見られます。データはこの端末の中だけに保存します。</p>
      <button type="button" class="btn primary big" onClick={() => openPetForm()} data-testid="welcome-add">
        ＋ ペットを登録する
      </button>
      <p class="muted small">登録しなくても使えます:</p>
      <div class="quick-links">
        <button type="button" class="btn" onClick={() => go('age')}>
          🎂 年齢を換算
        </button>
        <button type="button" class="btn" onClick={() => go('food')}>
          🍚 ごはんの量
        </button>
        <button type="button" class="btn" onClick={() => go('more', 'sim')}>
          💰 年間の費用
        </button>
      </div>
    </section>
  );
}

function EditChecks(props: { pet: Pet; onClose: () => void }) {
  const { updatePet } = useContext(AppCtx);
  const [label, setLabel] = useState('');
  const p = props.pet;
  return (
    <Modal title="お世話の項目" onClose={props.onClose}>
      <ul class="edit-list">
        {p.checks.map((c, i) => (
          <li key={c.id}>
            <span>{c.label}</span>
            <span class="edit-btns">
              <button type="button" class="icon-btn" aria-label={`${c.label}を上へ`} disabled={i === 0} onClick={() => updatePet(p.id, (x) => ({ ...x, checks: swap(x.checks, i, i - 1) }))}>
                ↑
              </button>
              <button type="button" class="icon-btn" aria-label={`${c.label}を削除`} onClick={() => updatePet(p.id, (x) => ({ ...x, checks: x.checks.filter((y) => y.id !== c.id) }))}>
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
      {!p.checks.some((c) => c.id === MEDICINE_CHECK.id) && (
        <button type="button" class="btn" onClick={() => updatePet(p.id, (x) => ({ ...x, checks: [...x.checks, { ...MEDICINE_CHECK }] }))}>
          ＋ お薬を追加
        </button>
      )}
      <form
        class="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          const l = label.trim();
          if (!l) return;
          updatePet(p.id, (x) => ({ ...x, checks: [...x.checks, { id: uid(), label: l.slice(0, 30) }] }));
          setLabel('');
        }}
      >
        <label for="new-check">項目を追加</label>
        <input id="new-check" value={label} maxLength={30} placeholder="例: 歯みがき" onInput={(e) => setLabel((e.currentTarget as HTMLInputElement).value)} />
        <button type="submit" class="btn">
          追加
        </button>
      </form>
      <p class="hint">すべての項目が済んだ日が続くと、連続日数が伸びます。</p>
    </Modal>
  );
}

const swap = <T,>(a: T[], i: number, j: number) => {
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
};

function TodayChecks(props: { pet: Pet }) {
  const { store, today, update } = useContext(AppCtx);
  const [edit, setEdit] = useState(false);
  const p = props.pet;
  const done = store.checks[p.id]?.[today] ?? [];
  const st = checkStreak(store.checks[p.id], p.checks, today);
  const toggle = (id: string) =>
    update((s) => {
      const days = { ...(s.checks[p.id] ?? {}) };
      const cur = days[today] ?? [];
      days[today] = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return { ...s, checks: { ...s.checks, [p.id]: days } };
    });
  return (
    <Section
      id="checks"
      title="今日のお世話"
      actions={
        <button type="button" class="btn small ghost" onClick={() => setEdit(true)}>
          項目を編集
        </button>
      }
    >
      <ul class="checks" data-testid="checks">
        {p.checks.map((c) => {
          const on = done.includes(c.id);
          return (
            <li key={c.id}>
              <button type="button" class={`check-btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(c.id)} data-check={c.id}>
                <span class="tick" aria-hidden="true">
                  {on ? '✓' : ''}
                </span>
                {c.label}
              </button>
            </li>
          );
        })}
      </ul>
      <p class="streak" data-testid="streak" aria-live="polite">
        {st.todayDone ? '🎉 今日のお世話はぜんぶ済みました。' : `あと ${p.checks.filter((c) => !done.includes(c.id)).length} 項目。`}
        連続 <b>{st.current}</b> 日（最長 {st.best} 日）
      </p>
      {edit && <EditChecks pet={p} onClose={() => setEdit(false)} />}
    </Section>
  );
}

export function Home() {
  const { store, pet, today, go, openPetForm, update, toast } = useContext(AppCtx);
  const [kg, setKg] = useState('');
  if (!pet) return <Welcome />;
  const age = petAge(pet, today);
  const ws = sortWeights(store.weights.filter((w) => w.petId === pet.id));
  const latest = ws[ws.length - 1];
  const ch = weightChange(ws, 30);
  const next = upcoming(
    store.care.filter((c) => c.petId === pet.id),
    today,
  )
    .filter((x) => x.due)
    .slice(0, 3);
  const addWeight = (e: Event) => {
    e.preventDefault();
    const v = parseFloat(kg);
    if (!(v > 0 && v < 200)) return toast('体重を kg で入れてください（例: 5.2）');
    update((s) => ({ ...s, weights: [...s.weights.filter((w) => !(w.petId === pet.id && w.date === today)), { id: uid(), petId: pet.id, date: today, kg: Math.round(v * 100) / 100 }] }));
    setKg('');
    toast(`今日の体重 ${v}kg を記録しました`);
  };
  return (
    <>
      <section class="card pet-card" aria-labelledby="pet-h">
        <Avatar pet={pet} size={84} />
        <div class="pet-info">
          <h2 id="pet-h">{pet.name}</h2>
          {age ? (
            <p class="pet-age" data-testid="home-age">
              <span>
                {age.text}
                {pet.birthdayGuess ? '（推定）' : ''}・{age.stage}
              </span>
              <span>
                人間でいうと <b>約{age.human}歳</b>
              </span>
            </p>
          ) : (
            <p class="muted">誕生日を入れると、人間に換算した年齢が出ます。</p>
          )}
          <p class="muted small">
            {pet.species === 'cat' ? '猫' : '犬'}
            {pet.breed ? `・${pet.breed}` : ''}
            {latest ? `・${fmtNum(latest.kg, 2)}kg` : ''}
          </p>
        </div>
        <button type="button" class="btn small ghost edit-pet" onClick={() => openPetForm(pet.id)}>
          編集
        </button>
      </section>

      <TodayChecks pet={pet} />

      <Section id="next" title="次の予定">
        {next.length ? (
          <ul class="due-list">
            {next.map(({ item, due, state, days }) => (
              <li key={item.id} class={`due ${state}`}>
                <span class="due-icon" aria-hidden="true">
                  {CARE_ICON[item.kind]}
                </span>
                <span class="due-title">{item.title}</span>
                <span class="due-when">
                  {jaDate(due!)} <b class="due-badge">{dueText(days)}</b>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p class="muted">ワクチン・フィラリア・通院などの予定はまだありません。</p>
        )}
        <button type="button" class="btn" onClick={() => go('care')}>
          予定を見る・追加する
        </button>
        <p class="hint">通知は送りません。開いたときにここで「あと何日」を確認できます。</p>
      </Section>

      <Section id="home-weight" title="体重">
        {latest ? (
          <p class="big-num">
            <b>{fmtNum(latest.kg, 2)}</b>kg <span class="muted small">（{jaDate(latest.date, false)}）</span>
          </p>
        ) : (
          <p class="muted">まだ記録がありません。</p>
        )}
        {ch && (
          <p class={`change ${isBigChange(ch) ? 'big' : ''}`} data-testid="home-change">
            {ch.days}日前から {ch.diff > 0 ? '+' : ''}
            {fmtNum(ch.diff, 2)}kg（{ch.pct !== null && ch.pct > 0 ? '+' : ''}
            {ch.pct}%）{isBigChange(ch) && ' ・ 変化が大きめです。気になるときは獣医師に相談を'}
          </p>
        )}
        <form class="inline-form" onSubmit={addWeight}>
          <label for="quick-kg">今日の体重</label>
          <input id="quick-kg" type="number" inputMode="decimal" step="0.01" min="0" value={kg} onInput={(e) => setKg((e.currentTarget as HTMLInputElement).value)} placeholder="例: 5.2" />
          <span class="unit">kg</span>
          <button type="submit" class="btn primary">
            記録
          </button>
        </form>
        <button type="button" class="btn ghost" onClick={() => go('record', 'weight')}>
          グラフを見る
        </button>
      </Section>
    </>
  );
}
