import { useEffect, useRef, useState } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import { CARD_SIZE, cardText, drawCard, ensureFonts, loadImage } from '../lib/card';
import { animalUrl } from '../data/animals';
import { track } from '../lib/analytics';
import { typeUrl } from '../lib/share';
import { t } from '../lib/i18n';
import { useQuiz } from './QuizContext';
import { BASE, SITE_URL } from '../lib/config';

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export function ResultCard({ type, percents }: { type: TypeDef; percents: Record<string, number> }) {
  const { def, ui } = useQuiz();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const filename = `${def.filePrefix}-${type.id}.png`;
  const url = typeUrl(SITE_URL, BASE, type.id, def);

  useEffect(() => {
    let alive = true;
    (async () => {
      const canvas = ref.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const [image] = await Promise.all([loadImage(animalUrl(type.twemoji)), ensureFonts(cardText(type, def) + url)]);
      if (!alive) return;
      drawCard(ctx, type, { variant: 'download', percents, image, urlLabel: url.replace(/^https?:\/\//, ''), quiz: def });
      setReady(true);
      try {
        const blob = await toBlob(canvas);
        if (blob && typeof navigator.canShare === 'function') {
          const file = new File([blob], filename, { type: 'image/png' });
          if (alive) setCanNativeShare(navigator.canShare({ files: [file] }));
        }
      } catch {
        /* 共有不可 */
      }
    })();
    return () => {
      alive = false;
    };
  }, [type.id]);

  const download = async () => {
    const canvas = ref.current;
    if (!canvas) return;
    track('card_download', { type: type.id });
    const blob = await toBlob(canvas);
    if (!blob) return;
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  const nativeShare = async () => {
    const canvas = ref.current;
    if (!canvas) return;
    track('share_click', { to: 'native', type: type.id });
    const blob = await toBlob(canvas);
    if (!blob) return;
    try {
      await navigator.share({
        files: [new File([blob], filename, { type: 'image/png' })],
        text: `#${def.hashtag} ${url}`,
      });
    } catch {
      /* キャンセル */
    }
  };

  return (
    <div class="stack">
      <canvas
        ref={ref}
        class="card-preview"
        width={CARD_SIZE.download.width}
        height={CARD_SIZE.download.height}
        role="img"
        aria-label={t(ui.cardAria, { name: type.name })}
      />
      <p class="muted" style={{ margin: 0, fontSize: '14px', textAlign: 'center' }}>
        {ui.cardNoteFeed}
      </p>
      <button type="button" class="btn btn-primary btn-block" onClick={download} disabled={!ready}>
        {ui.download}
      </button>
      {canNativeShare && (
        <button type="button" class="btn btn-deep btn-block" onClick={nativeShare}>
          {ui.nativeShare}
        </button>
      )}
    </div>
  );
}
