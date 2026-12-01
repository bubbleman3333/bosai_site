import { useMemo } from 'preact/hooks';
import { makeQr, qrPath } from '../lib/qr.ts';
import { download } from './ui.tsx';

/** 共有 URL の QR コード（SVG）。保存は SVG ファイル */
export function Qr({ text, label, fileName }: { text: string; label: string; fileName: string }) {
  const svg = useMemo(() => {
    const m = makeQr(text);
    if (!m) return null;
    const { viewBox, d } = qrPath(m);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="${d}"/></svg>`;
  }, [text]);
  if (!svg) return <p class="muted">URL が長すぎて QR コードにできません。説明を短くするか、URL をコピーして送ってください。</p>;
  return (
    <figure class="qr">
      <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt={label} width="220" height="220" />
      <figcaption>
        <button type="button" class="btn" onClick={() => download(fileName, svg, 'image/svg+xml')}>
          QR コードを保存（SVG）
        </button>
      </figcaption>
    </figure>
  );
}
