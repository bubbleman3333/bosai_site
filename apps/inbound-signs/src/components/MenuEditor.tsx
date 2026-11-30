import { useLayoutEffect, useState } from 'preact/hooks';
import { MAX_ITEMS } from '../config';
import { CATEGORY_PRESETS, emptyMenuDoc, LIMITS, type MenuDoc, type MenuItem } from '../lib/menu';
import {
  addCategory,
  addItem,
  canMove,
  moveCategory,
  moveItem,
  removeCategory,
  renameCategory,
  setItemCategory,
} from '../lib/menuOps';
import { shareMenu } from '../lib/state';
import type { StateProps } from '../lib/appTypes';
import { setPageSize, type Paper } from '../lib/paper';
import { AllergenDisclaimer } from './Disclaimer';
import { ItemRow } from './ItemRow';
import { MenuSheet } from './MenuSheet';
import { QrPanel } from './QrPanel';

function CategoryManager({ menu, setMenu }: { menu: MenuDoc; setMenu: (fn: (m: MenuDoc) => MenuDoc) => void }) {
  const [ja, setJa] = useState('');
  const [en, setEn] = useState('');
  const full = menu.categories.length >= LIMITS.categories;
  const presets = CATEGORY_PRESETS.filter((p) => !menu.categories.some((c) => c.ja === p.ja));

  return (
    <details class="panel category-manager" open={menu.categories.length > 0}>
      <summary>
        <h2>カテゴリ</h2>
        <span class="small">
          （{menu.categories.length} / {LIMITS.categories}）料理・ドリンクなどで分けると、閲覧ページと印刷物に見出しが付き、QR もカテゴリの境目で分かれます
        </span>
      </summary>
      {menu.categories.length > 0 && (
        <ol class="cat-list">
          {menu.categories.map((c, i) => (
            <li key={i} class="cat-row">
              <input
                aria-label={`カテゴリ ${i + 1} の日本語名`}
                value={c.ja}
                maxLength={LIMITS.catJa}
                onInput={(e) => setMenu((m) => renameCategory(m, i, { ja: e.currentTarget.value }))}
              />
              <input
                aria-label={`カテゴリ ${i + 1} の英語名`}
                value={c.en}
                maxLength={LIMITS.catEn}
                placeholder="English"
                onInput={(e) => setMenu((m) => renameCategory(m, i, { en: e.currentTarget.value }))}
              />
              <button type="button" class="btn btn-small" disabled={i === 0} onClick={() => setMenu((m) => moveCategory(m, i, -1))} aria-label={`${c.ja} を上へ`}>
                ↑
              </button>
              <button
                type="button"
                class="btn btn-small"
                disabled={i === menu.categories.length - 1}
                onClick={() => setMenu((m) => moveCategory(m, i, 1))}
                aria-label={`${c.ja} を下へ`}
              >
                ↓
              </button>
              <button type="button" class="btn btn-small btn-danger" onClick={() => setMenu((m) => removeCategory(m, i))} aria-label={`カテゴリ ${c.ja} を削除`}>
                削除
              </button>
            </li>
          ))}
        </ol>
      )}
      {!full && (
        <>
          {presets.length > 0 && (
            <div class="chips" role="group" aria-label="よく使うカテゴリ">
              {presets.map((p) => (
                <button key={p.ja} type="button" class="btn btn-small" data-preset={p.ja} onClick={() => setMenu((m) => addCategory(m, p))}>
                  ＋ {p.ja} / {p.en}
                </button>
              ))}
            </div>
          )}
          <form
            class="cat-add"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ja.trim()) return;
              setMenu((m) => addCategory(m, { ja: ja.trim(), en: en.trim() }));
              setJa('');
              setEn('');
            }}
          >
            <input aria-label="新しいカテゴリの日本語名" placeholder="例: 季節のおすすめ" value={ja} maxLength={LIMITS.catJa} onInput={(e) => setJa(e.currentTarget.value)} />
            <input aria-label="新しいカテゴリの英語名" placeholder="例: Seasonal" value={en} maxLength={LIMITS.catEn} onInput={(e) => setEn(e.currentTarget.value)} />
            <button type="submit" class="btn btn-small">
              カテゴリを追加
            </button>
          </form>
        </>
      )}
    </details>
  );
}

