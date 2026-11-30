import { useEffect, useRef } from 'preact/hooks';
import { PLANS, PREREGISTER_URL, type Plan } from '../config';
import { track } from '../lib/analytics';

const yen = (n: number) => n.toLocaleString('ja-JP');

export function Pricing({ onSelect }: { onSelect: (id: Plan['id']) => void }) {
  return (
    <div class="pricing" id="pricing">
      <h2>料金プラン</h2>
      <p class="small">有料プランは準備中です。事前登録しても料金は発生しません。</p>
      <div class="plans">
        {PLANS.map((p) => (
          <div key={p.id} class={`plan plan--${p.id}`}>
            <h3>{p.name}</h3>
            <p class="plan-price">
              {p.priceMonthly === 0 ? (
                '0円'
              ) : (
                <>
                  月額 {yen(p.priceMonthly)}円<span class="small">（税込）</span>
                </>
              )}
            </p>
            <ul>
              {p.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {p.priceMonthly === 0 ? (
              <p class="plan-current">いま無料で使えます</p>
            ) : (
              <button type="button" class="btn btn-accent" data-plan={p.id} onClick={() => onSelect(p.id)}>
                事前登録する（決済はありません）
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PreRegister({ plan, onClose }: { plan: Plan['id']; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const p = PLANS.find((x) => x.id === plan)!;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
    track('preregister_open', { plan });
  }, []);

  const formUrl = PREREGISTER_URL ? `${PREREGISTER_URL}${PREREGISTER_URL.includes('?') ? '&' : '?'}plan=${plan}` : '';

  return (
    <dialog ref={ref} class="dialog" onClose={onClose} aria-labelledby="prereg-title">
      <h2 id="prereg-title">
        {p.name}プラン（月額 {yen(p.priceMonthly)}円・税込）
      </h2>
      <p>このプランは準備中です。事前登録しても料金は発生しません。提供開始時にお知らせします。</p>
      <ul class="small">
        {p.features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {formUrl ? (
        <p>
          <a class="btn btn-accent" href={formUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('preregister_form_click', { plan })}>
            事前登録フォームを開く（外部サイト）
          </a>
        </p>
      ) : (
        <p class="notice">受付フォームは準備中です。</p>
      )}
      <p class="small">このアプリ内ではメールアドレスなどの個人情報を集めません。決済も行いません。</p>
      <form method="dialog">
        <button type="submit" class="btn" onClick={onClose}>
          閉じる
        </button>
      </form>
    </dialog>
  );
}
