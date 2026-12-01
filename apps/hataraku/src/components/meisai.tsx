import { CHECKLIST, SOURCES } from '../core/config.ts';
import { backupJson, defaultData, restoreJson } from '../core/store.ts';
import { useApp, useForm } from './ctx.ts';
import { ymLabel } from './kinmu.tsx';
import { Card, Disclaim, download, Note, pickFile, Seg, Src, TextIn } from './ui.tsx';

export function Meisai() {
  return (
    <>
      <Checklist />
      <PrintOpts />
      <DataCard />
      <Disclaim />
    </>
  );
}

function Checklist() {
  const { data, update, appsRoot } = useApp();
  const c = data.checklist;
  const done = CHECKLIST.filter((x) => c[x.id]).length;
  const groups = [...new Set(CHECKLIST.map((x) => x.group))];
  return (
    <Card title="給与明細のチェックリスト" id="meisai" lead="給与明細が届いたら、上から順に確かめましょう。チェックはこの端末に残ります（毎月「チェックを外す」で最初から）。" badge={`${done} / ${CHECKLIST.length}`}>
      {groups.map((g) => (
        <fieldset class="cl-group" key={g}>
          <legend>{g}</legend>
          {CHECKLIST.filter((x) => x.group === g).map((x) => (
            <label class={`cl ${c[x.id] ? 'on' : ''}`} key={x.id}>
              <input type="checkbox" checked={!!c[x.id]} data-testid={`cl-${x.id}`} onChange={(e) => update((d) => ({ ...d, checklist: { ...d.checklist, [x.id]: (e.currentTarget as HTMLInputElement).checked } }))} />
              <span>{x.text}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <div class="actions">
        <button type="button" class="btn small" disabled={!done} onClick={() => update((d) => ({ ...d, checklist: {} }))}>
          チェックを外す
        </button>
      </div>
      <p class="hint">
        残業代が合っているかは「残業代」の画面で、税・社会保険料を引いた手取りの目安は別のツールで確かめられます。
        <a href={`${appsRoot}tools/`}>ほかの無料ツール</a>
      </p>
      <p class="hint">
        困ったときの相談先: 会社の人事・総務、または <Src s={SOURCES.kantokusho} />
      </p>
    </Card>
  );
}

function PrintOpts() {
  const { data } = useApp();
  const [f, setF] = useForm('print', { what: 'both', name: '', note: '' });
  return (
    <Card title="印刷（A4 縦）" id="print-opts" lead={`${ymLabel(data.month)}の勤務表と、残業代の計算結果を A4 縦 1 枚に印刷します（PDF に保存もできます）。広告やボタンは印刷しません。`}>
      <Seg
        label="印刷するもの"
        value={f.what as 'both'}
        testid="p-what"
        options={[
          { value: 'both', label: '勤務表＋残業代' },
          { value: 'sheet', label: '勤務表だけ' },
          { value: 'pay', label: '残業代だけ' },
        ]}
        onChange={(v) => setF({ what: v })}
      />
      <div class="grid2">
        <TextIn label="氏名（印刷に出す・任意）" value={f.name} onChange={(v) => setF({ name: v })} max={30} testid="p-name" />
        <TextIn label="メモ（印刷の下に出す・任意）" value={f.note} onChange={(v) => setF({ note: v })} max={80} testid="p-note" />
      </div>
      <div class="actions">
        <button type="button" class="btn primary" data-testid="p-print" onClick={() => window.print()}>
          印刷する
        </button>
      </div>
      <p class="hint">月を変えるときは「勤務時間」の画面のタイムカードで月を選んでください。</p>
    </Card>
  );
}

function DataCard() {
  const { data, update, toast, today } = useApp();
  return (
    <Card title="データ（保存・バックアップ）" id="data" lead="入力した内容はこの端末のブラウザの中（localStorage）にだけ保存し、外部には送信しません。機種変更やブラウザの掃除に備えて、ときどきバックアップを保存してください。">
      <div class="actions">
        <button type="button" class="btn" data-testid="backup" onClick={() => download(`hataraku-backup-${today}.json`, backupJson(data), 'application/json')}>
          バックアップを保存
        </button>
        <button
          type="button"
          class="btn"
          data-testid="restore"
          onClick={async () => {
            const text = await pickFile('.json,application/json');
            if (!text) return;
            const d = restoreJson(text, today);
            if (!d) {
              toast('バックアップのファイルとして読めませんでした');
              return;
            }
            const before = data;
            update(() => d);
            toast('バックアップから戻しました', () => update(() => before));
          }}
        >
          バックアップから戻す
        </button>
        <button
          type="button"
          class="btn danger ghost"
          data-testid="clear-all"
          onClick={() => {
            const before = data;
            update(() => ({ ...defaultData(today), theme: before.theme }));
            toast('すべてのデータを消しました', () => update(() => before));
          }}
        >
          すべてのデータを消す
        </button>
      </div>
      <Note tone="info">記録の件数: タイムカード {Object.keys(data.days).length} 日分・有給 {data.leave.records.length} 件</Note>
    </Card>
  );
}
