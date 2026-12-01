import { useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { SCENES } from '../data/scenes.ts';
import { parseAmountInput, yen } from '../lib/daiji.ts';
import { DIR_LABEL, filterKiroku, kirokuCsv, kirokuTotals, sceneLabel, type Dir } from '../lib/kiroku.ts';
import { jpDate, suggestRate, type OkaeshiType } from '../lib/okaeshi.ts';
import { newId } from '../lib/storage.ts';
import { Card, Note, Seg, SelectField, TextField, download } from './ui.tsx';

const SCENE_OPTS = [...SCENES.map((s) => ({ v: s.id, label: s.short })), { v: 'other', label: 'そのほか' }];
const OK_TYPE: Record<string, OkaeshiType> = { kouden: 'koudengaeshi', houji: 'koudengaeshi', omimai: 'kaiki' };

export function Kiroku() {
  const app = useApp();
  const { kiroku, setKiroku, st } = app;
  const [date, setDate] = useState(app.today);
  const [dir, setDir] = useState<Dir>('got');
  const [person, setPerson] = useState('');
  const [scene, setScene] = useState(st.scene || 'goshugi');
  const [amountText, setAmountText] = useState('');
  const [memo, setMemo] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Dir | 'all'>('all');
  const list = filterKiroku(kiroku, q, filter);
  const sum = kirokuTotals(list);

  const add = (e: Event) => {
    e.preventDefault();
    const amount = amountText.trim() ? parseAmountInput(amountText) : 0;
    if (!person.trim()) return setErr('相手の名前を入れてください。');
    if (amount === null || amount < 0) return setErr('金額は数字で入れてください（品物だけなら空でかまいません）。');
    setErr('');
    setKiroku([{ id: newId(), date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : app.today, dir, person: person.trim().slice(0, 40), scene, amount, memo: memo.trim().slice(0, 100), at: Date.now() }, ...kiroku]);
    setPerson('');
    setAmountText('');
    setMemo('');
    app.notify('記録しました');
  };
  const toOkaeshi = (id: string) => {
    const e = kiroku.find((x) => x.id === id);
    if (!e) return;
    const type = OK_TYPE[e.scene] ?? 'uchiiwai';
    app.setRows([...app.rows, { id: newId(), type, name: e.person, relation: e.memo.slice(0, 40), amount: e.amount, rate: suggestRate(type, e.amount), item: '', done: false }]);
    app.set({ okType: type });
    app.notify(`${e.person}さんをお返しの一覧に入れました`);
  };

  return (
    <div class="stack">
      <Card title="記録する">
        <form onSubmit={add} data-testid="kiroku-form">
          <Seg label="向き" name="kdir" value={dir} options={[{ v: 'got', label: 'いただいた' }, { v: 'gave', label: '贈った' }]} onChange={setDir} />
          <div class="grid3">
            <TextField type="date" label="日付" value={date} onInput={setDate} testId="kiroku-date" />
            <TextField label="相手" value={person} onInput={setPerson} testId="kiroku-person" maxLength={40} />
            <SelectField label="場面" value={scene} options={SCENE_OPTS} onChange={setScene} testId="kiroku-scene" />
            <TextField label="金額（円）" value={amountText} onInput={setAmountText} inputMode="numeric" testId="kiroku-amount" placeholder="品物だけなら空で" maxLength={20} />
            <TextField label="品物・メモ" value={memo} onInput={setMemo} testId="kiroku-memo" maxLength={100} />
          </div>
          {err && <Note level="ng">{err}</Note>}
          <button type="submit" class="btn primary" data-testid="kiroku-add">
            記録する
          </button>
        </form>
      </Card>

      <Card title={`記録帳（${kiroku.length} 件）`} testId="kiroku-list">
        <div class="grid2">
          <TextField type="search" id="kiroku-q" label="検索（名前・場面・メモ・金額）" value={q} onInput={setQ} testId="kiroku-q" hint="/ キーでここに移れます" />
          <Seg label="表示" name="kfilter" value={filter} options={[{ v: 'all', label: 'すべて' }, { v: 'got', label: 'いただいた' }, { v: 'gave', label: '贈った' }]} onChange={setFilter} />
        </div>
        <p class="kiroku-sum" aria-live="polite" data-testid="kiroku-sum">
          {list.length} 件 ・ いただいた {yen(sum.got)} ・ 贈った {yen(sum.gave)}
        </p>
        {list.length === 0 ? (
          <p class="muted">{kiroku.length ? '見つかりませんでした。' : 'まだ記録がありません。いつ・誰に・いくら、を残しておくと、お返しや次のお祝いのときに迷いません。'}</p>
        ) : (
          <ul class="rows">
            {list.map((e) => (
              <li class={`row dir-${e.dir}`} key={e.id} data-testid="kiroku-row">
                <div class="row-main">
                  <p class="row-name">
                    <span class={`chip chip-${e.dir}`}>{DIR_LABEL[e.dir]}</span> {e.person || '（相手未入力）'}
                    <span class="chip">{sceneLabel(e.scene)}</span>
                  </p>
                  <p class="row-amount">
                    {e.date ? jpDate(e.date) : '日付なし'} ・ <strong>{e.amount ? yen(e.amount) : '金額なし'}</strong>
                    {e.memo && <span class="muted"> ・ {e.memo}</span>}
                  </p>
                </div>
                <div class="row-edit">
                  {e.dir === 'got' && e.amount > 0 && (
                    <button type="button" class="btn small" onClick={() => toOkaeshi(e.id)} aria-label={`${e.person}さんをお返しの一覧へ`}>
                      お返しの一覧へ
                    </button>
                  )}
                  <button type="button" class="btn small ghost" onClick={() => setKiroku(kiroku.filter((x) => x.id !== e.id))} aria-label={`${e.person || '相手未入力'}の記録を消す`}>
                    消す
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div class="actions">
          <button type="button" class="btn" disabled={!kiroku.length} onClick={() => download(`kiroku-${app.today}.csv`, kirokuCsv(list))} data-testid="kiroku-csv">
            表示中の記録を CSV に書き出す
          </button>
        </div>
      </Card>
    </div>
  );
}
