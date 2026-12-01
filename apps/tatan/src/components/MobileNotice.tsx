import { useState } from 'preact/hooks';
import { lineUrl } from '../lib/share.ts';

/** スマホ・タブレット（タッチだけの端末）で開いたときの案内。パソコンに URL を送る・ブックマークする */
export function MobileNotice({ url }: { url: string }) {
  const [msg, setMsg] = useState('');
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMsg('URL をコピーしました。パソコンに送って開いてください。');
    } catch {
      setMsg(`URL: ${url}`);
    }
  };
  const mail = `mailto:?subject=${encodeURIComponent('タイピング練習 Tatan')}&body=${encodeURIComponent(`パソコンで開く: ${url}`)}`;
  return (
    <aside class="mobile-notice" aria-labelledby="mn-h" data-testid="mobile-notice">
      <h2 id="mn-h" class="mn-h">パソコンで使うと練習できます</h2>
      <p>Tatan はキーボードで打つタイピング練習です。この URL をパソコンに送るか、ブックマークしておいてパソコンで開いてください。Bluetooth キーボードをつなげば、このまま練習できます。</p>
      <div class="mn-btns">
        <button type="button" class="btn btn-primary" onClick={copy}>
          URL をコピー
        </button>
        <a class="btn" href={mail}>
          メールで自分に送る
        </a>
        <a class="btn" href={lineUrl(`タイピング練習 Tatan ${url}`)} target="_blank" rel="noopener noreferrer">
          LINE で送る
        </a>
        <button type="button" class="btn btn-ghost" onClick={() => setHidden(true)}>
          キーボードをつないで使う
        </button>
      </div>
      <p class="hint">ブックマーク: iPhone は Safari の共有ボタン（□に↑）→「ブックマークを追加」、Android は Chrome のメニュー（︙）→ ☆。</p>
      <p class="mn-msg" role="status">
        {msg}
      </p>
    </aside>
  );
}
