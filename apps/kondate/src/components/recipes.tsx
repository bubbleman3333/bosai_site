import { useMemo, useState } from 'preact/hooks';
import { toHira } from '../data/foods.ts';
import { addDays, dayLabel } from '../core/menu.ts';
import { cleanRecipe, newId } from '../core/store.ts';
import { CAT_JA, GENRE_JA, MAIN_JA, type Cat, type Genre, type MainIng, type Recipe } from '../core/types.ts';
import { scaleText, splitLine } from '../core/units.ts';
import { useApp } from './ctx.ts';
import { Modal, Seg, Stepper } from './ui.tsx';

type Filter = 'all' | Cat | 'mine' | 'fav';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'すべて' },
  { id: 'main', label: '主菜' },
  { id: 'side', label: '副菜' },
  { id: 'soup', label: '汁物' },
  { id: 'fav', label: '★' },
  { id: 'mine', label: '自分の' },
];
const TAGS = ['作り置き', 'かんたん', 'お弁当', '子ども', '魚', 'ヘルシー', '節約'];

export function RecipesView(props: { onEdit: (r: Recipe | null, copy?: boolean) => void }) {
  const { recipes, store } = useApp();
  const [f, setF] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const list = useMemo(() => {
    const n = toHira(q.trim());
    return recipes.filter((r) => {
      if (f === 'mine' && !r.user) return false;
      if (f === 'fav' && !store.favorites.includes(r.id)) return false;
      if ((f === 'main' || f === 'side' || f === 'soup') && r.cat !== f) return false;
      if (tag && !r.tags.includes(tag)) return false;
      if (n && !toHira(r.title).includes(n) && !r.ings.some(([x]) => toHira(x).includes(n))) return false;
      return true;
    });
  }, [recipes, f, q, tag, store.favorites]);
  return (
    <section aria-labelledby="recipes-h" class="panel">
      <h2 id="recipes-h" class="panel-h">
        レシピ（{recipes.length} 品）
      </h2>
      <div class="field">
        <label for="recipe-q">料理名・材料でさがす</label>
        <input id="recipe-q" type="search" placeholder="例: 鶏肉・なす・みそ汁" value={q} onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)} />
      </div>
      <Seg label="種類" value={f} options={FILTERS} onChange={setF} />
      <div class="tag-row" role="group" aria-label="タグでしぼる">
        {TAGS.map((t) => (
          <button type="button" key={t} class="tag" aria-pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)}>
            #{t}
          </button>
        ))}
      </div>
      <div class="actions">
        <button type="button" class="btn primary" data-testid="add-recipe" onClick={() => props.onEdit(null)}>
          ＋ 自分のレシピを追加
        </button>
      </div>
      <p class="count" aria-live="polite">
        {list.length} 品
      </p>
      <ul class="recipe-list" data-testid="recipe-list">
        {list.map((r) => (
          <RecipeCard r={r} key={r.id} />
        ))}
      </ul>
      {!list.length && <p class="empty">見つかりませんでした。条件を変えてください。</p>}
    </section>
  );
}

function RecipeCard(props: { r: Recipe }) {
  const { openRecipe, store, set } = useApp();
  const r = props.r;
  const fav = store.favorites.includes(r.id);
  return (
    <li class={`recipe-card cat-${r.cat}`} data-recipe={r.id}>
      <button type="button" class="recipe-open" onClick={() => openRecipe(r.id)}>
        <span class="recipe-title">{r.title}</span>
        <span class="recipe-meta">
          {CAT_JA[r.cat]}・{GENRE_JA[r.genre]}・{r.time}分{r.keep ? `・冷蔵${r.keep}日目安` : ''}
          {r.user ? '・自分の' : ''}
        </span>
      </button>
      <button type="button" class={`fav ${fav ? 'on' : ''}`} aria-pressed={fav} aria-label={`${r.title}をお気に入りにする`} onClick={() => set((s) => ({ ...s, favorites: fav ? s.favorites.filter((x) => x !== r.id) : [...s.favorites, r.id] }))}>
        {fav ? '★' : '☆'}
      </button>
    </li>
  );
}

