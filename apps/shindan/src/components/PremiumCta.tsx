import { useState } from 'preact/hooks';
import type { ShindanType } from '../data/types';
import { track } from '../lib/analytics';
import { isPremiumRegistered, setPremiumRegistered } from '../lib/storage';

export function PremiumCta({ type }: { type: ShindanType }) {
  const [done, setDone] = useState(isPremiumRegistered);
  return (
    <section class="premium" aria-labelledby="premium-title">
      <span class="badge">準備中</span>
      <h2 id="premium-title" style={{ marginTop: '6px' }}>推し活トリセツ完全版（準備中）</h2>
      <p style={{ margin: '6px 0 14px' }}>12 タイプ全相性表・お金の使い方のクセ・推し友との 2 人診断</p>
      <button
        type="button"
        class="btn btn-deep btn-block"
        disabled={done}
        onClick={() => {
          track('premium_interest', { type: type.id });
          setPremiumRegistered();
          setDone(true);
        }}
      >
        {done ? '登録しました ✓' : '公開されたら知りたい'}
      </button>
      <p class="muted" style={{ fontSize: '13px', margin: '8px 0 0' }}>
        決済やメールアドレスの入力はありません。この端末に記録するだけです。
      </p>
    </section>
  );
}
