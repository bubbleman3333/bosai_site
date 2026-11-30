import { useEffect, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import { MAX_PARTS, PARTS_WARN_AT, URL_OK_MAX, URL_WARN_MAX } from '../config';
import { planQr, type QrPart, type QrPlan } from '../lib/qrPlan';
import type { Menu } from '../lib/menu';
import { checkItem } from '../lib/consistency';
import { resolveBaseUrl } from '../lib/siteUrl';

/** QR に入れるベース URL。VITE_SITE_URL があればそれ（C1） */
export function currentBaseUrl(): string {
  return resolveBaseUrl(import.meta.env, location);
}

/** QR の SVG を data URL で返す（innerHTML を使わずに <img> で描くため） */
export function useQrSvg(text: string, level: 'M' | 'L' | null): string {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    if (!level || !text) {
      setSrc('');
      return;
    }
    QRCode.toString(text, { type: 'svg', errorCorrectionLevel: level, margin: 4 })
      .then((svg) => alive && setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .catch(() => alive && setSrc(''));
    return () => {
      alive = false;
    };
  }, [text, level]);
  return src;
}

export function usePlan(menu: Menu, single: boolean): QrPlan {
  return planQr(menu, currentBaseUrl(), single);
}

export function planError(plan: QrPlan): string {
  if (plan.ok) return '';
  if (plan.reason === 'too-long')
    return `URL が長すぎるため QR コードを作れません（${plan.length.toLocaleString()} 文字 ／ 上限 ${URL_WARN_MAX.toLocaleString()} 文字）。品数を減らすか、「1 つの QR にまとめる」をオフにして自動で分けてください。`;
  if (plan.reason === 'too-many-parts')
    return `QR コードが ${plan.partCount} 枚必要になり、上限（${MAX_PARTS} 枚）を超えます。品数を減らすか、料理とドリンクなど複数のメニューに分けてください。`;
  return `${plan.itemIndex + 1} 品目の文字数が多すぎて QR コードに入りません（${plan.length.toLocaleString()} 文字）。料理名や英語名を短くしてください。`;
}

function PartQr({ p }: { p: QrPart }) {
  const src = useQrSvg(p.url, p.level);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(p.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('この URL をコピーしてください', p.url);
    }
  };
  const name = p.label ? `QR ${p.label}` : 'QR';
  return (
    <figure class="qr-part" data-part={p.part ? p.part.index : 0}>
      {p.label && <figcaption class="qr-label">{p.label}</figcaption>}
      {src ? <img class="qr-img" src={src} alt={`閲覧ページの${name}コード`} width={180} height={180} /> : <div class="qr-img qr-loading" />}
      <p class="url-length small">
        <span data-url-length={p.url.length}>{p.url.length.toLocaleString()}</span> 文字
        <span class={`badge badge-${p.cls}`}>{p.cls === 'ok' ? '良好' : '注意'}</span>
      </p>
      <div class="qr-actions">
        <a class="btn btn-small" href={p.url} target="_blank" rel="noopener" data-testid="open-viewer" aria-label={`${name} の閲覧ページを開く`}>
          開く
        </a>
        <button type="button" class="btn btn-small" onClick={copy} aria-label={`${name} の URL をコピー`}>
          {copied ? 'コピーしました' : 'URL をコピー'}
        </button>
      </div>
    </figure>
  );
}

export function QrPanel({ menu, single, setSingle }: { menu: Menu; single: boolean; setSingle: (v: boolean) => void }) {
  const plan = usePlan(menu, single);
  const warnCount = menu.items.filter((it) => checkItem(it).length > 0).length;
  const cls = !plan.ok ? 'too-long' : plan.parts.some((p) => p.cls === 'warn') ? 'warn' : 'ok';

  return (
    <div class={`qr-panel qr-${cls}`} data-url-class={cls} data-parts={plan.ok ? plan.parts.length : 0}>
      <h3>QR コード（客席・入口に掲示）</h3>
      {warnCount > 0 && (
        <p class="notice" role="status" data-testid="warn-count">
          表示に矛盾のある品目が {warnCount} 件あります（品目の欄に注意を出しています）。QR はこのままでも作れますが、内容を確認してください。
        </p>
      )}
      <label class="toggle">
        <input type="checkbox" checked={single} onChange={(e) => setSingle(e.currentTarget.checked)} data-testid="single-qr" /> 1 つの QR にまとめる（品数が多いと細かい QR
        になります）
      </label>
      {plan.ok && !single && (
        <p class="qr-count" data-testid="qr-count">
          QR <strong>{plan.parts.length}</strong> 枚 ／ 最大 {MAX_PARTS} 枚
        </p>
      )}
      {plan.ok && !single && plan.parts.length >= PARTS_WARN_AT && (
        <p class="notice" role="status" data-testid="qr-count-warn">
          QR が {plan.parts.length} 枚になり、上限（{MAX_PARTS} 枚）に近づいています。品目を増やす場合は、料理とドリンクなどでメニューを分けることを検討してください。
        </p>
      )}
      {plan.ok && plan.parts.length > 1 && (
        <p class="small" data-testid="split-note">
          品数が多いため QR を {plan.parts.length} 枚に分けました（1 枚あたり {URL_OK_MAX.toLocaleString()} 文字以内）。すべての QR を掲示してください。
        </p>
      )}
      {plan.ok && plan.parts.some((p) => p.cls === 'warn') && (
        <p class="notice">QR が細かくなります。5cm 角より大きく印刷し、印刷後に必ずスマホで読み取りを確認してください。</p>
      )}
      {!plan.ok ? (
        <p class="notice notice-error" role="alert">
          {planError(plan)}
        </p>
      ) : (
        <div class="qr-parts">
          {plan.parts.map((p, i) => (
            <PartQr key={`${i}-${p.url.length}`} p={p} />
          ))}
        </div>
      )}
      <p class="small">
        メニュー内容は URL の「#」以降に入っていて、サーバーには送られません。メニューを変更したら QR も印刷し直してください。（判定:{' '}
        {URL_OK_MAX.toLocaleString()} 文字までは良好、{URL_WARN_MAX.toLocaleString()} 文字までは注意）
      </p>
    </div>
  );
}
