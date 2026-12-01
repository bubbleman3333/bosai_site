import { TOOL_LABEL } from '../lib/state.ts';
import { formatAt, recordFileName, recordLines, recordText, type Rec } from '../lib/record.ts';
import { copyText, Dialog, downloadBlob } from './ui.tsx';

/** 記録を画像（PNG）にする。文字は端末のフォントで描く（外部のフォントは読まない） */
export async function recordPng(r: Rec): Promise<Blob> {
  const lines = recordLines(r);
  const W = 960;
  const pad = 48;
  const font = `'Hiragino Sans','Noto Sans JP','Yu Gothic UI',Meiryo,system-ui,sans-serif`;
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  // 折り返し
  const wrap = (text: string, size: number, bold = false): string[] => {
    g.font = `${bold ? 700 : 400} ${size}px ${font}`;
    const out: string[] = [];
    let cur = '';
    for (const ch of text) {
      if (g.measureText(cur + ch).width > W - pad * 2) {
        out.push(cur);
        cur = ch;
      } else cur += ch;
    }
    out.push(cur);
    return out;
  };
  type L = { t: string; size: number; bold?: boolean; color?: string; gap?: number };
  const rows: L[] = [];
  rows.push({ t: lines[0], size: 34, bold: true, color: '#3d3fb8', gap: 14 });
  for (const l of lines.slice(1, 6)) for (const w of wrap(l, 22)) rows.push({ t: w, size: 22, color: '#444a5a' });
  rows.push({ t: '結果', size: 28, bold: true, color: '#1b1d2a', gap: 18 });
  for (const l of lines.slice(7)) for (const w of wrap(l, 28, true)) rows.push({ t: w, size: 28, bold: true, color: '#1b1d2a' });
  const H = Math.min(16000, pad * 2 + rows.reduce((s, x) => s + x.size * 1.6 + (x.gap ?? 0), 0) + 30);
  const dpr = 2;
  c.width = W * dpr;
  c.height = H * dpr;
  g.scale(dpr, dpr);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#3d3fb8';
  g.fillRect(0, 0, W, 10);
  let y = pad;
  for (const x of rows) {
    y += x.gap ?? 0;
    g.font = `${x.bold ? 700 : 400} ${x.size}px ${font}`;
    g.fillStyle = x.color ?? '#111';
    g.textBaseline = 'top';
    g.fillText(x.t, pad, y);
    y += x.size * 1.6;
  }
  g.font = `400 16px ${font}`;
  g.fillStyle = '#6b7080';
  g.fillText('Kujibiki（くじびき）— 入力内容は端末の外に送信していません', pad, H - pad + 8);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('画像を作れませんでした'))), 'image/png'));
}

export function RecordDialog(p: { rec: Rec; onClose: () => void; toast: (m: string) => void }) {
  const text = recordText(p.rec);
  return (
    <Dialog title="抽選の記録" onClose={p.onClose} id="rec-dlg">
      <p class="hint">日時・方式・入力の要約と指紋（SHA-256）・結果を残します。保存したファイルは端末の中にだけ作られます。</p>
      <pre class="rec-text" data-testid="record-text" tabIndex={0}>
        {text}
      </pre>
      <div class="result-bar">
        <button
          type="button"
          class="btn btn-primary"
          data-autofocus
          onClick={async () => {
            try {
              downloadBlob(await recordPng(p.rec), recordFileName(p.rec, 'png'));
              p.toast('画像を保存しました');
            } catch {
              p.toast('画像を作れませんでした');
            }
          }}
        >
          画像で保存
        </button>
        <button
          type="button"
          class="btn"
          onClick={() => {
            downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), recordFileName(p.rec, 'txt'));
            p.toast('テキストを保存しました');
          }}
        >
          テキストで保存
        </button>
        <button type="button" class="btn" onClick={async () => p.toast((await copyText(text)) ? 'コピーしました' : 'コピーできませんでした')}>
          コピー
        </button>
      </div>
    </Dialog>
  );
}

export function HistoryPanel(p: { history: Rec[]; open: (r: Rec) => void; clear: () => void }) {
  return (
    <details class="card history" id="history">
      <summary>
        <span class="history-h">抽選の記録</span>
        <span class="count">{p.history.length} 件</span>
      </summary>
      {p.history.length === 0 ? (
        <p class="hint">まだ記録はありません。抽選・ルーレット・チーム分けなどを行うと、ここに日時つきで残ります（この端末だけに保存）。</p>
      ) : (
        <>
          <ul class="history-list">
            {p.history.map((r) => (
              <li key={r.id}>
                <button type="button" class="history-item" onClick={() => p.open(r)}>
                  <span class="history-tool">{TOOL_LABEL[r.tool]}</span>
                  <span class="history-at">{formatAt(r.at)}</span>
                  <span class="history-sum">{r.result.slice(0, 3).join(' / ')}{r.result.length > 3 ? ' …' : ''}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="btn btn-sm btn-ghost"
            onClick={() => {
              if (confirm('抽選の記録をすべて消しますか？')) p.clear();
            }}
          >
            記録をすべて消す
          </button>
        </>
      )}
    </details>
  );
}
