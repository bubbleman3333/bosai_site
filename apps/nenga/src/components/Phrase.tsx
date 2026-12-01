import { useApp } from '../ctx.ts';
import { copyText } from './ui.tsx';

/** コピーとお気に入りのボタン（文例・一言の下に出す） */
export function PhraseActions({ text, from, label, onEdit }: { text: string; from: string; label: string; onEdit?: () => void }) {
  const app = useApp();
  const on = app.favs.some((f) => f.text === text);
  return (
    <div class="phrase-actions">
      <button
        type="button"
        class="btn small"
        aria-label={`${label}をコピー`}
        onClick={async () => app.notify((await copyText(text)) ? 'コピーしました' : 'コピーできませんでした。文を長押しして選択してください')}
      >
        <span aria-hidden="true">⧉</span> コピー
      </button>
      <button
        type="button"
        class={`btn small ghost fav${on ? ' is-on' : ''}`}
        aria-pressed={on}
        aria-label={`${label}をお気に入りに入れる`}
        onClick={() => {
          app.toggleFav(text, from);
          app.notify(on ? 'お気に入りから外しました' : 'お気に入りに入れました（「保存」タブで見られます）');
        }}
      >
        <span aria-hidden="true">{on ? '★' : '☆'}</span> お気に入り
      </button>
      {onEdit && (
        <button type="button" class="btn small ghost" aria-label={`${label}を書きかえる`} onClick={onEdit}>
          <span aria-hidden="true">✎</span> 書きかえる
        </button>
      )}
    </div>
  );
}

/** 複数行の文を表示（改行を保つ） */
export function Lines({ text, class: cls }: { text: string; class?: string }) {
  return <p class={cls ?? 'lines'}>{text.split('\n').map((l, i) => (l ? <span key={i} class="ln">{l}</span> : <span key={i} class="ln gap" aria-hidden="true" />))}</p>;
}
