import { useEffect, useRef } from 'preact/hooks';

/**
 * 広告枠の差しこみ口。既定はオフ（何も描画せず、外部へも通信しない）。
 * 画面の説明部分にだけ置く。印刷・書き出す画像（canvas で描く）には絶対に入れない。
 * VITE_ADS_ENABLED=true と VITE_ADSENSE_CLIENT・VITE_ADSENSE_SLOT がそろったときだけ AdSense を読む。
 */
export const ADS = {
  enabled: import.meta.env.VITE_ADS_ENABLED === 'true',
  client: import.meta.env.VITE_ADSENSE_CLIENT ?? '',
  slot: import.meta.env.VITE_ADSENSE_SLOT ?? '',
};

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot() {
  const ref = useRef<HTMLModElement>(null);
  const on = ADS.enabled && ADS.client && ADS.slot;
  useEffect(() => {
    if (!on) return;
    if (!document.querySelector('script[data-shoumei-ads]')) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`;
      s.crossOrigin = 'anonymous';
      s.dataset.shoumeiAds = '1';
      document.head.appendChild(s);
    }
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* 広告が読めなくても本体は動かす */
    }
  }, [on]);
  if (!on) return null;
  return (
    <aside class="ad-slot" aria-label="広告">
      <p class="ad-label">広告</p>
      <ins ref={ref} class="adsbygoogle" style={{ display: 'block' }} data-ad-client={ADS.client} data-ad-slot={ADS.slot} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
