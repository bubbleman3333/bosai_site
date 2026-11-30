import { useState } from 'preact/hooks';
import type { ShindanType } from '../data/types';
import type { ElementKey } from '../data/elements';
import { lineShareUrl, shareText, typeUrl, xShareUrl } from '../lib/share';
import { track } from '../lib/analytics';
import { BASE, SITE_URL } from '../lib/config';

export function ShareButtons({ type, percents }: { type: ShindanType; percents: Record<ElementKey, number> | null }) {
  const url = typeUrl(SITE_URL, BASE, type.id);
  const text = shareText(type, percents);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    track('share_click', { to: 'copy', type: type.id });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* 失敗時は何もしない（文言も変えない） */
    }
  };

  return (
    <div class="stack">
      <div class="share-row">
        <a
          class="btn btn-x"
          href={xShareUrl(text, url)}
          target="_blank"
          rel="noopener"
          onClick={() => track('share_click', { to: 'x', type: type.id })}
        >
          X で共有
        </a>
        <a
          class="btn btn-line"
          href={lineShareUrl(url)}
          target="_blank"
          rel="noopener"
          onClick={() => track('share_click', { to: 'line', type: type.id })}
        >
          LINE
        </a>
        <button type="button" class="btn btn-ghost" onClick={copy}>
          {copied ? 'コピー済 ✓' : 'リンクをコピー'}
        </button>
      </div>
    </div>
  );
}
