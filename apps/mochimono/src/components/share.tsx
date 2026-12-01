import { useEffect, useState } from 'preact/hooks';
import { encodeShare, shareUrl } from '../core/share.ts';
import { lineHref, listText } from '../core/text.ts';
import type { List } from '../core/types.ts';
import { Modal, copyText } from './ui.tsx';

/** 共有 URL・LINE の文面・コピー。中身は URL の # 以降に入り、サーバーには送らない */
export function ShareDialog(props: { list: List; onClose: () => void; notify: (t: string) => void }) {
  const [withChecks, setWithChecks] = useState(true);
  const [onlyUndone, setOnlyUndone] = useState(false);
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    encodeShare(props.list, withChecks).then((code) => live && setUrl(shareUrl(location.origin + import.meta.env.BASE_URL, code)));
    return () => {
      live = false;
    };
  }, [props.list, withChecks]);
  const text = listText(props.list, { onlyUndone, url });
  const canNative = typeof navigator.share === 'function';
  return (
    <Modal title="家族・同行者と共有" onClose={props.onClose} id="share-dialog">
      <p class="muted small">リストの中身を圧縮して URL に入れます。サーバーには送りません。開いた人は自分の端末にリストを取り込めます（自動では同期しません）。</p>
      <label class="switch">
        <input type="checkbox" checked={withChecks} data-testid="with-checks" onChange={(e) => setWithChecks((e.currentTarget as HTMLInputElement).checked)} />
        <span>チェックの状態も送る</span>
      </label>
      <div class="field">
        <label for="share-url">共有 URL</label>
        <input id="share-url" data-testid="share-url" readOnly value={url} onFocus={(e) => (e.currentTarget as HTMLInputElement).select()} />
      </div>
      <div class="btn-row">
        <button type="button" class="btn primary" data-autofocus disabled={!url} onClick={async () => props.notify((await copyText(url)) ? 'URL をコピーしました' : 'コピーできませんでした。URL を長押ししてコピーしてください')}>
          URL をコピー
        </button>
        {canNative && (
          <button type="button" class="btn" disabled={!url} onClick={() => navigator.share({ title: props.list.title, text: listText(props.list, { onlyUndone }), url }).catch(() => {})}>
            ほかのアプリで送る
          </button>
        )}
      </div>
      <div class="field">
        <label for="share-text">LINE・メールで送る文面</label>
        <textarea id="share-text" data-testid="share-text" readOnly rows={7} value={text} />
      </div>
      <label class="switch">
        <input type="checkbox" checked={onlyUndone} onChange={(e) => setOnlyUndone((e.currentTarget as HTMLInputElement).checked)} />
        <span>未チェックの物だけ（買い物・お願い用）</span>
      </label>
      <div class="btn-row">
        <a class="btn line" href={lineHref(text)} target="_blank" rel="noopener" data-testid="line">
          LINE で送る
        </a>
        <button type="button" class="btn" onClick={async () => props.notify((await copyText(text)) ? '文面をコピーしました' : 'コピーできませんでした')}>
          文面をコピー
        </button>
      </div>
    </Modal>
  );
}
