import { SCENES, SCENE_GROUPS, sceneById } from '../data/scenes.ts';
import { useApp } from '../ctx.ts';
import { parseAmountInput } from '../lib/daiji.ts';
import { rangeOf, suggestAmount } from '../lib/soba.ts';

/** いま選んでいる場面・目安・金額（入力がなければ目安から選んだ額） */
export function useCurrent() {
  const { st } = useApp();
  const scene = sceneById(st.scene) ?? SCENES[0];
  const relation = scene.relations.find((r) => r.id === st.relation) ?? scene.relations[0];
  const axis = Math.min(st.axis, scene.axis.length - 1);
  const range = rangeOf(scene, relation.id, axis);
  const typed = parseAmountInput(st.amount);
  const suggested = suggestAmount(scene.id, range);
  const entered = st.amount.trim() !== '';
  const amount = entered ? typed : suggested;
  return { scene, relation, axis, range, typed, suggested, amount, entered, invalid: entered && (typed === null || typed < 1) };
}

/** 場面を変えたときに関係・軸・金額・表書きをそろえる */
export function useSceneSetter() {
  const { st, set } = useApp();
  return (id: string) => {
    if (id === st.scene) return;
    const s = sceneById(id);
    if (!s) return;
    set({ scene: id, relation: s.relations.some((r) => r.id === st.relation) ? st.relation : s.relations[0].id, axis: Math.min(st.axis, s.axis.length - 1), amount: '', omote: '' });
  };
}

/** 場面の選択（グループごとのボタン風ラジオ） */
export function ScenePicker() {
  const { st } = useApp();
  const setScene = useSceneSetter();
  return (
    <fieldset class="field scenes" data-testid="scenes">
      <legend>場面</legend>
      {SCENE_GROUPS.map((g) => (
        <div class="scene-group" key={g.label}>
          <p class="scene-group-h" aria-hidden="true">
            {g.label}
          </p>
          <div class="seg-row">
            {SCENES.filter((s) => g.kinds.includes(s.kind)).map((s) => (
              <label class={`seg-item scene-item kind-${s.kind}${s.id === st.scene ? ' is-on' : ''}`} key={s.id}>
                <input type="radio" name="scene" value={s.id} checked={s.id === st.scene} onChange={() => setScene(s.id)} />
                <span>{s.short}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
