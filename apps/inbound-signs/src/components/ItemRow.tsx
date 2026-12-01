import { useState } from 'preact/hooks';
import { ALLERGENS } from '../data/allergens';
import { DIET_NOTE_IDS, PICTOGRAMS } from '../data/pictograms';
import { checkItem } from '../lib/consistency';
import { LIMITS, type Category, type MenuItem } from '../lib/menu';
import { kanaToRomaji } from '../lib/romaji';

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
  categories: Category[];
  canUp: boolean;
  canDown: boolean;
  onChange: (patch: Partial<MenuItem>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}

export function ItemRow({ index, item, categories, canUp, canDown, onChange, onMove, onRemove }: RowProps) {
  const [romajiMsg, setRomajiMsg] = useState('');
  const warnings = checkItem(item);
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
          <button type="button" class="btn btn-small" onClick={() => onMove(-1)} disabled={!canUp} aria-label={`#${index + 1} を上へ`}>
            ↑
          </button>
          <button type="button" class="btn btn-small" onClick={() => onMove(1)} disabled={!canDown} aria-label={`#${index + 1} を下へ`}>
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
        {categories.length > 0 && (
          <label>
            <span>カテゴリ</span>
            <select name="category" value={String(item.category)} onChange={(e) => onChange({ category: Number(e.currentTarget.value) })}>
              <option value="-1">（カテゴリなし）</option>
              {categories.map((c, i) => (
                <option key={i} value={String(i)}>
                  {c.ja}
                  {c.en ? ` / ${c.en}` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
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
        {item.pictograms.some((id) => DIET_NOTE_IDS.includes(id)) && (
          <p class="small diet-note">「使っていません」の表示は、調理器具や揚げ油の共用までは表していません（閲覧ページにも同じ注記が出ます）。</p>
        )}
        <p class="small">
          ※「ハラール」「コーシャ」などの語は、認証を受けたと受け取られるおそれがあり店舗が保証できないため使わず、使っていない食材だけを表示します。
        </p>
      </fieldset>
      {warnings.length > 0 && (
        <ul class="item-warnings" role="status" data-testid="item-warnings">
          {warnings.map((w) => (
            <li key={w.code}>⚠ {w.message}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

