import { POWER_LABEL, type PowerType } from '../core/calc.ts';
import { summarize } from '../core/fuel.ts';
import { reminders, type Remind } from '../core/remind.ts';
import { MAX_CARS, backupJson, defaultData, emptyCar, restoreJson, type Car, type Maint } from '../core/store.ts';
import { KIND_LABEL, type CarKind } from '../core/tax.ts';
import { useApp } from './ctx.ts';
import { Card, Note, Num, Select, TextIn, download, fmt, pickFile } from './ui.tsx';

const STATUS_LABEL = { over: '期限切れ', soon: 'もうすぐ', ok: 'まだ先' } as const;

export function RemindList({ items, testid }: { items: Remind[]; testid?: string }) {
  return (
    <ul class="remind-list" data-testid={testid}>
      {items.map((r) => (
        <li key={r.id} class={`rm ${r.status}`} data-remind={r.id}>
          <span class={`rm-st ${r.status}`}>{STATUS_LABEL[r.status]}</span>
          <span class="rm-label">{r.label}</span>
          <span class="rm-text">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** 開いたときに出す、近い予定・期限切れのお知らせ（通知は送らない） */
export function RemindBanner() {
  const { car, today, go } = useApp();
  const items = reminders(car, today, summarize(car.fills).lastOdo).filter((r) => r.status !== 'ok');
  if (!items.length) return null;
  return (
    <section class="remind-banner" aria-labelledby="rb-h" data-testid="remind-banner">
      <h2 id="rb-h" class="rb-h">
        {car.name}の予定（{items.length} 件）
      </h2>
      <RemindList items={items} />
      <button type="button" class="link-btn" onClick={() => go('memo', 'mente')}>
        点検・メンテの予定を見る・直す
      </button>
    </section>
  );
}

export function Memo() {
  const { data, update, car, updateCar, toast, today } = useApp();
  const s = summarize(car.fills);
  const items = reminders(car, today, s.lastOdo);
  const m = car.maint;
  const setM = (patch: Partial<Maint>) => updateCar((c) => ({ ...c, maint: { ...c.maint, ...patch } }));
  const setCar = (patch: Partial<Car>) => updateCar((c) => ({ ...c, ...patch }));
  const ty = Number(today.slice(0, 4));
  const [ry, rm] = car.firstReg ? car.firstReg.split('-').map(Number) : [0, 0];

  const addCar = () => {
    if (data.cars.length >= MAX_CARS) return toast(`車は ${MAX_CARS} 台まで登録できます`);
    const c = emptyCar({ name: `車 ${data.cars.length + 1}` });
    update((d) => ({ ...d, cars: [...d.cars, c], carId: c.id }));
    toast(`「${c.name}」を追加しました。名前や排気量を入れてください`);
  };
  const removeCar = () => {
    if (data.cars.length <= 1) return toast('最後の 1 台は削除できません。記録を消すときは「すべてのデータを削除」を使ってください');
    const before = data;
    update((d) => {
      const cars = d.cars.filter((c) => c.id !== car.id);
      return { ...d, cars, carId: cars[0].id };
    });
    toast(`「${car.name}」と記録を削除しました`, () => update(() => before));
  };
  const exportJson = () => {
    download(`kuruma-backup-${today}.json`, backupJson(data), 'application/json');
    toast('バックアップを保存しました');
  };
  const importJson = async () => {
    const text = await pickFile('.json,application/json');
    if (text === null) return;
    const d = restoreJson(text);
    if (!d) return toast('このファイルは読み込めませんでした（Kuruma のバックアップを選んでください）');
    const before = data;
    update(() => ({ ...d, theme: before.theme }));
    toast(`バックアップから戻しました（車 ${d.cars.length} 台・記録 ${d.cars.reduce((n, c) => n + c.fills.length, 0)} 件）`, () => update(() => before));
  };
  const clearAll = () => {
    if (!confirm('この端末に保存した車・給油の記録・入力をすべて削除します。よろしいですか？')) return;
    const before = data;
    update(() => ({ ...defaultData(), theme: before.theme }));
    toast('すべてのデータを削除しました', () => update(() => before));
  };

  return (
    <div class="stack">
      <Card title={`点検・メンテナンスの予定（${car.name}）`} id="mente" lead="車検・点検・オイル交換・タイヤ交換・保険の満期を入れておくと、このページを開いたときに近い予定と期限切れを上に表示します。通知やメールは送りません。">
        {items.length ? <RemindList items={items} testid="remind-list" /> : <p class="empty">日付を入れると、ここに予定が並びます。</p>}
        <div class="grid">
          <TextIn label="車検の満了日" type="date" value={m.shaken} onChange={(v) => setM({ shaken: v })} testid="m-shaken" hint="車検証・フロントガラスのステッカー" />
          <TextIn label="次の法定点検（12 か月点検）" type="date" value={m.tenken} onChange={(v) => setM({ tenken: v })} testid="m-tenken" />
          <TextIn label="任意保険の満期日" type="date" value={m.hoken} onChange={(v) => setM({ hoken: v })} testid="m-hoken" />
          <TextIn label="次のタイヤ交換（履き替え）" type="date" value={m.tire} onChange={(v) => setM({ tire: v })} testid="m-tire" hint="スタッドレスへの履き替えなど" />
        </div>
      </Card>

      <Card title="オイル交換の時期" id="oil" lead="前回の交換の日と走行距離を入れると、次の交換の目安（日付と距離の早いほう）を出します。目安の距離・期間は車の取扱説明書で確かめてください。">
        <div class="grid">
          <TextIn label="前回のオイル交換の日" type="date" value={m.oilDate} onChange={(v) => setM({ oilDate: v })} testid="m-oildate" />
          <Num label="前回の交換のときの走行距離" unit="km" value={m.oilOdo} onChange={(v) => setM({ oilOdo: v })} testid="m-oilodo" max={9_999_999} hint={s.lastOdo !== null ? `最新の給油記録: ${s.lastOdo.toLocaleString('ja-JP')} km` : undefined} />
          <Num label="交換の目安（距離）" unit="km ごと" value={m.oilKm} onChange={(v) => setM({ oilKm: v })} testid="m-oilkm" max={100000} />
          <Num label="交換の目安（期間）" unit="か月ごと" value={m.oilMonths} onChange={(v) => setM({ oilMonths: v })} testid="m-oilmonths" max={60} />
        </div>
        <div class="actions">
          <button
            type="button"
            class="btn"
            data-testid="oil-today"
            onClick={() => {
              setM({ oilDate: today, oilOdo: s.lastOdo ?? m.oilOdo });
              toast('今日オイル交換したことにしました');
            }}
          >
            今日交換した
          </button>
        </div>
        <Note>よく言われる目安は、ガソリン車で 5,000〜15,000 km または 6 か月〜1 年ごと（車種・オイル・乗り方で違います）。短い距離ばかり走る・坂道が多いなどの「シビアコンディション」では早めの交換がすすめられます。</Note>
      </Card>

      <Card title="車の登録" id="cars" lead="車ごとに給油の記録と予定を分けて保存します。税の計算に使う情報も入れておけます。">
        <div class="grid">
          <Select label="選んでいる車" testid="m-car" value={car.id} options={data.cars.map((c) => ({ value: c.id, label: `${c.name}（記録 ${c.fills.length} 件）` }))} onChange={(v) => update((d) => ({ ...d, carId: v }))} />
          <TextIn label="車の名前" value={car.name} onChange={(v) => setCar({ name: v.slice(0, 30) || '' })} testid="car-name" max={30} />
          <Select label="車の区分" value={car.kind} options={(Object.keys(KIND_LABEL) as CarKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} onChange={(v) => setCar({ kind: v })} testid="car-kind" />
          <Select label="動力" value={car.power} options={(Object.keys(POWER_LABEL) as PowerType[]).map((k) => ({ value: k, label: POWER_LABEL[k] }))} onChange={(v) => setCar({ power: v })} testid="car-power" />
          {car.kind === 'futsu' && car.power !== 'ev' && <Num label="総排気量" unit="cc" value={car.cc} onChange={(v) => setCar({ cc: v })} testid="car-cc" max={20000} />}
          {car.kind === 'futsu' && <Num label="車両重量" unit="トン" digits={2} value={car.weight} onChange={(v) => setCar({ weight: v })} testid="car-weight" max={10} />}
          <Select
            label="初回登録の年"
            value={ry}
            options={[{ value: 0, label: '未入力' }, ...Array.from({ length: ty - 1989 }, (_, i) => ({ value: ty - i, label: `${ty - i}年` }))]}
            onChange={(v) => setCar({ firstReg: v ? `${v}-${String(rm || 1).padStart(2, '0')}` : '' })}
            testid="car-regy"
          />
          {ry > 0 && <Select label="初回登録の月" value={rm} options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1}月` }))} onChange={(v) => setCar({ firstReg: `${ry}-${String(v).padStart(2, '0')}` })} testid="car-regm" />}
        </div>
        <div class="actions">
          <button type="button" class="btn" onClick={addCar} data-testid="car-add">
            車を追加
          </button>
          <button type="button" class="btn ghost danger" onClick={removeCar} data-testid="car-remove">
            この車を削除
          </button>
        </div>
      </Card>

      <Card title="バックアップと復元" id="backup" lead="記録はこの端末のブラウザ（localStorage）にだけ保存しています。機種変更やブラウザのデータ削除に備えて、ときどきバックアップ（JSON ファイル）を保存してください。">
        <div class="actions">
          <button type="button" class="btn primary" onClick={exportJson} data-testid="backup-export">
            バックアップを保存
          </button>
          <button type="button" class="btn" onClick={importJson} data-testid="backup-import">
            バックアップから戻す
          </button>
          <button type="button" class="btn ghost danger" onClick={clearAll} data-testid="clear-all">
            すべてのデータを削除
          </button>
        </div>
        <p class="hint">
          保存しているもの: 車 {data.cars.length} 台・給油の記録 {fmt(data.cars.reduce((n, c) => n + c.fills.length, 0), 0)} 件・各画面の入力。ファイルはこの端末に保存され、どこにも送信しません。
        </p>
      </Card>
    </div>
  );
}
