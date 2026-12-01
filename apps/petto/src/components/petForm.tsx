import { useContext, useState } from 'preact/hooks';
import { KIND_LABEL, SIZE_HINT, type DogSize, type Species } from '../core/age.ts';
import { isDate } from '../core/date.ts';
import { DEFAULT_CHECKS } from '../core/records.ts';
import { uid } from '../core/store.ts';
import type { Pet, Sex } from '../core/types.ts';
import { AppCtx } from './ctx.ts';
import { Avatar, Modal, Segmented, shrinkImage } from './ui.tsx';

export function newPet(o: Partial<Pet> = {}): Pet {
  const species = o.species ?? 'dog';
  return {
    id: uid(),
    name: '',
    species,
    size: 'small',
    birthday: '',
    sex: '',
    neutered: false,
    breed: '',
    color: '',
    checks: DEFAULT_CHECKS[species].map((c) => ({ ...c })),
    notes: {},
    createdAt: Date.now(),
    ...o,
  };
}

/** ペットの登録・編集 */
export function PetForm(props: { id?: string; onClose: () => void }) {
  const { store, update, toast, today } = useContext(AppCtx);
  const orig = props.id ? store.pets.find((p) => p.id === props.id) : undefined;
  const [p, setP] = useState<Pet>(() => orig ?? newPet());
  const [err, setErr] = useState('');
  const set = (o: Partial<Pet>) => setP((x) => ({ ...x, ...o }));

  const submit = (e: Event) => {
    e.preventDefault();
    const name = p.name.trim();
    if (!name) return setErr('なまえを入れてください');
    if (p.birthday && (!isDate(p.birthday) || p.birthday > today)) return setErr('誕生日は今日までの日付を入れてください');
    const pet = { ...p, name };
    // 犬⇔猫を変えたときは、チェックの項目が初期のままなら入れかえる
    if (orig && orig.species !== pet.species && JSON.stringify(orig.checks) === JSON.stringify(DEFAULT_CHECKS[orig.species])) pet.checks = DEFAULT_CHECKS[pet.species].map((c) => ({ ...c }));
    if (!orig && pet.species !== 'dog') pet.checks = DEFAULT_CHECKS[pet.species].map((c) => ({ ...c }));
    update((s) => ({ ...s, pets: orig ? s.pets.map((x) => (x.id === pet.id ? pet : x)) : [...s.pets, pet], current: pet.id }));
    toast(orig ? `${name}の情報を保存しました` : `${name}を登録しました`);
    props.onClose();
  };

  return (
    <Modal title={orig ? `${orig.name}の情報` : 'ペットを登録'} onClose={props.onClose}>
      <form onSubmit={submit} class="form" data-testid="pet-form">
        <div class="field">
          <label for="pf-name">なまえ（必須）</label>
          <input id="pf-name" data-autofocus value={p.name} maxLength={40} autoComplete="off" onInput={(e) => set({ name: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <Segmented<Species> name="pf-species" label="種類" value={p.species} options={[{ value: 'dog', label: '🐕 犬' }, { value: 'cat', label: '🐈 猫' }]} onChange={(v) => set({ species: v })} testid="pf-species" />
        {p.species === 'dog' && (
          <div class="field">
            <label for="pf-size">体の大きさ（大人のとき）</label>
            <select id="pf-size" value={p.size} onChange={(e) => set({ size: (e.currentTarget as HTMLSelectElement).value as DogSize })} aria-describedby="pf-size-hint">
              {(['small', 'medium', 'large', 'giant'] as DogSize[]).map((k) => (
                <option value={k} key={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
            <p class="hint" id="pf-size-hint">
              {SIZE_HINT[p.size]}
            </p>
          </div>
        )}
        <div class="field">
          <label for="pf-bd">誕生日</label>
          <input id="pf-bd" type="date" max={today} value={p.birthday} onInput={(e) => set({ birthday: (e.currentTarget as HTMLInputElement).value })} />
          <label class="check">
            <input type="checkbox" checked={!!p.birthdayGuess} onChange={(e) => set({ birthdayGuess: (e.currentTarget as HTMLInputElement).checked })} />
            推定の誕生日（保護した子など）
          </label>
        </div>
        <div class="row2">
          <div class="field">
            <label for="pf-sex">性別</label>
            <select id="pf-sex" value={p.sex} onChange={(e) => set({ sex: (e.currentTarget as HTMLSelectElement).value as Sex })}>
              <option value="">—</option>
              <option value="male">オス</option>
              <option value="female">メス</option>
            </select>
          </div>
          <div class="field">
            <span class="label-like" aria-hidden="true">
              避妊・去勢
            </span>
            <label class="check">
              <input type="checkbox" checked={p.neutered} onChange={(e) => set({ neutered: (e.currentTarget as HTMLInputElement).checked })} />
              避妊・去勢済み
            </label>
          </div>
        </div>
        <div class="row2">
          <div class="field">
            <label for="pf-breed">犬種・猫種</label>
            <input id="pf-breed" value={p.breed} maxLength={60} placeholder="例: 柴犬・雑種" onInput={(e) => set({ breed: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div class="field">
            <label for="pf-color">毛の色・模様</label>
            <input id="pf-color" value={p.color} maxLength={60} placeholder="例: 茶白" onInput={(e) => set({ color: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
        <div class="field">
          <label for="pf-chip">マイクロチップ番号（任意）</label>
          <input id="pf-chip" value={p.chip ?? ''} maxLength={40} inputMode="numeric" onInput={(e) => set({ chip: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="field photo-field">
          <span class="label-like">写真（端末の中だけに保存）</span>
          <div class="photo-row">
            <Avatar pet={p} size={72} />
            <label class="btn">
              写真を選ぶ
              <input
                type="file"
                accept="image/*"
                class="visually-hidden"
                data-testid="pf-photo"
                onChange={async (e) => {
                  const f = (e.currentTarget as HTMLInputElement).files?.[0];
                  if (!f) return;
                  try {
                    set({ photo: await shrinkImage(f) });
                  } catch {
                    setErr('写真を読み込めませんでした。別の写真を選んでください');
                  }
                }}
              />
            </label>
            {p.photo && (
              <button type="button" class="btn ghost" onClick={() => set({ photo: undefined })}>
                写真を外す
              </button>
            )}
          </div>
          <p class="hint">写真は小さく縮めて、この端末のブラウザの中だけに保存します。外部には送りません。</p>
        </div>
        <p class="error" role="alert">
          {err}
        </p>
        <div class="actions">
          <button type="submit" class="btn primary big" data-testid="pf-save">
            {orig ? '保存する' : '登録する'}
          </button>
          {orig && (
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                if (!confirm(`${orig.name}を削除しますか？ 体重・チェック・予定・費用の記録も消えます。`)) return;
                update((s) => {
                  const pets = s.pets.filter((x) => x.id !== orig.id);
                  const checks = { ...s.checks };
                  delete checks[orig.id];
                  return {
                    ...s,
                    pets,
                    current: pets[0]?.id ?? '',
                    weights: s.weights.filter((w) => w.petId !== orig.id),
                    care: s.care.filter((w) => w.petId !== orig.id),
                    costs: s.costs.filter((w) => w.petId !== orig.id),
                    checks,
                  };
                });
                toast(`${orig.name}を削除しました`);
                props.onClose();
              }}
            >
              削除
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
