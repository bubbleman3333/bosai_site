import { useEffect, useState } from 'preact/hooks';
import { renderToCanvas } from '../lib/draw.ts';
import { KINDS } from '../lib/payload.ts';
import type { HistoryItem } from '../lib/storage.ts';
import { Check } from './ui.tsx';

function Thumb({ item }: { item: HistoryItem }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let stop = false;
    renderToCanvas(item.payload, { ...item.design, label: '' }, 96)
      .then((r) => !stop && setSrc(r.canvas.toDataURL()))
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [item.id, item.at]);
  return src ? <img src={src} alt="" width="56" height="56" class="h-thumb" /> : <span class="h-thumb" />;
}

export function History(props: {
  items: HistoryItem[];
  setItems: (h: HistoryItem[]) => void;
  onOpen: (h: HistoryItem) => void;
  enabled: boolean;
  setEnabled: (v: boolean) => void;
}) {
  const [q, setQ] = useState('');
  const shown = props.items.filter((h) => !q || h.summary.includes(q) || h.payload.includes(q));
  const fmt = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <div class="history">
      <div class="history-bar">
        <div class="field">
          <label for="h-search">履歴を検索</label>
          <input id="h-search" type="search" value={q} placeholder="URL・名前など" onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        </div>
        <Check label="保存・コピーした QR コードを履歴に残す" checked={props.enabled} onChange={props.setEnabled} hint="履歴はこの端末のブラウザにだけ保存され、外部には送信されません。" />
      </div>
      {props.items.length === 0 ? (
        <p class="empty-note">まだ履歴はありません。「作る」で QR コードを保存・コピーすると、ここに残ります（最大 50 件、ピン留めしたものは消えません）。</p>
      ) : (
        <>
          <ul class="h-list" data-testid="history-list">
            {shown.map((h) => (
              <li key={h.id} class={h.pinned ? 'pinned' : undefined}>
                <Thumb item={h} />
                <div class="h-main">
                  <p class="h-sum">{h.summary}</p>
                  <p class="h-meta">
                    {KINDS.find((k) => k.id === h.kind)?.short}・{fmt.format(new Date(h.at))}
                    {h.pinned && '・📌 ピン留め'}
                  </p>
                </div>
                <div class="h-acts">
                  <button type="button" class="btn small" onClick={() => props.onOpen(h)}>
                    開く
                  </button>
                  <button type="button" class="btn small ghost" aria-pressed={!!h.pinned} onClick={() => props.setItems(props.items.map((x) => (x.id === h.id ? { ...x, pinned: !x.pinned } : x)))}>
                    {h.pinned ? 'ピンを外す' : 'ピン留め'}
                  </button>
                  <button type="button" class="btn small ghost" aria-label={`「${h.summary}」を削除`} onClick={() => props.setItems(props.items.filter((x) => x.id !== h.id))}>
                    削除
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p class="empty-note">「{q}」に一致する履歴はありません。</p>}
          <button
            type="button"
            class="btn small danger"
            onClick={() => {
              if (confirm('ピン留め以外の履歴をすべて削除しますか？')) props.setItems(props.items.filter((x) => x.pinned));
            }}
          >
            ピン留め以外を削除
          </button>
        </>
      )}
    </div>
  );
}
