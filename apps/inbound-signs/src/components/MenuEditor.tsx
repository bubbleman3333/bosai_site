import { useLayoutEffect, useState } from 'preact/hooks';
import { ALLERGENS } from '../data/allergens';
import { PICTOGRAMS } from '../data/pictograms';
import { MAX_ITEMS } from '../config';
import { emptyItem, emptyMenuDoc, LIMITS, type MenuDoc, type MenuItem } from '../lib/menu';
import { shareMenu } from '../lib/state';
import type { StateProps } from '../lib/appTypes';
import { kanaToRomaji } from '../lib/romaji';
import { setPageSize, type Paper } from '../lib/paper';
import { AllergenDisclaimer } from './Disclaimer';
import { MenuSheet } from './MenuSheet';
import { QrPanel } from './QrPanel';

const MANDATORY = ALLERGENS.filter((a) => a.tier === 'mandatory');
const RECOMMENDED = ALLERGENS.filter((a) => a.tier === 'recommended');

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function capitalizeWords(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

interface RowProps {
  index: number;
  item: MenuItem;
  count: number;
  onChange: (patch: Partial<MenuItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}

function ItemRow({ index, item, count, onChange, onMove, onRemove }: RowProps) {
  const [romajiMsg, setRomajiMsg] = useState('');
  const recCount = item.allergens.filter((id) => RECOMMENDED.some((a) => a.id === id)).length;

  const autoRomaji = () => {
    const r = kanaToRomaji(item.ja);
    if (r === null) {
      setRomajiMsg('漢字などが含まれるため自動変換できません。手入力してください。');
    } else {
      onChange({ romaji: capitalizeWords(r) });
      setRomajiMsg('');
    }
  };

  return (
    <li class="item-row" data-index={index}>
      <div class="item-head">
        <span class="item-no">#{index + 1}</span>
        <div class="item-tools">
          <button type="button" class="btn btn-small" onClick={() => onMove(-1)} disabled={index === 0} aria-label="上へ">
            ↑
          </button>
          <button type="button" class="btn btn-small" onClick={() => onMove(1)} disabled={index === count - 1} aria-label="下へ">
            ↓
          </button>
          <button type="button" class="btn btn-small btn-danger" onClick={onRemove}>
            削除
          </button>
        </div>
      </div>
      <div class="item-fields">
        <label>
          <span>料理名（日本語）<em>必須</em></span>
          <input
            name="ja"
            value={item.ja}
            maxLength={LIMITS.ja}
            placeholder="例: しょうゆらーめん／醤油ラーメン"
            onInput={(e) => onChange({ ja: e.currentTarget.value })}
          />
        </label>
        <label>
          <span>ローマ字</span>
          <div class="with-btn">
            <input
              name="romaji"
              value={item.romaji}
              maxLength={LIMITS.romaji}
              placeholder="例: Shoyu Ramen"
              onInput={(e) => onChange({ romaji: e.currentTarget.value })}
            />
            <button type="button" class="btn btn-small" onClick={autoRomaji} title="料理名がかなだけのときに変換します">
              かなから自動入力
            </button>
          </div>
          {romajiMsg && <small class="field-msg">{romajiMsg}</small>}
        </label>
        <label>
          <span>英語名（手入力）</span>
          <input
            name="en"
            value={item.en}
            maxLength={LIMITS.en}
            placeholder="例: Soy Sauce Ramen"
            onInput={(e) => onChange({ en: e.currentTarget.value })}
          />
        </label>
        <label class="price">
          <span>価格（円・税込）</span>
          <input
            name="price"
            type="number"
            inputMode="numeric"
            min={0}
            max={LIMITS.price}
            step={1}
            value={item.price ?? ''}
            placeholder="空欄で非表示"
            onInput={(e) => {
              const v = e.currentTarget.value;
              const n = Number(v);
              onChange({ price: v === '' || !Number.isInteger(n) || n < 0 || n > LIMITS.price ? null : n });
            }}
          />
        </label>
      </div>

      <fieldset class="allergen-picker">
        <legend>
          アレルゲン：<strong>特定原材料（表示義務）9 品目</strong>
        </legend>
        <div class="chips">
          {MANDATORY.map((a) => (
            <label key={a.id} class={`chip-check tier-mandatory ${item.allergens.includes(a.id) ? 'on' : ''}`}>
              <input
                type="checkbox"
                checked={item.allergens.includes(a.id)}
                data-allergen={a.id}
                onChange={() => onChange({ allergens: toggle(item.allergens, a.id) })}
              />
              <span aria-hidden="true">{a.icon}</span> {a.ja}
            </label>
          ))}
        </div>
        <details open={recCount > 0}>
          <summary>
            特定原材料に準ずるもの（表示推奨）20 品目{recCount > 0 && `（${recCount} 件選択中）`}
          </summary>
          <div class="chips">
            {RECOMMENDED.map((a) => (
              <label key={a.id} class={`chip-check tier-recommended ${item.allergens.includes(a.id) ? 'on' : ''}`}>
                <input
                  type="checkbox"
                  checked={item.allergens.includes(a.id)}
                  data-allergen={a.id}
                  onChange={() => onChange({ allergens: toggle(item.allergens, a.id) })}
                />
                <span aria-hidden="true">{a.icon}</span> {a.ja}
              </label>
            ))}
          </div>
        </details>
      </fieldset>

      <fieldset class="picto-picker">
        <legend>食材・調理の表示（宗教・食習慣向け。アレルゲンとは別に選びます）</legend>
        <div class="chips">
          {PICTOGRAMS.map((p) => (
            <label key={p.id} class={`chip-check picto ${item.pictograms.includes(p.id) ? 'on' : ''}`}>
              <input
                type="checkbox"
                checked={item.pictograms.includes(p.id)}
                data-pictogram={p.id}
                onChange={() => onChange({ pictograms: toggle(item.pictograms, p.id) })}
              />
              <span aria-hidden="true">{p.icon}</span> {p.ja}
            </label>
          ))}
        </div>
      </fieldset>
    </li>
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
    setMenu((m) => ({ ...m, items: m.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));
  const moveItem = (i: number, dir: -1 | 1) =>
    setMenu((m) => {
      const j = i + dir;
      if (j < 0 || j >= m.items.length) return m;
      const items = [...m.items];
      [items[i], items[j]] = [items[j], items[i]];
      return { ...m, items };
    });
  const removeItem = (i: number) => setMenu((m) => ({ ...m, items: m.items.filter((_, j) => j !== i) }));
  const addItem = () => setMenu((m) => (m.items.length >= MAX_ITEMS ? m : { ...m, items: [...m.items, emptyItem()] }));
  const clearAll = () => {
    if (window.confirm('入力中のメニュー（品目・カテゴリ・通貨）をすべて消します。店舗情報は残ります。よろしいですか？')) {
      setMenu(() => emptyMenuDoc());
    }
  };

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

        <div class="panel">
          <h2>
            品目 <span class="small">（{menu.items.length} / {MAX_ITEMS} 品）</span>
          </h2>
          <AllergenDisclaimer compact />
          <ol class="items">
            {menu.items.map((it, i) => (
              <ItemRow
                key={i}
                index={i}
                item={it}
                count={menu.items.length}
                onChange={(p) => updateItem(i, p)}
                onMove={(d) => moveItem(i, d)}
                onRemove={() => removeItem(i)}
              />
            ))}
          </ol>
          <div class="row">
            <button type="button" class="btn btn-primary" onClick={addItem} disabled={menu.items.length >= MAX_ITEMS} data-testid="add-item">
              ＋ 品目を追加
            </button>
            {menu.items.length >= MAX_ITEMS && <span class="small">品数の上限（{MAX_ITEMS} 品）です。メニューを分けてください。</span>}
            <button type="button" class="btn btn-danger push-right" onClick={clearAll}>
              すべて消す
            </button>
          </div>
          <p class="small">入力内容はこのブラウザに自動保存されます（再読み込みしても残ります）。</p>
        </div>
      </div>

      <div class="menu-side">
        <div class="panel no-print">
          <QrPanel menu={share} />
        </div>
        <div class="panel no-print">
          <h3>メニューを印刷</h3>
          <div class="row">
            <fieldset class="seg">
              <legend>用紙</legend>
              {(['A4', 'A5'] as Paper[]).map((p) => (
                <label key={p}>
                  <input type="radio" name="menu-paper" checked={paper === p} onChange={() => setPaper(p)} /> {p}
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
              <MenuSheet menu={share} paper={paper} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
