import { useEffect } from 'preact/hooks';

/**
 * 広告枠（収益化の差しこみ口）。既定はオフで、何も読みこまない（外部通信 0 件）。
 * VITE_ADS_ENABLED=true と VITE_ADSENSE_CLIENT・VITE_ADSENSE_SLOT がそろったときだけ表示する。
 * 広告のスクリプトはページ（の HTML）にだけ関わり、PDF やファイルの中身には触れない。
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

export function AdSlot({ place }: { place: string }) {
  const on = ADS.enabled && ADS.client && ADS.slot;
  useEffect(() => {
    if (!on) return;
    if (!document.querySelector('script[data-tojiru-ads]')) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.client)}`;
      s.crossOrigin = 'anonymous';
      s.dataset.tojiruAds = '1';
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
    <aside class="ad-slot" aria-label="広告" data-place={place}>
      <p class="ad-label">広告</p>
      <ins class="adsbygoogle" style={{ display: 'block' }} data-ad-client={ADS.client} data-ad-slot={ADS.slot} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
