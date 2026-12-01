import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { gridLayout, mixedLayout, type Sheet } from '../lib/layout.ts';
import { jpegPdf } from '../lib/pdf.ts';
import { canvasToBlob, downloadBlob, printImage, renderSheet } from '../lib/render.ts';
import { DPI_GOOD, PAPERS, SPECS, dpiLevel, findPaper, findSpec, fmt, mmToPx, specLabel, type PhotoSpec } from '../lib/specs.ts';
import { DPI_CHOICES, type Settings } from '../lib/storage.ts';
import { NumberField, Select, Toggle } from './ui.tsx';

export type PhotoFn = (spec: PhotoSpec, dpi: number) => HTMLCanvasElement;

/** 設定から面付けを決める（同じサイズだけなら格子、サイズを追加したら混在） */
export function buildSheet(s: Settings, main: PhotoSpec): { sheet: Sheet; specs: Record<string, PhotoSpec> } {
  const paper = findPaper(s.paper);
  const specs: Record<string, PhotoSpec> = { [main.id]: main };
  if (!s.extras.length) return { sheet: gridLayout(paper, main.w, main.h, s.layout, main.id, s.count || undefined), specs };
  const items = [{ key: main.id, w: main.w, h: main.h, count: s.count || 2 }];
  for (const e of s.extras) {
    const sp = findSpec(e.spec, s.custom);
    specs[sp.id] = sp;
    const same = items.find((x) => x.key === sp.id);
    if (same) same.count += e.count;
    else items.push({ key: sp.id, w: sp.w, h: sp.h, count: e.count });
  }
  return { sheet: mixedLayout(paper, items, s.layout), specs };
}

export function sheetLabel(sheet: Sheet, specs: Record<string, PhotoSpec>): string {
  const counts = new Map<string, number>();
  for (const c of sheet.cells) counts.set(c.key, (counts.get(c.key) ?? 0) + 1);
  return [...counts].map(([k, n]) => `${specLabel(specs[k])} ×${n}`).join('　');
}

const PREVIEW_DPI = 110;

type Props = {
  settings: Settings;
  update: (p: Partial<Settings>) => void;
  spec: PhotoSpec;
  photo: PhotoFn;
  /** 写真・調整が変わったら増える */
  version: string;
  /** 選んでいるサイズの写真の実効解像度 */
  sourceDpi: number;
  toast: (m: string) => void;
};

