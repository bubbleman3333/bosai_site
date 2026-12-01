import { useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import type { Draft } from '../lib/storage.ts';
import { Editor } from './Editor.tsx';
import { Lines } from './Phrase.tsx';
import { Card, copyText } from './ui.tsx';

const dt = (n: number) => {
  const d = new Date(n);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function Saved() {
  const app = useApp();
  const [edit, setEdit] = useState<Draft | null>(null);
  const copy = async (t: string) => app.notify((await copyText(t)) ? 'コピーしました' : 'コピーできませんでした');
  return (
    <div>
      <p class="muted">お気に入りと保存した文面は、この端末のブラウザにだけ保存されます（外部には送信しません）。</p>
      <Card title={`保存した文面（${app.drafts.length}）`}>
        {app.drafts.length === 0 ? (
          <p class="empty">まだありません。文例メーカーなどの「書きかえる」から「保存」できます。</p>
        ) : (
          <ul class="saved-list" data-testid="drafts">
            {app.drafts.map((d) => (
              <li key={d.id} class="saved">
                <p class="saved-h">
                  <b>{d.title}</b> <span class="muted small">{dt(d.at)}</span>
                </p>
                <Lines text={d.text} />
                <div class="phrase-actions">
                  <button type="button" class="btn small" onClick={() => copy(d.text)} aria-label={`「${d.title}」をコピー`}>
                    コピー
                  </button>
                  <button type="button" class="btn small ghost" onClick={() => setEdit(d)} aria-label={`「${d.title}」を書きかえる`}>
                    書きかえる
                  </button>
                  <button
                    type="button"
                    class="btn small ghost danger-text"
                    onClick={() => {
                      app.removeDraft(d.id);
                      if (edit?.id === d.id) setEdit(null);
                      app.notify('削除しました');
                    }}
                    aria-label={`「${d.title}」を削除`}
                  >
                    削除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {edit && <Editor key={edit.id + edit.at} initial={edit.text} title={edit.title} draftId={edit.id} focus />}
      <Card title={`お気に入り（${app.favs.length}）`}>
        {app.favs.length === 0 ? (
          <p class="empty">まだありません。文例や一言の ☆ を押すとここに入ります。</p>
        ) : (
          <ul class="saved-list" data-testid="favs">
            {app.favs.map((f, i) => (
              <li key={f.text} class="saved">
                <p class="saved-h muted small">{f.from}</p>
                <Lines text={f.text} />
                <div class="phrase-actions">
                  <button type="button" class="btn small" onClick={() => copy(f.text)} aria-label={`お気に入り ${i + 1} をコピー`}>
                    コピー
                  </button>
                  <button type="button" class="btn small ghost danger-text" onClick={() => app.removeFav(f.text)} aria-label={`お気に入り ${i + 1} を外す`}>
                    外す
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
