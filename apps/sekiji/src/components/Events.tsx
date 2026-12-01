import { useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { backupJson, newEvent, newId, parseBackup, sampleEvent, VENUE_PRESETS } from '../lib/store.ts';
import { fitSeats } from '../lib/venue.ts';
import { KIND_LABEL, type EventKind, type SekijiEvent } from '../lib/types.ts';
import { Card, download } from './ui.tsx';

const stamp = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function Events(p: { events: SekijiEvent[]; currentId: string; onSelect: (id: string) => void; onChange: (list: SekijiEvent[], nextId?: string) => void }) {
  const { ev, update, notify } = useApp();
  const [kind, setKind] = useState<EventKind>('wedding');
  const [label, setLabel] = useState('');
  const [msg, setMsg] = useState('');

  const add = (e: SekijiEvent) => {
    p.onChange([...p.events, e], e.id);
    notify(`「${e.label}」を作りました`);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const list = parseBackup(await f.text());
    if (!list || !list.length) {
      setMsg('読み込めませんでした。Sekiji のバックアップ（JSON）を選んでください。');
      return;
    }
    // 同じ id のイベントは上書き、それ以外は追加
    const ids = new Set(list.map((e) => e.id));
    const merged = [...p.events.filter((e) => !ids.has(e.id)), ...list];
    p.onChange(merged, list[0].id);
    setMsg(`${list.length} 件のイベントを読み込みました（同じイベントは上書き）。`);
    notify('バックアップから復元しました');
  };

  return (
    <div class="stack">
      <Card title="このイベントの情報" id="cur-h">
        <div class="form-grid">
          <div class="field">
            <label for="ev-label">イベントの名前（一覧に出す）</label>
            <input id="ev-label" value={ev.label} maxLength={40} onInput={(e) => update((x) => ({ ...x, label: (e.target as HTMLInputElement).value }), 'label')} data-testid="ev-label" />
          </div>
          <div class="field">
            <label for="ev-kind">種類</label>
            <select
              id="ev-kind"
              value={ev.kind}
              onChange={(e) => {
                const k = (e.target as HTMLSelectElement).value as EventKind;
                update((x) => ({ ...x, kind: k }));
              }}
            >
              {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
            <small class="hint">結婚式では「新郎側・新婦側」と高砂が使えます。</small>
          </div>
        </div>
        <p class="small muted">
          招待客 {ev.guests.length} 人・最後の変更 {stamp(ev.updatedAt)}
        </p>
      </Card>

      <Card title={`保存したイベント（${p.events.length} 件）`} id="evs-h">
        <ul class="ev-list" data-testid="ev-list">
          {p.events.map((e) => (
            <li key={e.id} class={e.id === p.currentId ? 'is-current' : ''}>
              <div>
                <strong>{e.label}</strong>
                <small>
                  {KIND_LABEL[e.kind]}・{e.guests.length} 人・{stamp(e.updatedAt)}
                </small>
              </div>
              <div class="ev-acts">
                {e.id === p.currentId ? (
                  <span class="tag">編集中</span>
                ) : (
                  <button type="button" class="btn small" onClick={() => p.onSelect(e.id)} aria-label={`「${e.label}」を開く`}>
                    開く
                  </button>
                )}
                <button
                  type="button"
                  class="btn small ghost"
                  aria-label={`「${e.label}」を複製`}
                  onClick={() => add({ ...structuredClone(e), id: newId('e'), label: `${e.label}のコピー`, updatedAt: Date.now() })}
                >
                  複製
                </button>
                <button
                  type="button"
                  class="btn small ghost"
                  aria-label={`「${e.label}」を削除`}
                  disabled={p.events.length <= 1}
                  onClick={() => {
                    if (!confirm(`「${e.label}」を削除しますか？（招待客リストと席も消えます）`)) return;
                    const rest = p.events.filter((x) => x.id !== e.id);
                    p.onChange(rest, e.id === p.currentId ? rest[0].id : undefined);
                    notify(`「${e.label}」を削除しました`);
                  }}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="新しいイベントを作る" id="new-h">
        <form
          class="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            const x = newEvent(kind, label.trim());
            x.venue = VENUE_PRESETS[kind];
            x.seats = fitSeats([], x.venue).seats;
            add(x);
            setLabel('');
          }}
        >
          <div class="field">
            <label for="new-kind">種類</label>
            <select id="new-kind" value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value as EventKind)}>
              {(Object.keys(KIND_LABEL) as EventKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="new-label">名前</label>
            <input id="new-label" value={label} maxLength={40} placeholder="例: 二次会・忘年会・定例会議" onInput={(e) => setLabel((e.target as HTMLInputElement).value)} />
          </div>
          <div class="actions">
            <button type="submit" class="btn primary" data-testid="new-event">
              作る
            </button>
            <button type="button" class="btn" onClick={() => add(sampleEvent())} data-testid="sample-event">
              見本の披露宴（架空）を作る
            </button>
          </div>
        </form>
      </Card>

      <Card title="バックアップ（JSON）" id="bk-h">
        <p class="small">
          すべてのイベント（招待客・席・デザイン）を 1 つのファイルに保存します。別の端末やブラウザに移すときや、念のための控えに使ってください。ファイルはこの端末に保存され、外部には送信しません。
        </p>
        <div class="actions">
          <button
            type="button"
            class="btn"
            data-testid="backup"
            onClick={() => {
              const d = new Date();
              download(`sekiji-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`, backupJson(p.events), 'application/json');
            }}
          >
            バックアップを保存
          </button>
          <label class="btn file-btn">
            バックアップから復元
            <input type="file" accept=".json,application/json" class="sr-only" data-testid="restore" onChange={(e) => onFile((e.target as HTMLInputElement).files?.[0])} />
          </label>
        </div>
        <p class="status" role="status" data-testid="restore-msg">
          {msg}
        </p>
      </Card>
    </div>
  );
}
