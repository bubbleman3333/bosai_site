import { useApp } from '../ctx.ts';
import { presetForScene, rangeText } from '../data/scenes.ts';
import { toDaiji, yen } from '../lib/daiji.ts';
import { checkAmount, oriText, satsuText } from '../lib/soba.ts';
import { newId } from '../lib/storage.ts';
import { Card, Note, Seg, TextField } from './ui.tsx';
import { ScenePicker, useCurrent } from './shared.tsx';

export function Soba() {
  const app = useApp();
  const { st, set } = app;
  const { scene, relation, axis, range, amount, entered, invalid, suggested } = useCurrent();
  const notices = amount !== null && !invalid ? checkAmount(scene.id, amount, range) : [];
  const where = [scene.short, relation.label, scene.axis.length > 1 ? scene.axis[axis] : ''].filter(Boolean).join('・');

  const toNoshi = () => {
    const p = presetForScene(scene.id);
    app.setNs({ preset: p.id, omote: st.omote || p.omote, musubi: scene.musubi, color: scene.color, noshi: scene.noshi, usuzumi: scene.usuzumi });
    app.go('noshi', 'noshi-omote');
  };
  const toKiroku = () => {
    if (amount === null || invalid) return;
    app.setKiroku([{ id: newId(), date: app.today, dir: 'gave', person: '', scene: scene.id, amount, memo: relation.label, at: Date.now() }, ...app.kiroku]);
    app.notify('記録帳に入れました（相手の名前は「記録帳」で書き足せます）');
  };

  return (
    <div class="stack">
      <Card title="場面と相手を選ぶ">
        <ScenePicker />
        <Seg label="相手との関係" name="relation" value={relation.id} options={scene.relations.map((r) => ({ v: r.id, label: r.label }))} onChange={(v) => set({ relation: v, amount: '' })} wrap testId="relations" />
        {scene.axis.length > 1 && (
          <Seg label={scene.axisLabel} name="axis" value={String(axis)} options={scene.axis.map((a, i) => ({ v: String(i), label: a }))} onChange={(v) => set({ axis: Number(v), amount: '' })} wrap testId="axis" />
        )}
      </Card>

      <Card title="金額の目安" class="result" testId="result">
        <p class="range-caption">{where}の一般的な目安</p>
        <p class="range-big" data-testid="range" aria-live="polite">
          {range ? rangeText(range) : 'この組み合わせの目安はありません'}
        </p>
        <p class="small muted">目安は一般的な例です。地域・家の考え方・付き合いの深さで変わります。断定するものではありません。</p>
        <div class="amount-row">
          <TextField label="包む金額（円）" value={st.amount} onInput={(v) => set({ amount: v })} inputMode="numeric" placeholder={suggested ? String(suggested) : '例: 10000'} testId="amount" hint={entered ? '3万・30,000 のように入れられます' : suggested ? `入れないときは ${yen(suggested)} で表示しています` : '3万・30,000 のように入れられます'} maxLength={20} />
          {amount !== null && !invalid && (
            <p class="daiji-mini">
              中袋には <strong data-testid="soba-daiji">{toDaiji(amount, { jitai: st.jitai, nari: st.nari, full: st.full })}</strong>
            </p>
          )}
        </div>
        <div class="notices" data-testid="notices" aria-live="polite">
          {invalid && <Note level="ng">1 円以上の金額を数字で入れてください（例: 30000、3万）。</Note>}
          {notices.map((n) => (
            <Note key={n.code} level={n.level} testId={`notice-${n.code}`}>
              {n.text}
            </Note>
          ))}
        </div>
        <div class="actions">
          <button type="button" class="btn primary" onClick={() => app.go('kakikata', 'kakikata-amount')} data-testid="to-kakikata">
            書き方を見る（大字・表書き）
          </button>
          <button type="button" class="btn" onClick={toNoshi} data-testid="soba-to-noshi">
            のし紙を作る
          </button>
          <button type="button" class="btn ghost" onClick={toKiroku} disabled={amount === null || invalid} data-testid="to-kiroku">
            記録帳に入れる
          </button>
        </div>
      </Card>

      <Card title={`${scene.short}のマナー`}>
        <dl class="facts">
          <dt>お札</dt>
          <dd>{satsuText(scene)}</dd>
          <dt>渡す時期</dt>
          <dd>{scene.timing}</dd>
          <dt>袋</dt>
          <dd>{scene.fukuro}</dd>
          <dt>包み方</dt>
          <dd>{oriText(scene)}</dd>
          <dt>お返し</dt>
          <dd>{scene.okaeshi}</dd>
        </dl>
        {scene.notes.length > 0 && (
          <ul class="tips">
            {scene.notes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </Card>

      <details class="card table-card" data-testid="soba-table">
        <summary>{scene.short}の早見表（関係{scene.axisLabel ? ` × ${scene.axisLabel}` : '別'}）</summary>
        <div class="table-wrap" tabindex={0} role="region" aria-label={`${scene.short}の早見表`}>
          <table class="table">
            <thead>
              <tr>
                <th scope="col">相手との関係</th>
                {scene.axis.map((a, i) => (
                  <th scope="col" key={i}>
                    {a || '目安'}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scene.relations.map((r) => (
                <tr key={r.id} class={r.id === relation.id ? 'is-on' : undefined}>
                  <th scope="row">{r.label}</th>
                  {r.ranges.map((rg, i) => (
                    <td key={i} class={r.id === relation.id && i === axis ? 'is-cell' : undefined}>
                      {rangeText(rg)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
