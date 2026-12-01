import { useEffect, useRef, useState } from 'preact/hooks';
import { canvasToBlob, renderToCanvas, verify } from '../lib/draw.ts';
import { DPI_OPTIONS, PNG_SIZES, pdfRepeat, pngBlob, printPx, svgString, tileSizeMm } from '../lib/exporter.ts';
import { copyText, download, stamp } from '../lib/files.ts';
import { byteLength, type Kind } from '../lib/payload.ts';
import { LAYOUTS, pageCount, type Layout } from '../lib/pdf.ts';
import { MAX_BYTES, QrTooLongError } from '../lib/qr.ts';
import { designWarnings, type Design } from '../lib/render.ts';
import { Check, Icon, Select } from './ui.tsx';

type Info = { version: number; modules: number; ecc: string; raised: boolean };
type Verify = 'idle' | 'checking' | 'ok' | 'ng';

export function Preview(props: {
  payload: string;
  design: Design;
  kind: Kind;
  onExported: (what: string) => void;
  toast: (m: string, k?: 'ok' | 'err') => void;
  exportOpen: boolean;
  registerSave?: (fn: (() => void) | null) => void;
  registerCopy?: (fn: (() => void) | null) => void;
}) {
  const { payload, design } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<Verify>('idle');
  const [size, setSize] = useState<string>('1024');
  const [cm, setCm] = useState('3');
  const [dpi, setDpi] = useState('350');
  const [layout, setLayout] = useState('12');
  const [pages, setPages] = useState('1');
  const [cut, setCut] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const seq = useRef(0);
  const designKey = JSON.stringify(design);

  useEffect(() => {
    const my = ++seq.current;
    if (!payload) {
      setInfo(null);
      setError(null);
      setStatus('idle');
      return;
    }
    setStatus('checking');
    const t = window.setTimeout(async () => {
      try {
        const r = await renderToCanvas(payload, design, 720, canvasRef.current ?? undefined);
        if (my !== seq.current) return;
        setInfo({ version: r.version, modules: r.modules, ecc: r.ecc, raised: r.raised });
        setError(null);
        const v = await verify(payload, design);
        if (my !== seq.current) return;
        setStatus(v.ok ? 'ok' : 'ng');
      } catch (e) {
        if (my !== seq.current) return;
        setInfo(null);
        setStatus('idle');
        setError(e instanceof QrTooLongError ? `長すぎて QR コードに入りません（${byteLength(payload).toLocaleString()} バイト。誤り訂正 ${design.ecc} の上限は ${MAX_BYTES[design.ecc].toLocaleString()} バイト）。内容を短くするか、誤り訂正レベルを下げてください。` : 'QR コードを作れませんでした。');
      }
    }, 90);
    return () => clearTimeout(t);
  }, [payload, designKey]);

  const ready = !!payload && !!info && !error;
  const base = `qrin-${props.kind}-${stamp()}`;
  const px = size === 'print' ? printPx(Number(cm) || 3, Number(dpi)) : Number(size);
  const lay: Layout = { ...(LAYOUTS.find((l) => l.id === layout) ?? LAYOUTS[0]), marginMm: 12, gapMm: layout === '1' ? 0 : 6, cutLines: cut };
  const copies = (Number(pages) || 1) * lay.cols * lay.rows;

  const run = async (what: string, fn: () => Promise<void>) => {
    if (!ready || busy) return;
    setBusy(what);
    try {
      await fn();
      props.onExported(what);
    } catch (e) {
      props.toast(`${what}に失敗しました${e instanceof Error ? `（${e.message}）` : ''}`, 'err');
    } finally {
      setBusy(null);
    }
  };

  const savePng = () =>
    run('PNG の保存', async () => {
      const blob = await pngBlob(payload, design, px, size === 'print' ? Number(dpi) : undefined);
      download(blob, `${base}.png`);
      props.toast(`PNG（${px}×${px} px 前後）を保存しました`);
    });
  const saveSvg = () =>
    run('SVG の保存', async () => {
      download(svgString(payload, design, Math.min(px, 2048)), `${base}.svg`, 'image/svg+xml');
      props.toast('SVG を保存しました');
    });
  const savePdf = () =>
    run('PDF の保存', async () => {
      const pdf = await pdfRepeat(payload, design, lay, copies);
      download(pdf, `${base}.pdf`, 'application/pdf');
      props.toast(`PDF（A4・${pageCount(copies, lay)} ページ・${copies} 枚）を保存しました`);
    });
  const copyImage = () =>
    run('画像のコピー', async () => {
      if (!('ClipboardItem' in window) || !navigator.clipboard?.write) throw new Error('このブラウザは画像のコピーに対応していません');
      const c = (await renderToCanvas(payload, design, 1024)).canvas;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': canvasToBlob(c) })]);
      props.toast('画像をコピーしました。Word や PowerPoint に貼り付けられます');
    });
  const copyPayload = async () => {
    if (!payload) return;
    props.toast((await copyText(payload)) ? 'QR コードの中身（テキスト）をコピーしました' : 'コピーできませんでした', 'ok');
  };

  useEffect(() => {
    props.registerSave?.(ready ? savePng : null);
    props.registerCopy?.(ready ? copyImage : null);
  });

  const warnings = designWarnings(design);
  const minCm = info ? Math.max(1.2, ((info.modules + design.margin * 2) * 0.4) / 10) : 0;

  return (
    <div class="preview">
      <h2 class="panel-h">プレビュー</h2>
      <div class={`qr-stage${ready ? '' : ' empty'}${design.transparent ? ' checker' : ''}`}>
        <canvas ref={canvasRef} class="qr-canvas" role="img" aria-label={ready ? `QR コードのプレビュー（内容: ${payload.slice(0, 80)}）` : 'QR コードのプレビュー（未入力）'} data-testid="preview" hidden={!ready} />
        {!ready && !error && <p class="placeholder">内容を入力すると、ここに QR コードが表示されます</p>}
        {error && (
          <p class="placeholder err" role="alert">
            {error}
          </p>
        )}
      </div>
      {ready && (
        <div class={`verify ${status}`} data-testid="verify" data-status={status} aria-live="polite">
          {status === 'ok' && (
            <>
              {Icon.check}
              <span>読み取り OK（作った画像を自動で読み取って、中身が一致しました）</span>
            </>
          )}
          {status === 'checking' && <span>読み取りを確認しています…</span>}
          {status === 'ng' && (
            <>
              {Icon.warn}
              <span>このデザインでは読み取れませんでした。ロゴを小さくする・色の差を大きくする・誤り訂正レベルを上げるなどを試してください。</span>
            </>
          )}
        </div>
      )}
      {ready && info && (
        <p class="qr-info" data-testid="qr-info">
          バージョン {info.version}（{info.modules}×{info.modules} セル）・誤り訂正 {info.ecc}
          {info.raised ? '（ロゴのため自動で上げました）' : ''}・{byteLength(payload).toLocaleString()} バイト
          <br />
          印刷するなら一辺 {minCm.toFixed(1)} cm 以上がおすすめ
        </p>
      )}
      {warnings.length > 0 && (
        <ul class="warnings" data-testid="warnings">
          {warnings.map((w) => (
            <li class={w.level} key={w.message}>
              {w.message}
            </li>
          ))}
        </ul>
      )}

      <section class="export" aria-labelledby="export-h" id="export">
        <h2 class="panel-h" id="export-h">
          保存・コピー
        </h2>
        <div class="export-row">
          <Select
            id="png-size"
            label="画像の大きさ"
            value={size}
            options={[...PNG_SIZES.map((s) => ({ id: String(s), label: `${s}×${s} px${s === 1024 ? '（おすすめ）' : s === 256 ? '（Web 用）' : ''}` })), { id: 'print', label: '印刷サイズで指定（cm・dpi）' }]}
            onChange={setSize}
          />
          {size === 'print' && (
            <div class="print-size">
              <div class="field">
                <label for="print-cm">一辺の長さ（cm）</label>
                <input id="print-cm" type="number" min="1" max="60" step="0.5" inputMode="decimal" value={cm} onInput={(e) => setCm((e.target as HTMLInputElement).value)} />
              </div>
              <Select id="print-dpi" label="解像度" value={dpi} options={DPI_OPTIONS.map((x) => ({ id: String(x), label: `${x} dpi` }))} onChange={setDpi} />
              <p class="hint">
                {px.toLocaleString()} px で保存（PNG に {dpi} dpi を記録）
              </p>
            </div>
          )}
        </div>
        <div class="btn-grid">
          <button type="button" class="btn primary" disabled={!ready || !!busy} onClick={savePng}>
            {Icon.download}PNG を保存
          </button>
          <button type="button" class="btn" disabled={!ready || !!busy} onClick={saveSvg}>
            {Icon.download}SVG を保存
          </button>
          <button type="button" class="btn" disabled={!ready || !!busy} onClick={copyImage}>
            {Icon.copy}画像をコピー
          </button>
          <button type="button" class="btn ghost" disabled={!ready} onClick={copyPayload}>
            {Icon.copy}中身の文字をコピー
          </button>
        </div>
        <details class="pdf-box" open={props.exportOpen}>
          <summary>A4 の PDF にまとめて印刷</summary>
          <div class="pdf-opts">
            <Select id="pdf-layout" label="1 ページの並べ方" value={layout} options={LAYOUTS.map((l) => ({ id: l.id, label: l.label }))} onChange={setLayout} hint={`QR コード 1 つの大きさは最大 約 ${tileSizeMm(lay)} mm（ラベルを含む）`} />
            <Select id="pdf-pages" label="ページ数" value={pages} options={['1', '2', '3', '5', '10'].map((p) => ({ id: p, label: `${p} ページ` }))} onChange={setPages} />
            <Check label="切り取り線を入れる" checked={cut} onChange={setCut} />
          </div>
          <button type="button" class="btn primary" disabled={!ready || !!busy} onClick={savePdf}>
            {Icon.download}PDF を保存（{copies} 枚）
          </button>
        </details>
        {busy && (
          <p class="busy" role="status">
            {busy}の準備をしています…
          </p>
        )}
      </section>
    </div>
  );
}
