import { CUSTOM_ID, CUSTOM_MAX, CUSTOM_MIN, SPECS, SPEC_DISCLAIMER, fmt, headGuide, type PhotoSpec } from '../lib/specs.ts';
import { NumberField } from './ui.tsx';

const GROUPS: Array<{ id: PhotoSpec['group']; name: string }> = [
  { id: 'japan', name: '身分証・申請' },
  { id: 'exam', name: '受験・就活' },
  { id: 'visa', name: 'ビザ（査証）' },
];

export function SizePanel(props: { spec: PhotoSpec; custom: { w: number; h: number }; onSpec: (id: string) => void; onCustom: (c: { w: number; h: number }) => void }) {
  const s = props.spec;
  const gd = headGuide(s);
  const item = (id: string, name: string, dims: string) => (
    <label key={id} class={`size-item${s.id === id ? ' on' : ''}`}>
      <input type="radio" name="spec" value={id} checked={s.id === id} onChange={() => props.onSpec(id)} />
      <span class="size-name">{name}</span>
      <span class="size-dims">{dims}</span>
    </label>
  );
  return (
    <div class="size-panel">
      <fieldset class="size-list">
        <legend>写真のサイズ</legend>
        {GROUPS.map((g) => (
          <div key={g.id} class="size-group">
            <p class="size-group-h">{g.name}</p>
            {SPECS.filter((x) => x.group === g.id).map((x) => item(x.id, x.name, `縦${fmt(x.h)}×横${fmt(x.w)}mm`))}
          </div>
        ))}
        <div class="size-group">
          <p class="size-group-h">そのほか</p>
          {item(CUSTOM_ID, '自由サイズ（mm 指定）', s.id === CUSTOM_ID ? `縦${fmt(s.h)}×横${fmt(s.w)}mm` : '10〜120 mm')}
        </div>
      </fieldset>
      {s.id === CUSTOM_ID && (
        <div class="row2">
          <NumberField label="横（mm）" value={props.custom.w} min={CUSTOM_MIN} max={CUSTOM_MAX} step={0.1} unit="mm" testId="custom-w" onChange={(w) => props.onCustom({ ...props.custom, w })} />
          <NumberField label="縦（mm）" value={props.custom.h} min={CUSTOM_MIN} max={CUSTOM_MAX} step={0.1} unit="mm" testId="custom-h" onChange={(h) => props.onCustom({ ...props.custom, h })} />
        </div>
      )}
      <div class="spec-info" data-testid="spec-info">
        <p class="spec-title">
          <strong>{s.name}</strong>：縦 {fmt(s.h)} × 横 {fmt(s.w)} mm
        </p>
        {s.head && (
          <p>
            顔の大きさ（頭頂〜あご）の目安: {fmt(s.head[0])}〜{fmt(s.head[1])} mm
            {s.top ? `／頭頂から上端まで ${fmt(s.top[0])}〜${fmt(s.top[1])} mm` : ''}
          </p>
        )}
        {gd.estimated && <p>編集画面の頭頂・あごの線は、写真の高さから計算した目安です。</p>}
        <p>{s.note}</p>
        <p class="spec-source">参考: {s.source}</p>
        <p class="spec-note">{SPEC_DISCLAIMER}</p>
      </div>
    </div>
  );
}
