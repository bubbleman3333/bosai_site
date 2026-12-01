import { useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { COLORS, MUSUBI, RELIGIONS, presetById, type Religion } from '../data/scenes.ts';
import { parseAmountInput, yen } from '../lib/daiji.ts';
import { OKAESHI_TYPES, RATES, jpDate, okaeshiCsv, okaeshiTiming, returnAmount, suggestRate, totals, type OkaeshiType, type Rate } from '../lib/okaeshi.ts';
import { newId } from '../lib/storage.ts';
import { Card, Note, Seg, SelectField, TextField, download } from './ui.tsx';

const TYPE_IDS = Object.keys(OKAESHI_TYPES) as OkaeshiType[];

export function Okaeshi() {
  const app = useApp();
  const { st, set, rows, setRows } = app;
  const type = st.okType;
  const t = OKAESHI_TYPES[type];
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [amountText, setAmountText] = useState('');
  const [rate, setRate] = useState<Rate | ''>('');
  const [err, setErr] = useState('');
  const amount = parseAmountInput(amountText);
  const useRate: Rate = rate || (amount ? suggestRate(type, amount) : t.defaultRate);
  const timing = okaeshiTiming(type, st.okDate, st.religion);
  const sum = totals(rows);

  const add = (e: Event) => {
    e.preventDefault();
    if (!name.trim()) return setErr('名前を入れてください。');
    if (!amount || amount < 1) return setErr('いただいた金額を数字で入れてください（例: 10000、1万）。');
    setErr('');
    setRows([...rows, { id: newId(), type, name: name.trim().slice(0, 40), relation: relation.trim().slice(0, 40), amount, rate: useRate, item: '', done: false }]);
    setName('');
    setRelation('');
    setAmountText('');
    setRate('');
    app.notify(`${name.trim()}さんを一覧に追加しました`);
    requestAnimationFrame(() => document.getElementById('ok-name')?.focus());
  };
  const update = (id: string, p: Partial<(typeof rows)[number]>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const toNoshi = () => {
    const p = presetById(type === 'koudengaeshi' && ['bukkyou', 'shinshuu', 'unknown'].includes(st.religion) ? 'kokorozashi' : t.preset)!;
    app.setNs({ preset: p.id, omote: type === 'koudengaeshi' && (st.religion === 'shintou' || st.religion === 'catholic' || st.religion === 'protestant') ? '偲草' : p.omote, musubi: p.musubi, color: p.color, noshi: p.noshi, usuzumi: false });
    app.go('noshi', 'noshi-omote');
  };

  return (
    <div class="stack">
      <Card title="お返しの種類と時期">
        <Seg label="種類" name="oktype" value={type} options={TYPE_IDS.map((id) => ({ v: id, label: OKAESHI_TYPES[id].label }))} onChange={(v) => set({ okType: v })} wrap testId="oktype" />
        <p>{t.explain}</p>
        <div class="grid2">
          <TextField type="date" label={t.dateLabel} value={st.okDate} onInput={(v) => set({ okDate: v })} testId="ok-date" />
          {type === 'koudengaeshi' && <SelectField<Religion> label="宗教・宗派" value={st.religion} options={RELIGIONS} onChange={(v) => set({ religion: v })} testId="ok-religion" />}
        </div>
        {timing.length > 0 ? (
          <ul class="timing" data-testid="timing">
            {timing.map((x) => (
              <li key={x.label}>
                <strong>{x.label}</strong>: {jpDate(x.from)}
                {x.to ? ` 〜 ${jpDate(x.to)}` : ''}
                <span class="small muted">{x.note}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p class="small muted">日付を入れると、贈る時期の目安を表示します。</p>
        )}
        <p class="small">
          表書き: {t.omote.join('・')}（{COLORS[presetById(t.preset)!.color].label}・{MUSUBI[presetById(t.preset)!.musubi].label}）
        </p>
        <div class="actions">
          <button type="button" class="btn" onClick={toNoshi} data-testid="ok-to-noshi">
            お返しののし紙を作る
          </button>
        </div>
      </Card>

      <Card title="いただいた人を追加">
        <form class="ok-form" onSubmit={add} data-testid="ok-form">
          <div class="grid4">
            <TextField id="ok-name" label="名前" value={name} onInput={setName} testId="ok-name" maxLength={40} />
            <TextField label="関係（任意）" value={relation} onInput={setRelation} testId="ok-relation" placeholder="叔父・友人など" maxLength={40} />
            <TextField label="いただいた金額（円）" value={amountText} onInput={setAmountText} inputMode="numeric" testId="ok-amount" placeholder="10000" maxLength={20} />
            <SelectField<Rate> label="割合" value={useRate} options={RATES.filter((r) => t.rates.includes(r.v))} onChange={setRate} testId="ok-rate" />
          </div>
          <p class="ok-preview" aria-live="polite" data-testid="ok-preview">
            {amount ? (
              <>
                お返しの目安: <strong>{yen(returnAmount(amount, useRate))}</strong> 前後
                {useRate !== t.defaultRate && !rate ? '（高額のため少なめの割合を提案しています）' : ''}
              </>
            ) : (
              '金額を入れると、お返しの目安を表示します（100 円単位に四捨五入）。'
            )}
          </p>
          {err && <Note level="ng">{err}</Note>}
          <button type="submit" class="btn primary" data-testid="ok-add">
            一覧に追加
          </button>
        </form>
      </Card>

      <Card title={`お返しの一覧（${rows.length} 人）`} testId="ok-list">
        {rows.length === 0 ? (
          <p class="muted">まだありません。上の欄から追加してください。一覧はこの端末に保存されます。</p>
        ) : (
          <>
            <ul class="rows">
              {rows.map((r) => (
                <li class={`row${r.done ? ' is-done' : ''}`} key={r.id} data-testid="ok-row">
                  <div class="row-main">
                    <p class="row-name">
                      {r.name}
                      {r.relation && <span class="muted">（{r.relation}）</span>}
                      <span class="chip">{OKAESHI_TYPES[r.type].label.replace(/（.*）/, '')}</span>
                    </p>
                    <p class="row-amount">
                      いただいた {yen(r.amount)} → お返し <strong data-testid="ok-row-return">{yen(returnAmount(r.amount, r.rate))}</strong>
                    </p>
                  </div>
                  <div class="row-edit">
                    <label class="mini">
                      <span>割合</span>
                      <select value={r.rate} onChange={(e) => update(r.id, { rate: (e.target as HTMLSelectElement).value as Rate })} aria-label={`${r.name}さんの割合`}>
                        {RATES.map((x) => (
                          <option key={x.v} value={x.v}>
                            {x.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label class="mini grow">
                      <span>品物・メモ</span>
                      <input type="text" value={r.item} maxLength={60} onInput={(e) => update(r.id, { item: (e.target as HTMLInputElement).value })} aria-label={`${r.name}さんの品物・メモ`} />
                    </label>
                    <label class="check">
                      <input type="checkbox" checked={r.done} onChange={(e) => update(r.id, { done: (e.target as HTMLInputElement).checked })} />
                      <span>
                        済み<span class="sr-only">（{r.name}さん）</span>
                      </span>
                    </label>
                    <button type="button" class="btn small ghost" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} aria-label={`${r.name}さんを一覧から消す`}>
                      消す
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <dl class="totals" data-testid="ok-totals">
              <div>
                <dt>いただいた合計</dt>
                <dd data-testid="ok-total-received">{yen(sum.received)}</dd>
              </div>
              <div>
                <dt>お返しの合計（目安）</dt>
                <dd data-testid="ok-total-returned">{yen(sum.returned)}</dd>
              </div>
              <div>
                <dt>済み</dt>
                <dd>
                  {sum.done} / {sum.count} 人
                </dd>
              </div>
            </dl>
          </>
        )}
        <div class="actions">
          <button type="button" class="btn" disabled={!rows.length} onClick={() => download(`okaeshi-${app.today}.csv`, okaeshiCsv(rows))} data-testid="ok-csv">
            CSV に書き出す
          </button>
          <button
            type="button"
            class="btn ghost danger-text"
            disabled={!rows.length}
            onClick={() => {
              if (confirm('お返しの一覧をすべて消しますか？')) setRows([]);
            }}
          >
            一覧をすべて消す
          </button>
        </div>
      </Card>
    </div>
  );
}