export function MenuEditor({ state, setState }: StateProps) {
  const menu = state.menu;
  const profile = state.profile;
  const setMenu = (fn: (m: MenuDoc) => MenuDoc) => setState((s) => ({ ...s, menu: fn(s.menu) }));
  const setProfile = (patch: Partial<typeof profile>) => setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  const share = shareMenu(state);
  const [paper, setPaper] = useState<Paper>('A4');
  useLayoutEffect(() => setPageSize(paper, 'portrait'), [paper]);

  const updateItem = (i: number, patch: Partial<MenuItem>) =>
    setMenu((m) => {
      const { category, ...rest } = patch;
      const next = { ...m, items: m.items.map((it, j) => (j === i ? { ...it, ...rest } : it)) };
      return category === undefined ? next : setItemCategory(next, i, category);
    });
  const removeItem = (i: number) => setMenu((m) => ({ ...m, items: m.items.filter((_, j) => j !== i) }));
  const clearAll = () => {
    if (window.confirm('入力中のメニュー（品目・カテゴリ・通貨）をすべて消します。店舗情報は残ります。よろしいですか？')) {
      setMenu(() => emptyMenuDoc());
    }
  };
  const full = menu.items.length >= MAX_ITEMS;

  // 表示はカテゴリごと（配列はカテゴリ順に保たれている）
  const groups: { cat: number; title: string }[] = [
    ...menu.categories.map((c, i) => ({ cat: i, title: c.en ? `${c.ja} / ${c.en}` : c.ja })),
    { cat: -1, title: 'カテゴリなし' },
  ];

  return (
    <div class="menu-maker">
      <div class="menu-editor no-print">
        <div class="panel">
          <h2>店舗情報</h2>
          <div class="item-fields">
            <label>
              <span>店名</span>
              <input name="shop" value={profile.name} maxLength={LIMITS.shop} placeholder="例: 居酒屋さくら" onInput={(e) => setProfile({ name: e.currentTarget.value })} />
            </label>
            <label>
              <span>店名の英語・ローマ字表記</span>
              <input
                name="shopEn"
                value={profile.nameEn}
                maxLength={LIMITS.shopEn}
                placeholder="例: Izakaya Sakura"
                onInput={(e) => setProfile({ nameEn: e.currentTarget.value })}
              />
            </label>
          </div>
        </div>

        <CategoryManager menu={menu} setMenu={setMenu} />

        <div class="panel">
          <h2>
            品目 <span class="small">（{menu.items.length} / {MAX_ITEMS} 品）</span>
          </h2>
          <AllergenDisclaimer compact />
          {groups.map((g) => {
            const indexes = menu.items.map((it, i) => (it.category === g.cat ? i : -1)).filter((i) => i >= 0);
            if (g.cat === -1 && indexes.length === 0 && menu.categories.length > 0) return null;
            return (
              <section key={g.cat} class="item-group" data-group={g.cat}>
                {menu.categories.length > 0 && <h3 class="group-title">{g.title}</h3>}
                <ol class="items">
                  {indexes.map((i) => (
                    <ItemRow
                      key={i}
                      index={i}
                      item={menu.items[i]}
                      categories={menu.categories}
                      canUp={canMove(menu, i, -1)}
                      canDown={canMove(menu, i, 1)}
                      onChange={(p) => updateItem(i, p)}
                      onMove={(d) => setMenu((m) => moveItem(m, i, d))}
                      onRemove={() => removeItem(i)}
                    />
                  ))}
                </ol>
                {g.cat >= 0 && (
                  <button type="button" class="btn btn-small" disabled={full} onClick={() => setMenu((m) => addItem(m, g.cat))} data-add-to={g.cat}>
                    ＋ 「{menu.categories[g.cat].ja}」に品目を追加
                  </button>
                )}
              </section>
            );
          })}
          <div class="row">
            <button type="button" class="btn btn-primary" onClick={() => setMenu((m) => addItem(m))} disabled={full} data-testid="add-item">
              ＋ 品目を追加{menu.categories.length > 0 && '（カテゴリなし）'}
            </button>
            {full && <span class="small">品数の上限（{MAX_ITEMS} 品）です。メニューを分けてください。</span>}
            <button type="button" class="btn btn-danger push-right" onClick={clearAll}>
              すべて消す
            </button>
          </div>
          <p class="small">入力内容はこのブラウザに自動保存されます（再読み込みしても残ります）。</p>
        </div>
      </div>

      <div class="menu-side">
        <div class="panel no-print">
          <QrPanel menu={share} single={state.prefs.singleQr} setSingle={(v) => setState((s) => ({ ...s, prefs: { ...s.prefs, singleQr: v } }))} />
        </div>
        <div class="panel no-print">
          <h3>メニューを印刷</h3>
          <div class="row">
            <fieldset class="seg">
              <legend>用紙</legend>
              {(['A4', 'A5'] as Paper[]).map((p) => (
                <label key={p}>
                  <input type="radio" name="menu-paper" value={p} checked={paper === p} onChange={() => setPaper(p)} /> {p}
                </label>
              ))}
            </fieldset>
            <button type="button" class="btn btn-primary" onClick={() => window.print()}>
              🖨 メニューを印刷する
            </button>
          </div>
          <p class="small">印刷物のアレルゲンは日本語と英語で表示します。中国語・韓国語は QR の閲覧ページで表示されます。</p>
        </div>
        <div class="preview-wrap">
          <p class="preview-label no-print">印刷プレビュー（{paper}・縦）</p>
          <div class="preview-zoom" style={{ zoom: paper === 'A4' ? 0.62 : 0.85 }}>
            <div class="print-target">
              <MenuSheet menu={share} paper={paper} single={state.prefs.singleQr} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
