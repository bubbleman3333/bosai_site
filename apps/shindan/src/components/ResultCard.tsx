import { useEffect, useRef, useState } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import { CARD_THEMES, cardDimensions, cardText, drawCard, ensureFonts, loadImage, type CardSize, type CardTheme } from '../lib/card';
import { animalUrl } from '../data/animals';
import { track } from '../lib/analytics';
import { typeUrl } from '../lib/share';
import { t } from '../lib/i18n';
import { safe } from '../lib/storage';
import { BASE, SITE_URL } from '../lib/config';
import { ChipRadio } from './CardThemePicker';
import { useQuiz } from './QuizContext';

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export function ResultCard({ type, percents, onBeforeShare }: { type: TypeDef; percents: Record<string, number>; onBeforeShare?: () => void }) {
  const { def, ui, storageKey } = useQuiz();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [theme, setTheme] = useState<CardTheme>(() => {
    const v = safe(() => localStorage.getItem(storageKey('cardTheme')), null) as CardTheme | null;
    return v && CARD_THEMES.includes(v) ? v : 'pop';
  });
  const [size, setSize] = useState<CardSize>('feed');
  const dims = cardDimensions(size);
  const filename = `${def.filePrefix}-${type.id}-${theme}-${size}.png`;
  const url = typeUrl(SITE_URL, BASE, type.id, def);

  useEffect(() => {
    let alive = true;
    setReady(false);
    (async () => {
      const canvas = ref.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const [image] = await Promise.all([loadImage(animalUrl(type.twemoji)), ensureFonts(cardText(type, def) + url)]);
      if (!alive) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawCard(ctx, type, { variant: 'download', percents, image, urlLabel: url.replace(/^https?:\/\//, ''), quiz: def, theme, size });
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
  }, [type.id, theme, size]);

  const changeTheme = (v: CardTheme) => {
    if (v !== theme) setReady(false);
    setTheme(v);
    safe(() => localStorage.setItem(storageKey('cardTheme'), v), undefined);
    track('card_theme_change', { theme: v });
  };

  const download = async () => {
    const canvas = ref.current;
    if (!canvas) return;
    onBeforeShare?.();
    track('card_download', { type: type.id, theme, size });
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
    onBeforeShare?.();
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
      <ChipRadio
        label={ui.themeLabel}
        testId="card-theme"
        value={theme}
        onChange={changeTheme}
        options={[
          { value: 'pop', label: ui.themePop },
          { value: 'milky', label: ui.themeMilky },
          { value: 'sticker', label: ui.themeSticker },
        ]}
      />
      <ChipRadio
        label={ui.sizeLabel}
        testId="card-size"
        value={size}
        onChange={(v) => {
          if (v !== size) setReady(false);
          setSize(v);
        }}
        options={[
          { value: 'feed', label: ui.sizeFeed },
          { value: 'story', label: ui.sizeStory },
        ]}
      />
      <canvas
        ref={ref}
        key={size}
        class={`card-preview card-${size}`}
        width={dims.width}
        height={dims.height}
        role="img"
        aria-label={t(ui.cardAria, { name: type.name })}
        data-theme={theme}
        data-ready={ready ? '1' : '0'}
      />
      <p class="muted" style={{ margin: 0, fontSize: '14px', textAlign: 'center' }}>
        {size === 'story' ? ui.cardNoteStory : ui.cardNoteFeed}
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
