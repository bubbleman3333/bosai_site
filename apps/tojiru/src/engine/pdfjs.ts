/**
 * pdf.js（Apache-2.0）でページを描く。サムネイル・PDF→画像・しおりの読み取りに使う。
 * pdf.js 自体の処理は pdf.js の Web Worker で行う。フォント用の CMap なども同じサイトから読む（外部 CDN は使わない）。
 */
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
type Doc = Awaited<ReturnType<PdfJs['getDocument']>['promise']>;

let lib: Promise<PdfJs> | undefined;
function load(): Promise<PdfJs> {
  lib ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((m) => {
    m.GlobalWorkerOptions.workerSrc = workerUrl;
    return m;
  });
  return lib;
}

const asset = (dir: string) => `${import.meta.env.BASE_URL}pdfjs/${dir}/`;

export type OpenError = 'NEED_PASSWORD' | 'BAD_PASSWORD' | 'INVALID';

const docs = new Map<string, Promise<Doc>>();
const tasks = new Map<string, { destroy(): Promise<void> }>();
const thumbs = new Map<string, Promise<string>>();

export async function openPdf(id: string, data: Uint8Array, password?: string): Promise<{ numPages: number }> {
  const m = await load();
  const task = m.getDocument({
    data,
    password,
    cMapUrl: asset('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: asset('standard_fonts'),
    wasmUrl: asset('wasm'),
    iccUrl: asset('iccs'),
    enableXfa: false,
    stopAtErrors: false,
  });
  const p = task.promise;
  docs.set(id, p);
  tasks.set(id, task);
  try {
    const d = await p;
    return { numPages: d.numPages };
  } catch (e) {
    docs.delete(id);
    tasks.delete(id);
    void task.destroy();
    const err = e as { name?: string; code?: number };
    if (err?.name === 'PasswordException') throw new Error(err.code === m.PasswordResponses.INCORRECT_PASSWORD ? 'BAD_PASSWORD' : 'NEED_PASSWORD');
    throw new Error('INVALID');
  }
}

export function closePdf(id: string) {
  const t = tasks.get(id);
  docs.delete(id);
  tasks.delete(id);
  for (const k of [...thumbs.keys()]) if (k.startsWith(`${id}:`)) {
    void thumbs.get(k)!.then((u) => URL.revokeObjectURL(u)).catch(() => {});
    thumbs.delete(k);
  }
  void t?.destroy().catch(() => {});
}

/** 同時に描く数を絞る */
let running = 0;
const queue: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((r) => queue.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    queue.shift()?.();
  }
}

/** ページを canvas に描く（rotation は元の /Rotate に足す角度） */
export async function renderPage(id: string, index: number, scale: number, extraRot = 0, background = '#ffffff'): Promise<HTMLCanvasElement> {
  const d = await docs.get(id);
  if (!d) throw new Error('NOT_OPEN');
  const page = await d.getPage(index + 1);
  const viewport = page.getViewport({ scale, rotation: (page.rotate + extraRot) % 360 });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(viewport.width));
  c.height = Math.max(1, Math.floor(viewport.height));
  await page.render({ canvas: c, viewport, background }).promise;
  page.cleanup();
  return c;
}

/** サムネイル（長いほうの辺が px）。回転は画面で CSS で付ける */
export function thumbnail(id: string, index: number, px: number): Promise<string> {
  const key = `${id}:${index}`;
  let p = thumbs.get(key);
  if (!p) {
    p = slot(async () => {
      const d = await docs.get(id);
      if (!d) throw new Error('NOT_OPEN');
      const page = await d.getPage(index + 1);
      const vp = page.getViewport({ scale: 1, rotation: page.rotate });
      const scale = px / Math.max(vp.width, vp.height);
      page.cleanup();
      const c = await renderPage(id, index, scale);
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', 0.82));
      return URL.createObjectURL(blob);
    });
    thumbs.set(key, p);
    p.catch(() => thumbs.delete(key));
  }
  return p;
}

/** しおり（目次）の最上位の項目と、それが指すページ（0 始まり） */
export async function outline(id: string): Promise<{ title: string; index: number }[]> {
  const d = await docs.get(id);
  if (!d) return [];
  const items = (await d.getOutline()) ?? [];
  const out: { title: string; index: number }[] = [];
  for (const it of items) {
    try {
      let dest = it.dest as unknown;
      if (typeof dest === 'string') dest = await d.getDestination(dest);
      if (!Array.isArray(dest) || dest.length === 0) continue;
      const ref = dest[0];
      const index = typeof ref === 'number' ? ref : await d.getPageIndex(ref);
      if (index >= 0 && index < d.numPages) out.push({ title: (it.title || '').trim() || `しおり ${out.length + 1}`, index });
    } catch {
      /* 壊れたしおりは飛ばす */
    }
  }
  return out;
}

/** pdf.js で開いた文書の各ページの大きさ（pt）と回転（暗号化された PDF など pdf-lib で読めないとき用） */
export async function pageInfos(id: string): Promise<{ w: number; h: number; rot: number }[]> {
  const d = await docs.get(id);
  if (!d) return [];
  const out: { w: number; h: number; rot: number }[] = [];
  for (let i = 1; i <= d.numPages; i++) {
    const p = await d.getPage(i);
    const [x0, y0, x1, y1] = p.view;
    out.push({ w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), rot: p.rotate });
    p.cleanup();
  }
  return out;
}
