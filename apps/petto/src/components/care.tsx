import { useContext, useState } from 'preact/hooks';
import { jaDate } from '../core/date.ts';
import { CARE_DEFAULT, CARE_ICON, CARE_LABEL, careKindsFor, dueText, markDone, nextDue, UNIT_LABEL, upcoming } from '../core/records.ts';
import { uid } from '../core/store.ts';
import type { CareItem, CareKind, IntervalUnit } from '../core/types.ts';
import { AppCtx } from './ctx.ts';
import { Modal, Section } from './ui.tsx';

function CareForm(props: { item?: CareItem; kind?: CareKind; onClose: () => void }) {
  const { pet, today, update, toast } = useContext(AppCtx);
  const k = props.item?.kind ?? props.kind ?? 'vaccine';
  const d = CARE_DEFAULT[k];
  const [it, setIt] = useState<CareItem>(
    () =>
      props.item ?? {
        id: uid(),
        petId: pet!.id,
        kind: k,
        title: CARE_LABEL[k],
        last: '',
        every: { n: d.n, unit: d.unit },
        next: '',
        season: d.season ? { ...d.season } : undefined,
        memo: '',
        history: [],
      },
  );
  const set = (o: Partial<CareItem>) => setIt((x) => ({ ...x, ...o }));
  const due = nextDue(it);
  return (
    <Modal title={props.item ? '予定を編集' : '予定を追加'} onClose={props.onClose}>
      <form
        class="form"
        data-testid="care-form"
        onSubmit={(e) => {
          e.preventDefault();
          const item = { ...it, title: it.title.trim() || CARE_LABEL[it.kind], history: it.last && !it.history.includes(it.last) ? [it.last, ...it.history] : it.history };
          update((s) => ({ ...s, care: props.item ? s.care.map((c) => (c.id === item.id ? item : c)) : [...s.care, item] }));
          toast(`${item.title}を保存しました`);
          props.onClose();
        }}
      >
        <div class="field">
          <label for="cf-kind">種類</label>
          <select
            id="cf-kind"
            value={it.kind}
            onChange={(e) => {
              const kind = (e.currentTarget as HTMLSelectElement).value as CareKind;
              const dd = CARE_DEFAULT[kind];
              set({ kind, title: it.title === CARE_LABEL[it.kind] || !it.title ? CARE_LABEL[kind] : it.title, every: { n: dd.n, unit: dd.unit }, season: dd.season ? { ...dd.season } : undefined });
            }}
          >
            {careKindsFor(pet!.species).map((x) => (
              <option value={x} key={x}>
                {CARE_ICON[x]} {CARE_LABEL[x]}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="cf-title">なまえ</label>
          <input id="cf-title" value={it.title} maxLength={60} onInput={(e) => set({ title: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label for="cf-last">前回の日</label>
          <input id="cf-last" data-testid="cf-last" type="date" max={today} value={it.last} onInput={(e) => set({ last: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="row2">
          <div class="field">
            <label for="cf-n">くり返し</label>
            <input id="cf-n" type="number" inputMode="numeric" min="0" max="99" value={it.every.n} onInput={(e) => set({ every: { ...it.every, n: Math.max(0, parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0) } })} aria-describedby="cf-n-hint" />
            <p class="hint" id="cf-n-hint">
              0 はくり返さない
            </p>
          </div>
          <div class="field">
            <label for="cf-unit">ごと（単位）</label>
            <select id="cf-unit" value={it.every.unit} onChange={(e) => set({ every: { ...it.every, unit: (e.currentTarget as HTMLSelectElement).value as IntervalUnit } })}>
              {(Object.keys(UNIT_LABEL) as IntervalUnit[]).map((u) => (
                <option value={u} key={u}>
                  {UNIT_LABEL[u]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <fieldset class="seg">
          <legend>予防する時期（この外は次の時期の始まりへ）</legend>
          <label class="check">
            <input type="checkbox" checked={!!it.season} onChange={(e) => set({ season: (e.currentTarget as HTMLInputElement).checked ? { from: 5, to: 12 } : undefined })} />
            時期を決める
          </label>
          {it.season && (
            <div class="row2">
              {(['from', 'to'] as const).map((key) => (
                <div class="field" key={key}>
                  <label for={`cf-${key}`}>{key === 'from' ? '始まりの月' : '終わりの月'}</label>
                  <select id={`cf-${key}`} value={it.season![key]} onChange={(e) => set({ season: { ...it.season!, [key]: Number((e.currentTarget as HTMLSelectElement).value) } })}>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option value={i + 1} key={i}>
                        {i + 1}月
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </fieldset>
        <div class="field">
          <label for="cf-next">次回の日を自分で決める（任意）</label>
          <input id="cf-next" data-testid="cf-next" type="date" value={it.next} onInput={(e) => set({ next: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label for="cf-memo">メモ（病院・薬の名前など）</label>
          <textarea id="cf-memo" rows={2} maxLength={300} value={it.memo ?? ''} onInput={(e) => set({ memo: (e.currentTarget as HTMLTextAreaElement).value })} />
        </div>
        <p class="result-sub" aria-live="polite">
          次回: <b data-testid="cf-due">{due ? jaDate(due) : '未定'}</b>
        </p>
        <div class="actions">
          <button type="submit" class="btn primary big" data-testid="cf-save">
            保存する
          </button>
          {props.item && (
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                if (!confirm(`${props.item!.title}を削除しますか？`)) return;
                update((s) => ({ ...s, care: s.care.filter((c) => c.id !== props.item!.id) }));
                props.onClose();
              }}
            >
              削除
            </button>
          )}
        </div>
        <p class="hint">間隔は一般的な初期値です。かかりつけの獣医師の指示に合わせて変えてください。</p>
      </form>
    </Modal>
  );
}

export function CareView() {
  const { store, pet, today, update, toast, openPetForm } = useContext(AppCtx);
  const [form, setForm] = useState<{ item?: CareItem; kind?: CareKind } | null>(null);
  if (!pet)
    return (
      <section class="card">
        <h2>予定を記録するには、ペットを登録してください</h2>
        <button type="button" class="btn primary big" onClick={() => openPetForm()}>
          ＋ ペットを登録する
        </button>
        <CareGuide />
      </section>
    );
  const list = upcoming(
    store.care.filter((c) => c.petId === pet.id),
    today,
  );
  const quick = careKindsFor(pet.species).filter((k) => !store.care.some((c) => c.petId === pet.id && c.kind === k) && !['other', 'medicine', 'hospital'].includes(k));
  return (
    <>
      <Section id="care-list" title={`${pet.name}の予定`} actions={<button type="button" class="btn primary small" data-testid="care-add" onClick={() => setForm({})}>＋ 追加</button>}>
        {list.length ? (
          <ul class="care-list" data-testid="care-list">
            {list.map(({ item, due, state, days }) => (
              <li key={item.id} class={`care ${state}`}>
                <div class="care-main">
                  <span class="due-icon" aria-hidden="true">
                    {CARE_ICON[item.kind]}
                  </span>
                  <div>
                    <p class="care-title">{item.title}</p>
                    <p class="care-when">
                      {due ? `次回 ${jaDate(due)}` : '次回は未定'} <b class="due-badge">{dueText(days)}</b>
                    </p>
                    <p class="muted small">
                      {item.last ? `前回 ${jaDate(item.last, false)}` : '前回の日は未入力'}
                      {item.every.n > 0 ? `・${item.every.n}${UNIT_LABEL[item.every.unit]}ごと` : ''}
                      {item.season ? `（${item.season.from}〜${item.season.to}月）` : ''}
                    </p>
                  </div>
                </div>
                <div class="care-btns">
                  <button
                    type="button"
                    class="btn small"
                    onClick={() => {
                      update((s) => ({ ...s, care: s.care.map((c) => (c.id === item.id ? markDone(c, today) : c)) }));
                      toast(`${item.title}: 今日済んだと記録しました`, { label: '元に戻す', run: () => update((s) => ({ ...s, care: s.care.map((c) => (c.id === item.id ? item : c)) })) });
                    }}
                  >
                    今日済んだ
                  </button>
                  <button type="button" class="btn small ghost" onClick={() => setForm({ item })}>
                    編集
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p class="muted">まだ予定はありません。下のボタンから追加できます。</p>
        )}
        {quick.length > 0 && (
          <div class="quick-links" aria-label="よく使う予定をすぐ追加">
            {quick.map((k) => (
              <button type="button" class="btn small" key={k} onClick={() => setForm({ kind: k })}>
                ＋ {CARE_LABEL[k]}
              </button>
            ))}
          </div>
        )}
        <p class="hint">通知は送りません。開いたときに「あと何日」「すぎています」を表示します。</p>
      </Section>
      <CareGuide />
      {form && <CareForm item={form.item} kind={form.kind} onClose={() => setForm(null)} />}
    </>
  );
}

function CareGuide() {
  return (
    <>
      <Section id="vaccine" title="ワクチンの一般的な流れ" level={2}>
        <ul class="guide">
          <li>子犬・子猫は生後 6〜8 週ごろから、3〜4 週間おきに混合ワクチンを 2〜3 回接種するのが一般的です。最後は生後 16 週ごろ以降が多く、その約 1 年後に追加接種をします。</li>
          <li>犬は生後 91 日以上で、市区町村への登録と年 1 回の狂犬病の予防注射が法律で決められています（毎年 4〜6 月が一般的）。</li>
          <li>そのあとの間隔は、ワクチンの種類や暮らし方で違います。かかりつけの獣医師と相談して決めてください。</li>
        </ul>
      </Section>
      <Section id="filaria" title="フィラリア・ノミダニ予防">
        <ul class="guide">
          <li>フィラリアの予防薬は、一般に「蚊が出始めて 1 か月後から、蚊がいなくなって 1 か月後まで」毎月 1 回あげます。予定の「予防する時期」を地域に合わせて決めると、時期の外は次の時期の始まりを次回として表示します。</li>
          <li>ノミ・マダニの予防薬は 1 か月ごとのものが多く、薬によって 3 か月などもあります。</li>
          <li>飲ませ忘れに気づいたときや、期間・薬の種類は、自己判断せず獣医師に相談してください。</li>
        </ul>
      </Section>
    </>
  );
}
