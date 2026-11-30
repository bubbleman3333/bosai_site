import { useEffect, useRef, useState } from 'preact/hooks';
import { animalUrl } from '../data/animals';
import { CARD_SIZE, cardText, drawCard, drawDefaultOg, drawPairOg, ensureFonts, loadImage } from '../lib/card';
import type { QuizDefinition } from '../quizzes/types';

declare global {
  interface Window {
    __ogReady?: boolean;
  }
}

/** OGP 画像生成用の隠しモード。/?og=<id|default|pair>（英語は /en/?og=…） */
export function OgPreview({ id, def }: { id: string; def: QuizDefinition }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const ctx = ref.current?.getContext('2d');
      if (!ctx) return;
      if (id === 'default' || id === 'pair') {
        const imgs = await Promise.all(def.types.map((t) => loadImage(animalUrl(t.twemoji))));
        await ensureFonts(def.types.map((t) => cardText(t, def)).join(''));
        const list = def.types.map((type, i) => ({ type, image: imgs[i] }));
        if (id === 'default') drawDefaultOg(ctx, list, undefined, def);
        else drawPairOg(ctx, list, undefined, def);
      } else {
        const type = def.types.find((t) => t.id === id);
        if (!type) {
          setError(`unknown id: ${id}`);
          return;
        }
        const image = await loadImage(animalUrl(type.twemoji));
        await ensureFonts(cardText(type, def));
        drawCard(ctx, type, { variant: 'og', image, quiz: def });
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
