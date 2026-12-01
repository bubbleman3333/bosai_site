import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { MAX_BATCH, parseBatch, SAMPLE_CSV, type BatchItem } from '../lib/csv.ts';
import { canvasToBlob, renderToCanvas, verify } from '../lib/draw.ts';
import { pdfTile, PNG_SIZES, svgString } from '../lib/exporter.ts';
import { download, readText, stamp } from '../lib/files.ts';
import { byteLength } from '../lib/payload.ts';
import { LAYOUTS, makePdf, pageCount, type Layout, type PdfImage } from '../lib/pdf.ts';
import { MAX_BYTES } from '../lib/qr.ts';
import type { Design } from '../lib/render.ts';
import { makeZip, safeFileName, type ZipEntry } from '../lib/zip.ts';
import { Check, Icon, Select } from './ui.tsx';

const THUMBS = 12;

export function Batch(props: { design: Design; toast: (m: string, k?: 'ok' | 'err') => void; goDesign: () => void }) {
  const [text, setText] = useState('');
  const [format, setFormat] = useState<'png' | 'svg'>('png');
  const [size, setSize] = useState('1024');
  const [useLabel, setUseLabel] = useState(true);
  const [layout, setLayout] = useState('12');
  const [cut, setCut] = useState(true);
  const [progress, setProgress] = useState<{ done: number; total: number; what: string } | null>(null);
  const [report, setReport] = useState<{ ok: number; ng: number[] } | null>(null);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const cancel = useRef(false);

  const parsed = useMemo(() => parseBatch(text), [text]);
  const items = parsed.items;
  const limit = MAX_BYTES[props.design.logo ? 'H' : props.design.ecc];
  const tooLong = items.filter((i) => byteLength(i.content) > limit);
  const designFor = (it: BatchItem): Design => ({ ...props.design, label: useLabel ? it.label || props.design.label : '' });
  const designKey = JSON.stringify(props.design);

  // 先頭の数件のプレビュー
  useEffect(() => {
    let stop = false;
    const t = window.setTimeout(async () => {
      const out: string[] = [];
      for (const it of items.slice(0, THUMBS)) {
        try {
          const r = await renderToCanvas(it.content, designFor(it), 200);
          out.push(r.canvas.toDataURL('image/png'));
        } catch {
          out.push('');
        }
        if (stop) return;
      }
      setThumbs(out);
    }, 250);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [text, designKey, useLabel]);

  useEffect(() => setReport(null), [text, designKey, useLabel]);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setText(await readText(f));
      props.toast(`「${f.name}」を読み込みました`);
    } catch {
      props.toast('ファイルを読み込めませんでした', 'err');
    }
  };

  const names = () => {
    const used = new Set<string>();
    return items.map((it, i) => safeFileName(`${String(i + 1).padStart(3, '0')}-${it.file || it.label || 'qr'}`, used, format));
  };

  const valid = () => items.filter((i) => byteLength(i.content) <= limit);

  const makeZipFile = async () => {
    const list = valid();
    if (!list.length) return;
    cancel.current = false;
    const entries: ZipEntry[] = [];
    const fileNames = names();
    const ng: number[] = [];
    const enc = new TextEncoder();
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      if (byteLength(it.content) > limit) continue;
      if (cancel.current) {
        setProgress(null);
        props.toast('中止しました', 'err');
        return;
      }
      setProgress({ done: i, total: items.length, what: 'ZIP' });
      const d = designFor(it);
      const v = await verify(it.content, d);
      if (!v.ok) ng.push(it.line);
      if (format === 'svg') entries.push({ name: fileNames[i], data: enc.encode(svgString(it.content, d, Number(size))) });
      else {
        const r = await renderToCanvas(it.content, d, Number(size));
        entries.push({ name: fileNames[i], data: new Uint8Array(await (await canvasToBlob(r.canvas)).arrayBuffer()) });
      }
    }
    // 一覧（どのファイルに何が入っているか）も入れる
    const index = ['ファイル名,内容,ラベル', ...items.map((it, i) => [fileNames[i], it.content, it.label].map((c) => `"${c.replace(/"/g, '""')}"`).join(','))].join('\r\n');
    entries.push({ name: '一覧.csv', data: enc.encode(`﻿${index}\r\n`) });
    download(makeZip(entries), `qrin-batch-${stamp()}.zip`, 'application/zip');
    setProgress(null);
    setReport({ ok: list.length - ng.length, ng });
    props.toast(`${list.length} 件の QR コードを ZIP で保存しました`);
  };

  const lay: Layout = { ...(LAYOUTS.find((l) => l.id === layout) ?? LAYOUTS[0]), marginMm: 12, gapMm: layout === '1' ? 0 : 6, cutLines: cut };

  const makePdfFile = async () => {
    const list = valid();
    if (!list.length) return;
    cancel.current = false;
    const tiles: PdfImage[] = [];
    const ng: number[] = [];
    for (let i = 0; i < list.length; i += 1) {
      if (cancel.current) {
        setProgress(null);
        props.toast('中止しました', 'err');
        return;
      }
      setProgress({ done: i, total: list.length, what: 'PDF' });
      const d = designFor(list[i]);
      const v = await verify(list[i].content, d);
      if (!v.ok) ng.push(list[i].line);
      tiles.push(await pdfTile(list[i].content, d, lay));
    }
    download(await makePdf(tiles, lay, 'QR コード一覧'), `qrin-batch-${stamp()}.pdf`, 'application/pdf');
    setProgress(null);
    setReport({ ok: list.length - ng.length, ng });
    props.toast(`${list.length} 件を PDF（${pageCount(list.length, lay)} ページ）で保存しました`);
  };

  return (
    <div class="batch">
      <div class="batch-input">
        <div class="field wide">
          <label for="batch-text">一覧（CSV・タブ区切り・1 行 1 件）</label>
          <textarea
            id="batch-text"
            rows={9}
            value={text}
            spellcheck={false}
            placeholder={'内容,ラベル,ファイル名\nhttps://example.com/a,A 店,shop-a\nhttps://example.com/b,B 店,shop-b'}
            aria-describedby="batch-hint"
            onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
          />
          <p class="hint" id="batch-hint">
            1 列目 = QR に入れる内容、2 列目 = 下に印字するラベル、3 列目 = ファイル名（2・3 列目は省略可）。Excel の範囲をコピーして貼り付けても OK。最大 {MAX_BATCH} 件。
          </p>
        </div>
        <div class="row-btns">
          <button type="button" class="btn small" onClick={() => fileRef.current?.click()}>
            CSV ファイルを選ぶ…
          </button>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" class="sr-only" tabIndex={-1} aria-label="CSV ファイルを選ぶ" data-testid="csv-file" onChange={(e) => onFile((e.target as HTMLInputElement).files?.[0])} />
          <button type="button" class="btn small ghost" onClick={() => setText(SAMPLE_CSV)}>
            サンプルを入れる
          </button>
          {text && (
            <button type="button" class="btn small ghost" onClick={() => setText('')}>
              クリア
            </button>
          )}
        </div>
      </div>

      <p class="batch-summary" data-testid="batch-summary" aria-live="polite">
        {items.length ? `${items.length} 件${parsed.header ? '（1 行目は見出しとして読み飛ばしました）' : ''}` : '一覧を入力すると、ここに件数が表示されます'}
        {parsed.truncated && `。${MAX_BATCH} 件を超えた分は作りません`}
        {tooLong.length > 0 && `。長すぎて QR に入らない行: ${tooLong.map((t) => t.line).join('・')} 行目`}
      </p>

      {items.length > 0 && (
        <>
          <ul class="thumbs" aria-label={`先頭 ${Math.min(THUMBS, items.length)} 件のプレビュー`}>
            {items.slice(0, THUMBS).map((it, i) => (
              <li key={i}>
                {thumbs[i] ? <img src={thumbs[i]} alt={`${it.label || it.content} の QR コード`} width="100" /> : <span class="thumb-ph" />}
                <span class="thumb-cap">{it.label || it.content}</span>
              </li>
            ))}
          </ul>
          {items.length > THUMBS && <p class="hint">ほか {items.length - THUMBS} 件</p>}
        </>
      )}

      <div class="batch-opts">
        <p class="hint">
          色・形・ロゴ・枠は「作る」のデザインを使います。
          <button type="button" class="linklike" onClick={props.goDesign}>
            デザインを変える
          </button>
        </p>
        <Check label="ラベル（2 列目）を QR の下に入れる" checked={useLabel} onChange={setUseLabel} />
        <div class="export-row">
          <Select
            id="batch-format"
            label="ZIP の中身"
            value={format}
            options={[
              { id: 'png', label: 'PNG 画像' },
              { id: 'svg', label: 'SVG 画像' },
            ]}
            onChange={setFormat}
          />
          <Select id="batch-size" label="大きさ" value={size} options={PNG_SIZES.filter((s) => s <= 2048).map((s) => ({ id: String(s), label: `${s} px` }))} onChange={setSize} />
        </div>
        <button type="button" class="btn primary" disabled={!items.length || !!progress} onClick={makeZipFile}>
          {Icon.download}ZIP で保存
        </button>
        <div class="export-row">
          <Select id="batch-layout" label="PDF の並べ方" value={layout} options={LAYOUTS.filter((l) => l.id !== '1').map((l) => ({ id: l.id, label: l.label }))} onChange={setLayout} />
          <Check label="切り取り線" checked={cut} onChange={setCut} />
        </div>
        <button type="button" class="btn" disabled={!items.length || !!progress} onClick={makePdfFile}>
          {Icon.download}A4 の PDF で保存
        </button>
      </div>

      {progress && (
        <div class="progress-box">
          <label for="batch-progress">
            {progress.what}を作成中… {progress.done} / {progress.total}
          </label>
          <progress id="batch-progress" max={progress.total} value={progress.done} />
          <button type="button" class="btn small ghost" onClick={() => (cancel.current = true)}>
            中止
          </button>
        </div>
      )}
      {report && (
        <p class={`verify ${report.ng.length ? 'ng' : 'ok'}`} data-testid="batch-report" role="status">
          {report.ng.length ? Icon.warn : Icon.check}
          <span>
            {report.ng.length
              ? `${report.ok} 件は読み取り OK。読み取れなかった行: ${report.ng.join('・')} 行目（デザインを見直してください）`
              : `${report.ok} 件すべて読み取り OK（作った画像を自動で読み取って確認しました）`}
          </span>
        </p>
      )}
    </div>
  );
}
