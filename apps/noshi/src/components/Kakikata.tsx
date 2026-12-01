import { useApp } from '../ctx.ts';
import { COLORS, MUSUBI, RELIGIONS, SCENES, choujiColorNote, omotegakiFor, presetForScene, type Musubi, type Religion } from '../data/scenes.ts';
import { toDaiji, toKansuuji } from '../lib/daiji.ts';
import { oriText, satsuText } from '../lib/soba.ts';
import { Fragment } from 'preact';
import { Card, Check, CopyBtn, Note, Seg, SelectField, TextField } from './ui.tsx';
import { MusubiIcon } from './draw.tsx';
import { NakabukuroOmote, NakabukuroUra, Sotobukuro } from './Fukuro.tsx';
import { useCurrent, useSceneSetter } from './shared.tsx';

const GROUP: Record<string, string> = { iwai: 'お祝い', mimai: 'お見舞い・弔事', chouji: 'お見舞い・弔事', other: 'そのほか' };

export function Kakikata() {
  const app = useApp();
  const { st, set } = app;
  const setScene = useSceneSetter();
  const { scene, amount, invalid } = useCurrent();
  const chouji = scene.kind === 'chouji';
  const cands = omotegakiFor(scene.id, st.religion);
  const omote = st.omote || cands[0]?.text || '';
  const daiji = amount !== null && !invalid ? toDaiji(amount, { jitai: st.jitai, nari: st.nari, full: st.full }) : null;
  const daijiShin = amount !== null && !invalid ? toDaiji(amount, { jitai: st.jitai === 'kyuu' ? 'shin' : 'kyuu', nari: st.nari, full: st.full }) : null;
  const kanji = amount !== null && !invalid ? toKansuuji(amount) : null;

  const toNoshi = () => {
    const p = presetForScene(scene.id);
    app.setNs({ preset: p.id, omote, musubi: scene.musubi, color: scene.color, noshi: scene.noshi, usuzumi: scene.usuzumi, names: st.name.trim() ? [st.name.trim()] : app.ns.names });
    app.go('noshi', 'noshi-omote');
  };

  return (
    <div class="stack">
      <Card title="場面">
        <div class="grid2">
          <SelectField label="場面" value={scene.id} options={SCENES.map((s) => ({ v: s.id, label: s.label, group: GROUP[s.kind] }))} groups onChange={setScene} testId="k-scene" />
          {chouji && <SelectField<Religion> label="宗教・宗派" value={st.religion} options={RELIGIONS} onChange={(v) => set({ religion: v, omote: '' })} testId="religion" />}
        </div>
      </Card>

      <Card title="金額を大字（壱・弐・参）に" testId="daiji-card">
        <div class="grid2">
          <TextField id="kakikata-amount" label="包む金額（円）" value={st.amount} onInput={(v) => set({ amount: v })} inputMode="numeric" placeholder={amount ? String(amount) : '例: 30000'} testId="k-amount" hint="3万・30,000 のように入れられます" maxLength={20} />
          <div>
            <Seg label="字体" name="jitai" value={st.jitai} options={[{ v: 'kyuu', label: '旧字体（萬・圓）' }, { v: 'shin', label: '新字体（万・円）' }]} onChange={(v) => set({ jitai: v })} />
            <div class="checks">
              <Check label="「也」をつける" checked={st.nari} onChange={(v) => set({ nari: v })} testId="nari" />
              <Check label="四〜九・百も大字に（肆・陸・漆・捌・玖・佰）" checked={st.full} onChange={(v) => set({ full: v })} testId="full" />
            </div>
          </div>
        </div>
        {invalid && <Note level="ng">1 円以上、9 億 9,999 万円までの金額を数字で入れてください。</Note>}
        {daiji && (
          <div class="daiji-out">
            <p class="daiji-big" data-testid="daiji" lang="ja">
              {daiji}
            </p>
            <div class="actions">
              <CopyBtn text={daiji} label="大字をコピー" testId="copy-daiji" />
            </div>
            <p class="small muted">
              {st.jitai === 'kyuu' ? '新字体' : '旧字体'}なら「{daijiShin}」、普通の漢数字なら「{kanji}」。中袋に横書きの欄があるときは「{amount!.toLocaleString('ja-JP')}円」でもかまいません。
            </p>
          </div>
        )}
      </Card>

      <Card title="表書き" testId="omote-card">
        <fieldset class="field omote-list">
          <legend>
            {scene.short}
            {chouji ? `（${RELIGIONS.find((r) => r.v === st.religion)!.label}）` : ''}の表書き
          </legend>
          {cands.map((c, i) => (
            <label class={`omote-item${c.text === omote ? ' is-on' : ''}`} key={c.text}>
              <input type="radio" name="omote" value={c.text} checked={c.text === omote} onChange={() => set({ omote: c.text })} />
              <span class="omote-text">{c.text}</span>
              <span class="omote-note">
                {i === 0 && <span class="badge">おすすめ</span>}
                {c.note}
              </span>
            </label>
          ))}
        </fieldset>
        <TextField label="表書き（自由に書きかえ）" value={omote} onInput={(v) => set({ omote: v })} testId="omote" maxLength={12} />
        {chouji && <p class="small">{choujiColorNote(st.religion)}</p>}
      </Card>

      <Card title="袋に書く名前と住所">
        <div class="grid3">
          <TextField label="名前" value={st.name} onInput={(v) => set({ name: v })} placeholder="山田太郎" testId="k-name" autoComplete="name" maxLength={20} />
          <TextField label="郵便番号" value={st.zip} onInput={(v) => set({ zip: v })} placeholder="100-0001" testId="k-zip" inputMode="numeric" maxLength={10} />
          <TextField label="住所" value={st.address} onInput={(v) => set({ address: v })} placeholder="東京都千代田区1-2-3" testId="k-address" maxLength={60} />
        </div>
        <p class="small muted">名前と住所はこの端末にだけ保存されます。図の番地は縦書き用に漢数字にしています。</p>
      </Card>

      <Card title="書き方の図" testId="figures">
        <div class="figs">
          <figure>
            <Sotobukuro scene={scene} omote={omote} name={st.name} />
            <figcaption>
              <strong>外袋（表）</strong> 水引の上に表書き、下に名前（表書きより少し小さく）
            </figcaption>
          </figure>
          <figure>
            <NakabukuroOmote daiji={daiji ?? ''} />
            <figcaption>
              <strong>中袋（表）</strong> 中央に金額を縦書きの大字で
            </figcaption>
          </figure>
          <figure>
            <NakabukuroUra name={st.name} zip={st.zip} address={st.address} />
            <figcaption>
              <strong>中袋（裏）</strong> 左下に郵便番号・住所・名前
            </figcaption>
          </figure>
        </div>
      </Card>

      <Card title="水引の種類" testId="mizuhiki-card">
        <p>
          {scene.short}は <strong data-testid="musubi">{COLORS[scene.color].label}の{MUSUBI[scene.musubi].label}</strong>
          {scene.noshi ? '・のしつき' : '・のしなし'}が一般的です。
        </p>
        <div class="musubi-list">
          {(Object.keys(MUSUBI) as Musubi[]).map((m) => (
            <div class={`musubi${m === scene.musubi ? ' is-on' : ''}`} key={m} data-testid={`musubi-${m}`} aria-current={m === scene.musubi ? 'true' : undefined}>
              <MusubiIcon musubi={m} color={m === scene.musubi ? scene.color : 'kouhaku'} label={`${MUSUBI[m].label}の図`} />
              <p class="musubi-h">
                {MUSUBI[m].label}
                {m === scene.musubi && <span class="badge">この場面</span>}
              </p>
              <p class="small">{MUSUBI[m].meaning}</p>
              <p class="small muted">{MUSUBI[m].use}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="墨・お札・包み方">
        <dl class="facts">
          <dt>墨</dt>
          <dd data-testid="usuzumi">
            {scene.usuzumi
              ? '薄墨で書きます（悲しみの涙で墨が薄まった、急いで駆けつけた、という気持ちを表します）。薄墨の筆ペンが便利です。'
              : scene.kind === 'chouji'
                ? '四十九日以降の法要は、普通の濃い墨で書くのが一般的です（地域によっては薄墨のことも）。'
                : '濃い黒の墨（筆ペン・サインペン）で、楷書ではっきり書きます。薄墨は弔事用なので使いません。'}
          </dd>
          <dt>お札</dt>
          <dd>{satsuText(scene)}</dd>
          <dt>包み方</dt>
          <dd>{oriText(scene)}</dd>
          <dt>連名</dt>
          <dd>
            <Fragment>3 人までは右から目上の順に並べます。4 人以上は代表者の名前と「外一同」とし、全員の名前を書いた紙を中に入れます。会社名は名前の右に小さく書きます。</Fragment>
          </dd>
        </dl>
        <div class="actions">
          <button type="button" class="btn primary" onClick={toNoshi} data-testid="k-to-noshi">
            この表書きでのし紙を作る
          </button>
        </div>
      </Card>
    </div>
  );
}
