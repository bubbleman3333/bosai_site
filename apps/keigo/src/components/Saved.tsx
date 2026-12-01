import { useApp } from '../ctx.ts';
import { Card } from './ui.tsx';
import { CopyBtn } from './ui.tsx';

const date = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function Saved() {
  const app = useApp();
  return (
    <div class="saved-tab">
      <Card title={`保存した文（${app.drafts.length}）`}>
        {app.drafts.length === 0 ? (
          <p class="empty">まだありません。文章チェックやメール文例の「保存」を押すと、ここに残ります。</p>
        ) : (
          <ul class="saved-list" data-testid="drafts">
            {app.drafts.map((d, i) => (
              <li class="saved" key={d.id}>
                <p class="saved-h">
                  <b>{d.title}</b> <span class="muted small">{date(d.at)}</span>
                </p>
                <p class="saved-text">{d.text}</p>
                <div class="entry-actions">
                  <CopyBtn text={d.text} aria={`保存した文 ${i + 1} をコピー`} />
                  <button type="button" class="btn small ghost" onClick={() => app.openInCheck(d.text)}>
                    チェックで開く
                  </button>
                  <button type="button" class="btn small ghost danger-text" onClick={() => app.removeDraft(d.id)} aria-label={`保存した文 ${i + 1} を消す`}>
                    消す
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={`お気に入り（${app.favs.length}）`}>
        {app.favs.length === 0 ? (
          <p class="empty">まだありません。辞書や言葉の一覧、メール文例の ☆ を押すと、ここに集まります。</p>
        ) : (
          <ul class="saved-list" data-testid="favs">
            {app.favs.map((f, i) => (
              <li class="saved" key={f.text}>
                <p class="saved-h">
                  <span class="entry-tag">{f.from}</span>
                </p>
                <p class="saved-text">{f.text}</p>
                <div class="entry-actions">
                  <CopyBtn text={f.text} aria={`お気に入り ${i + 1} をコピー`} />
                  <button type="button" class="btn small ghost danger-text" onClick={() => app.removeFav(f.text)} aria-label={`お気に入り ${i + 1} を外す`}>
                    外す
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p class="small muted">保存した文とお気に入りは、この端末のブラウザにだけ保存されます。外部には送信しません。</p>
    </div>
  );
}
