import { useEffect, useRef } from 'preact/hooks';
import { SITE } from '../data/site';
import { useQuiz } from './QuizContext';

/** 広告枠。VITE_ADSENSE_CLIENT と枠 ID があれば AdSense、無ければプレースホルダ。質問中の画面には置かない */
export function AdSlot({ slot }: { slot: 'top' | 'result' }) {
  const { ui } = useQuiz();
  const unit = slot === 'top' ? SITE.adsenseSlotTop : SITE.adsenseSlotResult;
  const live = !!(SITE.adsenseClient && unit);
  const pushed = useRef(false);
  useEffect(() => {
    if (!live || pushed.current) return;
    pushed.current = true;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch {
      /* 広告ブロック等 */
    }
  }, [live]);
  return (
    <aside class="slot" data-ad-slot={slot} aria-label={ui.adLabel}>
      <span class="slot-label">{ui.adLabel}</span>
      {live ? (
        <ins
          class="adsbygoogle"
          style={{ display: 'block', minHeight: '100px' }}
          data-ad-client={SITE.adsenseClient}
          data-ad-slot={unit}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : (
        <div class="ad-box">{ui.adPlaceholder}</div>
      )}
    </aside>
  );
}