export function PrintPanel(p: Props) {
  const s = p.settings;
  const { sheet, specs } = useMemo(() => buildSheet(s, p.spec), [s.paper, s.layout, s.count, s.extras, s.custom, p.spec]);
  const label = s.label ? sheetLabel(sheet, specs) : null;
  const preview = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(false);
  const paper = findPaper(s.paper);

  // プレビュー（低い解像度で描く）
  useEffect(() => {
    const t = window.setTimeout(() => {
      const photos: Record<string, HTMLCanvasElement> = {};
      for (const k of Object.keys(specs)) photos[k] = p.photo(specs[k], PREVIEW_DPI);
      const c = renderSheet(sheet, photos, PREVIEW_DPI, { cut: s.cut, label });
      const out = preview.current;
      if (!out) return;
      out.width = c.width;
      out.height = c.height;
      out.getContext('2d')!.drawImage(c, 0, 0);
    }, 60);
    return () => clearTimeout(t);
  }, [sheet, specs, s.cut, label, p.version]);

  const full = () => {
    const photos: Record<string, HTMLCanvasElement> = {};
    for (const k of Object.keys(specs)) photos[k] = p.photo(specs[k], s.dpi);
    return renderSheet(sheet, photos, s.dpi, { cut: s.cut, label });
  };
  const base = `shoumei-${paper.id}-${p.spec.id}-${fmt(p.spec.w)}x${fmt(p.spec.h)}`;
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
    } catch {
      p.toast('保存できませんでした。もう一度お試しください。');
    } finally {
      setBusy(false);
    }
  };

  const saveImage = (fmtType = s.format) =>
    run(async () => {
      const c = full();
      const blob = await canvasToBlob(c, fmtType === 'png' ? 'image/png' : 'image/jpeg', 0.95);
      downloadBlob(blob, `${base}.${fmtType === 'png' ? 'png' : 'jpg'}`);
      p.toast(`${paper.name.split('（')[0]}の画像を保存しました（${c.width} × ${c.height} px）`);
    });
  const savePdf = () =>
    run(async () => {
      const c = full();
      const blob = await canvasToBlob(c, 'image/jpeg', 0.95);
      const pdf = jpegPdf(new Uint8Array(await blob.arrayBuffer()), c.width, c.height, sheet.w, sheet.h, `証明写真 ${p.spec.name}`);
      downloadBlob(new Blob([pdf as BlobPart], { type: 'application/pdf' }), `${base}.pdf`);
      p.toast('PDF を保存しました');
    });
  const print = () =>
    run(async () => {
      const c = full();
      printImage(c.toDataURL('image/jpeg', 0.95), sheet.w, sheet.h);
    });
  const saveSingle = () =>
    run(async () => {
      const c = p.photo(p.spec, s.dpi);
      const png = s.format === 'png';
      downloadBlob(await canvasToBlob(c, png ? 'image/png' : 'image/jpeg', 0.95), `shoumei-${p.spec.id}-${fmt(p.spec.w)}x${fmt(p.spec.h)}mm.${png ? 'png' : 'jpg'}`);
      p.toast(`写真 1 枚を保存しました（${c.width} × ${c.height} px）`);
    });

  // Ctrl + S / Ctrl + P（app から呼ぶ）
  useEffect(() => {
    const h = (e: Event) => {
      const kind = (e as CustomEvent<string>).detail;
      if (kind === 'save') saveImage();
      if (kind === 'print') print();
    };
    window.addEventListener('shoumei:action', h);
    return () => window.removeEventListener('shoumei:action', h);
  });

  const level = dpiLevel(p.sourceDpi);
  const pxW = mmToPx(sheet.w, s.dpi);
  const pxH = mmToPx(sheet.h, s.dpi);
  const placed = sheet.cells.length;
  const otherSpecs = SPECS.filter((x) => x.id !== p.spec.id);

  return (
    <div class="print-panel">
      <div class="print-grid">
        <div class="print-preview">
          <div class="sheet-frame" style={{ aspectRatio: `${sheet.w} / ${sheet.h}` }}>
            <canvas ref={preview} class="sheet" data-testid="sheet-preview" data-cells={placed} data-landscape={sheet.landscape ? '1' : '0'} aria-label={`${paper.name}の面付けのプレビュー。写真 ${placed} 枚`} role="img" />
          </div>
          <p class="sheet-cap" data-testid="sheet-info">
            {paper.name.split('（')[0]}・{sheet.landscape ? '横向き' : '縦向き'}・<strong>{placed} 枚</strong>
            {sheet.overflow > 0 && <span class="warn-text">（{sheet.overflow} 枚は入りきりません）</span>}
          </p>
        </div>
        <div class="print-opts">
          <Select label="用紙" value={s.paper} testId="paper" options={PAPERS.map((x) => ({ id: x.id, label: x.name }))} onChange={(v) => p.update({ paper: v })} />
          <Select
            label="枚数"
            value={String(s.count)}
            testId="count"
            options={[{ id: '0', label: s.extras.length ? '2 枚（サイズを追加中）' : '入るだけ並べる' }, ...[1, 2, 3, 4, 6, 8, 9, 12, 16, 20].map((n) => ({ id: String(n), label: `${n} 枚` }))]}
            onChange={(v) => p.update({ count: Number(v) })}
          />
          <Select
            label="用紙の向き"
            value={s.layout.orientation}
            options={[
              { id: 'auto', label: '自動（多く並ぶ向き）' },
              { id: 'portrait', label: '縦向き' },
              { id: 'landscape', label: '横向き' },
            ]}
            onChange={(v) => p.update({ layout: { ...s.layout, orientation: v } })}
          />
          <div class="row2">
            <NumberField label="余白" value={s.layout.margin} min={0} max={20} step={0.5} unit="mm" onChange={(v) => p.update({ layout: { ...s.layout, margin: v } })} />
            <NumberField label="写真の間隔" value={s.layout.gap} min={0} max={10} step={0.5} unit="mm" onChange={(v) => p.update({ layout: { ...s.layout, gap: v } })} />
          </div>
          <Select
            label="切り取り線"
            value={s.cut}
            options={[
              { id: 'marks', label: '角の印（トンボ）' },
              { id: 'frame', label: '枠線' },
              { id: 'none', label: 'なし' },
            ]}
            onChange={(v) => p.update({ cut: v })}
          />
          <Toggle label="余白にサイズを小さく印字する" checked={s.label} onChange={(v) => p.update({ label: v })} />
        </div>
      </div>

      <details class="extras" open={s.extras.length > 0}>
        <summary>違うサイズを同じ用紙に並べる</summary>
        <p class="hint">例: 履歴書用とパスポート用を 1 枚の L 判に。追加したサイズの位置は、「サイズ」でそのサイズを選んで合わせ直せます。</p>
        {s.extras.map((e, i) => (
          <div class="extra-row" key={i}>
            <Select
              label={`追加 ${i + 1} のサイズ`}
              value={e.spec}
              options={otherSpecs.map((x) => ({ id: x.id, label: `${x.name}（縦${fmt(x.h)}×横${fmt(x.w)}）` }))}
              onChange={(v) => p.update({ extras: s.extras.map((x, j) => (j === i ? { ...x, spec: v } : x)) })}
            />
            <NumberField label="枚数" value={e.count} min={1} max={50} onChange={(v) => p.update({ extras: s.extras.map((x, j) => (j === i ? { ...x, count: v } : x)) })} />
            <button type="button" class="btn ghost" onClick={() => p.update({ extras: s.extras.filter((_, j) => j !== i) })}>
              削除
            </button>
          </div>
        ))}
        {s.extras.length < 4 && (
          <button type="button" class="btn" onClick={() => p.update({ extras: [...s.extras, { spec: otherSpecs.find((x) => x.w !== p.spec.w || x.h !== p.spec.h)?.id ?? otherSpecs[0].id, count: 2 }] })}>
            ＋ サイズを追加
          </button>
        )}
      </details>

      <div class={`dpi-box ${level}`} data-testid="dpi" data-dpi={Math.round(p.sourceDpi)}>
        <p>
          写真の解像度: <strong>約 {Math.round(p.sourceDpi)} dpi</strong>
          {level === 'good' ? '（印刷に十分です）' : level === 'fair' ? '（やや不足。少し粗く見えることがあります）' : '（不足しています。印刷すると粗く見えます）'}
        </p>
        {level !== 'good' && <p>拡大しすぎていないか確認するか、もっと大きい（画素数の多い）写真を使ってください。目安は {DPI_GOOD} dpi 以上です。</p>}
        <p class="hint">
          書き出す画像: {pxW} × {pxH} px（{s.dpi} dpi）
        </p>
      </div>

      <div class="row2">
        <Select label="書き出しの解像度" value={String(s.dpi)} options={DPI_CHOICES.map((d) => ({ id: String(d), label: `${d} dpi` }))} onChange={(v) => p.update({ dpi: Number(v) })} />
        <Select
          label="画像の形式"
          value={s.format}
          options={[
            { id: 'jpeg', label: 'JPEG（プリント向け）' },
            { id: 'png', label: 'PNG' },
          ]}
          onChange={(v) => p.update({ format: v })}
        />
      </div>

      <div class="actions">
        <button type="button" class="btn primary big" disabled={busy || !placed} onClick={() => saveImage()}>
          {paper.name.split('（')[0]}の画像を保存（{s.format === 'png' ? 'PNG' : 'JPEG'}）
        </button>
        <button type="button" class="btn big" disabled={busy || !placed} onClick={print}>
          印刷する
        </button>
        <button type="button" class="btn" disabled={busy || !placed} onClick={savePdf}>
          PDF を保存
        </button>
        <button type="button" class="btn" disabled={busy} onClick={saveSingle}>
          写真 1 枚を保存
        </button>
      </div>
      <p class="hint">
        印刷は「実際のサイズ（100%）」で、「フチなし」「用紙に合わせる」はオフにします。コンビニなどのプリントでは、保存した画像を {paper.name.split('（')[0]} で拡大・縮小せずに印刷してください。画像は用紙と同じ縦横比なので、実寸で仕上がります。
      </p>
    </div>
  );
}
