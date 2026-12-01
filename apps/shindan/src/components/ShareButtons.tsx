import { useState } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import { lineShareUrl, shareText, typeUrl, xShareUrl } from '../lib/share';
import { track } from '../lib/analytics';
import { BASE, SITE_URL } from '../lib/config';
import { useQuiz } from './QuizContext';

export function ShareButtons({
  type,
  percents,
  suffix = '',
  onShare,
}: {
  type: TypeDef;
  percents: Record<string, number> | null;
  suffix?: string;
  onShare?: (to: string) => void;
}) {
  const { def, ui } = useQuiz();
  const url = typeUrl(SITE_URL, BASE, type.id, def);
  const text = shareText(type, percents, def) + suffix;
  return <ShareRow text={text} url={url} hashtag={def.hashtag} event="share_click" props={{ type: type.id }} ui={ui} onShare={onShare} />;
}

/** X・LINE・リンクのコピー。相性ページやおさそいリンクでも使う */
export function ShareRow(props: {
  text: string;
  url: string;
  hashtag: string;
  event: string;
  props: Record<string, string>;
  ui: { shareX: string; shareLine: string; copyLink: string; copied: string };
  onShare?: (to: string) => void;
  variant?: 'invite';
}) {
  const { text, url, hashtag, event, ui } = props;
  const [copied, setCopied] = useState(false);
  const fire = (to: string) => {
    track(event, { to, ...props.props });
    props.onShare?.(to);
  };
  const copy = async () => {
    fire('copy');
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* 失敗時は何もしない（文言も変えない） */
    }
  };
  return (
    <div class="stack">
      <div class={props.variant === 'invite' ? 'share-row share-row-invite' : 'share-row'}>
        <a class="btn btn-x" href={xShareUrl(text, url, hashtag)} target="_blank" rel="noopener" onClick={() => fire('x')}>
          {ui.shareX}
        </a>
        <a class="btn btn-line" href={lineShareUrl(url)} target="_blank" rel="noopener" onClick={() => fire('line')}>
          {ui.shareLine}
        </a>
        <button type="button" class="btn btn-ghost" onClick={copy}>
          {copied ? ui.copied : ui.copyLink}
        </button>
      </div>
    </div>
  );
}