/** レシピの詳細（人数に合わせて材料を換算） */
export function RecipeModal(props: { id: string; onClose: () => void; onEdit: (r: Recipe, copy?: boolean) => void }) {
  const { byId, store, set, notify, appsRoot } = useApp();
  const r = byId.get(props.id);
  const [n, setN] = useState(store.servings);
  const [day, setDay] = useState(0);
  if (!r) return null;
  const f = n / r.serves;
  const week = store.week;
  const part = r.cat === 'main' ? 'main' : r.cat === 'side' ? 'side' : 'soup';
  const putIn = () => {
    if (!week) return;
    const prev = week;
    set((s) => ({ ...s, week: { ...s.week!, days: s.week!.days.map((d, i) => (i === day ? { ...d, [part]: r.id } : d)) } }));
    notify(`${dayLabel(addDays(week.start, day))}の${CAT_JA[r.cat]}を「${r.title}」にしました`, () => set((s) => ({ ...s, week: prev })));
    props.onClose();
  };
  const del = () => {
    const prev = store.myRecipes;
    set((s) => ({ ...s, myRecipes: s.myRecipes.filter((x) => x.id !== r.id) }));
    notify(`「${r.title}」を削除しました`, () => set((s) => ({ ...s, myRecipes: prev })));
    props.onClose();
  };
  return (
    <Modal title={r.title} onClose={props.onClose} wide id="recipe-modal">
      <p class="recipe-meta">
        {CAT_JA[r.cat]}・{GENRE_JA[r.genre]}・主材料: {MAIN_JA[r.main]}・約 {r.time} 分
        {r.tags.length > 0 && ` ・ ${r.tags.map((t) => `#${t}`).join(' ')}`}
      </p>
      <Stepper id="recipe-n" label="人数" value={n} min={1} max={12} unit="人分" onChange={setN} />
      <h3 class="small-h">材料（{n} 人分{n !== r.serves ? `・元は ${r.serves} 人分` : ''}）</h3>
      <ul class="ings" data-testid="recipe-ings">
        {r.ings.map(([name, amt], i) => (
          <li key={i}>
            <span>{name}</span>
            <span class="amt">{amt ? (n === r.serves ? amt : scaleText(amt, f)) : ''}</span>
          </li>
        ))}
      </ul>
      <h3 class="small-h">作り方</h3>
      <ol class="steps">
        {r.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      {r.memo && <p class="memo">{r.memo}</p>}
      {r.keep && <p class="note">作り置き: 冷蔵で {r.keep} 日ほどが一般的な目安です。清潔な容器で保存し、においや見た目に変化があれば食べないでください。</p>}
      {week && (
        <div class="put-in">
          <label for="put-day">献立に入れる</label>
          <select id="put-day" value={day} onChange={(e) => setDay(Number((e.currentTarget as HTMLSelectElement).value))}>
            {week.days.map((_, i) => (
              <option value={i} key={i}>
                {dayLabel(addDays(week.start, i))}の{CAT_JA[r.cat]}
              </option>
            ))}
          </select>
          <button type="button" class="btn" onClick={putIn}>
            入れる
          </button>
        </div>
      )}
      <div class="actions">
        <a class="btn" href={`${appsRoot}tokei/`}>
          ⏱ タイマー（Tokei）
        </a>
        {r.user ? (
          <>
            <button type="button" class="btn" onClick={() => props.onEdit(r)}>
              編集
            </button>
            <button type="button" class="btn danger" onClick={del}>
              削除
            </button>
          </>
        ) : (
          <button type="button" class="btn" onClick={() => props.onEdit(r, true)}>
            複製して自分用に編集
          </button>
        )}
      </div>
    </Modal>
  );
}

/** 自分のレシピの追加・編集 */
export function RecipeForm(props: { base: Recipe | null; copy?: boolean; onClose: () => void }) {
  const { set, notify } = useApp();
  const b = props.base;
  const [title, setTitle] = useState(b ? (props.copy ? `${b.title}（自分用）` : b.title) : '');
  const [cat, setCat] = useState<Cat>(b?.cat ?? 'main');
  const [genre, setGenre] = useState<Genre>(b?.genre ?? 'wa');
  const [main, setMain] = useState<MainIng>(b?.main ?? 'other');
  const [time, setTime] = useState(b?.time ?? 20);
  const [serves, setServes] = useState(b?.serves ?? 2);
  const [tags, setTags] = useState((b?.tags ?? []).join('、'));
  const [keep, setKeep] = useState(b?.keep ?? 0);
  const [ings, setIngs] = useState((b?.ings ?? []).map(([n, a]) => `${n} ${a}`.trim()).join('\n'));
  const [steps, setSteps] = useState((b?.steps ?? []).join('\n'));
  const [memo, setMemo] = useState(b?.memo ?? '');
  const submit = (e: Event) => {
    e.preventDefault();
    const id = b && !props.copy && b.user ? b.id : newId('u');
    const t = tags.split(/[、,\s]+/).map((x) => x.replace(/^#/, '').trim()).filter(Boolean);
    if (keep > 0 && !t.includes('作り置き')) t.push('作り置き');
    const r = cleanRecipe({
      id,
      title: title.trim(),
      cat,
      genre,
      main,
      time,
      serves,
      tags: t,
      keep: keep || undefined,
      ings: ings.split('\n').map(splitLine).filter(Boolean).map((l) => [l!.name, l!.amount]),
      steps: steps.split('\n').map((s) => s.trim()).filter(Boolean),
      memo: memo.trim(),
    });
    if (!r) return;
    set((s) => ({ ...s, myRecipes: s.myRecipes.some((x) => x.id === r.id) ? s.myRecipes.map((x) => (x.id === r.id ? r : x)) : [r, ...s.myRecipes] }));
    notify(`「${r.title}」を保存しました。献立の候補にも入ります`);
    props.onClose();
  };
  return (
    <Modal title={b && !props.copy ? 'レシピを編集' : 'レシピを追加'} onClose={props.onClose} wide>
      <form onSubmit={submit} class="recipe-form" data-testid="recipe-form">
        <div class="field">
          <label for="rf-title">料理名（必須）</label>
          <input id="rf-title" data-autofocus required maxLength={80} value={title} onInput={(e) => setTitle((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field-row">
          <div class="field">
            <label for="rf-cat">種類</label>
            <select id="rf-cat" value={cat} onChange={(e) => setCat((e.currentTarget as HTMLSelectElement).value as Cat)}>
              {(['main', 'side', 'soup'] as Cat[]).map((c) => (
                <option value={c} key={c}>
                  {CAT_JA[c]}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="rf-genre">ジャンル</label>
            <select id="rf-genre" value={genre} onChange={(e) => setGenre((e.currentTarget as HTMLSelectElement).value as Genre)}>
              {(['wa', 'yo', 'chu'] as Genre[]).map((g) => (
                <option value={g} key={g}>
                  {GENRE_JA[g]}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="rf-main">主材料</label>
            <select id="rf-main" value={main} onChange={(e) => setMain((e.currentTarget as HTMLSelectElement).value as MainIng)}>
              {(Object.keys(MAIN_JA) as MainIng[]).map((m) => (
                <option value={m} key={m}>
                  {MAIN_JA[m]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div class="field-row">
          <Stepper id="rf-time" label="調理時間" value={time} min={1} max={180} step={5} unit="分" onChange={setTime} />
          <Stepper id="rf-serves" label="分量" value={serves} min={1} max={12} unit="人分" onChange={setServes} />
          <Stepper id="rf-keep" label="作り置き（冷蔵）" value={keep} min={0} max={7} unit="日" onChange={setKeep} />
        </div>
        <div class="field">
          <label for="rf-ings">材料（1 行に 1 つ。「玉ねぎ 1/2個」「しょうゆ 大さじ2」）</label>
          <textarea id="rf-ings" rows={6} value={ings} onInput={(e) => setIngs((e.currentTarget as HTMLTextAreaElement).value)} />
        </div>
        <div class="field">
          <label for="rf-steps">作り方（1 行に 1 つ）</label>
          <textarea id="rf-steps" rows={5} value={steps} onInput={(e) => setSteps((e.currentTarget as HTMLTextAreaElement).value)} />
        </div>
        <div class="field">
          <label for="rf-tags">タグ（「、」区切り。例: かんたん、お弁当）</label>
          <input id="rf-tags" value={tags} onInput={(e) => setTags((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label for="rf-memo">メモ</label>
          <textarea id="rf-memo" rows={2} value={memo} onInput={(e) => setMemo((e.currentTarget as HTMLTextAreaElement).value)} />
        </div>
        <button type="submit" class="btn primary" data-testid="recipe-save">
          保存する
        </button>
      </form>
    </Modal>
  );
}
