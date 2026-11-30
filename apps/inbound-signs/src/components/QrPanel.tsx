import { useEffect, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import { URL_OK_MAX, URL_WARN_MAX } from '../config';
import { buildShareUrl, classifyUrlLength } from '../lib/shareUrl';
import type { Menu } from '../lib/menu';

export function currentBaseUrl(): string {
  return location.origin + location.pathname;
}

/** QR の SVG を data URL で返す（innerHTML を使わずに <img> で描くため） */
export function useQrSvg(url: string, level: 'M' | 'L' | null): string {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    if (!level) {
      setSrc('');
      return;
    }
    QRCode.toString(url, { type: 'svg', errorCorrectionLevel: level, margin: 4 })
      .then((svg) => alive && setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .catch(() => alive && setSrc(''));
    return () => {
      alive = false;
    };
  }, [url, level]);
  return src;
}

export function qrInfo(menu: Menu) {
  const url = buildShareUrl(menu, currentBaseUrl());
  const cls = classifyUrlLength(url.length);
  const level: 'M' | 'L' | null = cls === 'ok' ? 'M' : cls === 'warn' ? 'L' : null;
  return { url, cls, level };
}

export function QrPanel({ menu }: { menu: Menu }) {
  const { url, cls, level } = qrInfo(menu);
  const src = useQrSvg(url, level);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('この URL をコピーしてください', url);
    }
  };

  return (
    <div class={`qr-panel qr-${cls}`} data-url-class={cls}>
      <h3>QR コード（客席・入口に掲示）</h3>
      <p class="url-length">
        URL の長さ: <strong data-url-length={url.length}>{url.length.toLocaleString()}</strong> 文字
        <span class={`badge badge-${cls}`}>{cls === 'ok' ? '良好' : cls === 'warn' ? '注意' : '長すぎます'}</span>
      </p>
      {cls === 'warn' && (
        <p class="notice">QR が細かくなります。5cm 角より大きく印刷し、印刷後に必ずスマホで読み取りを確認してください。</p>
      )}
      {cls === 'too-long' ? (
        <p class="notice notice-error" role="alert">
          URL が長すぎるため QR コードを作れません（{url.length.toLocaleString()} 文字 ／ 上限 {URL_WARN_MAX.toLocaleString()} 文字）。
          品数を減らすか、料理とドリンクなど複数のメニューに分けてください。
        </p>
      ) : (
        <>
          {src ? <img class="qr-img" src={src} alt="閲覧ページの QR コード" width={180} height={180} /> : <div class="qr-img qr-loading" />}
          <div class="qr-actions">
            <a class="btn" href={url} target="_blank" rel="noopener" data-testid="open-viewer">
              閲覧ページを開く
            </a>
            <button type="button" class="btn" onClick={copy}>
              {copied ? 'コピーしました' : 'URL をコピー'}
            </button>
          </div>
        </>
      )}
      <p class="small">
        メニュー内容は URL の「#」以降に入っていて、サーバーには送られません。メニューを変更したら QR も印刷し直してください。
        （判定: {URL_OK_MAX.toLocaleString()} 文字までは良好、{URL_WARN_MAX.toLocaleString()} 文字までは注意）
      </p>
    </div>
  );
}
