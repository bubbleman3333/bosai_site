import { useEffect, useRef, useState } from 'preact/hooks';
import { getType, TYPES } from '../data/types';
import { animalUrl } from '../data/animals';
import { CARD_SIZE, cardText, drawCard, drawDefaultOg, ensureFonts, loadImage } from '../lib/card';

declare global {
  interface Window {
    __ogReady?: boolean;
  }
}

/** OGP 画像生成用の隠しモード。/?og=<id> または /?og=default */
export function OgPreview({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const ctx = ref.current?.getContext('2d');
      if (!ctx) return;
      if (id === 'default') {
        const imgs = await Promise.all(TYPES.map((t) => loadImage(animalUrl(t.twemoji))));
        await ensureFonts(TYPES.map(cardText).join(''));
        drawDefaultOg(ctx, TYPES.map((type, i) => ({ type, image: imgs[i] })));
      } else {
        const type = getType(id);
        if (!type) {
          setError(`unknown id: ${id}`);
          return;
        }
        const image = await loadImage(animalUrl(type.twemoji));
        await ensureFonts(cardText(type));
        drawCard(ctx, type, { variant: 'og', image });
      }
      window.__ogReady = true;
    })();
  }, [id]);

  return (
    <div style={{ padding: 0, margin: 0 }}>
      {error && <p>{error}</p>}
      <canvas id="og" ref={ref} width={CARD_SIZE.og.width} height={CARD_SIZE.og.height} />
    </div>
  );
}
