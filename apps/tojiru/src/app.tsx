import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createEngine } from './engine/client.ts';
import { closePdf, openPdf, outline, pageInfos, renderPage } from './engine/pdfjs.ts';
import type { BuildResult, Source } from './engine/types.ts';
import { formatBytes, safeName, seq, uniqueNames } from './lib/filename.ts';
import { arrayMove, groupOrder, initHistory, moveItems, normRot, nudge, push, redo, reorderGroups, undo, type History } from './lib/order.ts';
import { describeSize } from './lib/paper.ts';
import { parseRange } from './lib/range.ts';
import { COMPRESS, DEFAULT_PREFS, loadPrefs, savePrefs, type Prefs } from './lib/settings.ts';
import { sniff } from './lib/sniff.ts';
import { planSplit } from './lib/split.ts';
import { makeZip } from './lib/zip.ts';
import { blankCanvas, canvasBytes, download, normalizeImage, rasterImage, renderWatermark } from './media.ts';
import { PAGE_INIT, TABS, withLanding, withoutLanding, type Tab } from './pages.ts';
import { COLORS, defaultBase, lockedItems, toOutPages, uid, visualDims, type PageItem, type SrcFile } from './state.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { Dialog, Icon } from './components/ui.tsx';
import { PageGrid } from './components/PageGrid.tsx';
import { FileList, ImagesPanel, InfoPanel, SplitPanel, StampPanel, ToImagePanel, type Meta, type ResultInfo } from './components/Panels.tsx';

const storage = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

const BIG_FILE = 80 * 1000 * 1000;
const MANY_PAGES = 1500;
const IMAGE_KINDS = ['jpeg', 'png', 'webp', 'gif', 'bmp'];
export const ACCEPT = '.pdf,application/pdf,image/jpeg,image/png,image/webp,image/gif,image/bmp';

type Busy = { label: string; done: number; total: number };
type Toast = { text: string; kind: 'ok' | 'warn' | 'bad'; id: number };

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return !['checkbox', 'radio', 'range', 'button'].includes(type);
  }
  return false;
};

export function App({ pageId }: { pageId?: string }) {
  const init = PAGE_INIT[pageId ?? 'top'] ?? PAGE_INIT.top;
  const engine = useMemo(createEngine, []);
  // 保存されていた設定。ランディングページの用途に合わせた変更は、この画面の間だけ使い、保存はしない
  const stored = useRef<Prefs | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = loadPrefs(storage());
    stored.current = p;
    return withLanding(p, init);
  });
  const [files, setFiles] = useState<Map<string, SrcFile>>(() => new Map());
  const filesRef = useRef(files);
  filesRef.current = files;
  const [hist, setHist] = useState<History<PageItem[]>>(() => initHistory<PageItem[]>([]));
  const items = hist.present;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const anchor = useRef<string | null>(null);
  const [tab, setTab] = useState<Tab>(init.tab);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [meta, setMeta] = useState<Meta>({ title: '', author: '', subject: '', keywords: '', strip: false });
  const metaTouched = useRef(false);
  const [outName, setOutName] = useState('');
  const [ranges, setRanges] = useState('');
  const [cuts, setCuts] = useState<Set<string>>(() => new Set());
  const [pwFor, setPwFor] = useState<string | null>(null);
  const [pwError, setPwError] = useState('');
  const [help, setHelp] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const colorNext = useRef(0);
  const fileNo = useRef(new Map<string, number>());

  // ---- 設定の保存・テーマ ----
  useEffect(() => {
    const t = setTimeout(() => savePrefs(storage(), withoutLanding(prefs, stored.current!, init)), 200);
    return () => clearTimeout(t);
  }, [prefs]);
  useEffect(() => {
    const el = document.documentElement;
    if (prefs.theme === 'auto') delete el.dataset.theme;
    else el.dataset.theme = prefs.theme;
  }, [prefs.theme]);

  const say = (text: string, kind: Toast['kind'] = 'ok') => setToast({ text, kind, id: Date.now() });
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.kind === 'bad' ? 7000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const commit = (f: (cur: PageItem[]) => PageItem[]) => setHist((h) => push(h, f(h.present)));
  const patchFile = (id: string, patch: Partial<SrcFile>) =>
    setFiles((m) => {
      const f = m.get(id);
      if (!f) return m;
      const n = new Map(m);
      n.set(id, { ...f, ...patch });
      return n;
    });

  // ---- ファイルの読み込み ----
  const newFile = (file: File, kind: 'pdf' | 'image'): SrcFile => {
    const id = uid('f');
    fileNo.current.set(id, fileNo.current.size + 1);
    return { id, name: file.name || (kind === 'pdf' ? 'document.pdf' : 'image'), blob: file, size: file.size, kind, color: colorNext.current++ % COLORS, status: 'loading', pageCount: 0, pages: [] };
  };

  const appendPages = (id: string, count: number) => commit((cur) => [...cur, ...Array.from({ length: count }, (_, i) => ({ uid: uid(), src: id, index: i, rot: 0 }))]);

  async function addPdf(file: File) {
    const f = newFile(file, 'pdf');
    setFiles((m) => new Map(m).set(f.id, f));
    const src: Source = { id: f.id, blob: file, kind: 'pdf' };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const [ins, view] = await Promise.all([
      engine.inspect(src).catch(() => ({ ok: false as const, error: 'PDF を読み込めませんでした（メモリが足りない可能性があります）' })),
      openPdf(f.id, bytes).then(
        (r) => ({ ok: true as const, ...r }),
        (e: Error) => ({ ok: false as const, code: e.message }),
      ),
    ]);
    if (!ins.ok) {
      setFiles((m) => {
        const n = new Map(m);
        n.delete(f.id);
        return n;
      });
      if (view.ok) closePdf(f.id);
      say(`「${f.name}」: ${ins.error}`, 'bad');
      return;
    }
    if (ins.encrypted) {
      if (view.ok) {
        // パスワードなしで開けるが、編集の制限がかかった PDF
        const pages = await pageInfos(f.id);
        patchFile(f.id, { status: 'ready', encrypted: true, pageCount: pages.length, pages });
        appendPages(f.id, pages.length);
        say(`「${f.name}」は編集が制限された PDF のため、表示だけできます`, 'warn');
      } else if (view.code === 'NEED_PASSWORD') {
        patchFile(f.id, { status: 'locked', encrypted: true });
        setPwError('');
        setPwFor((cur) => cur ?? f.id);
      } else {
        patchFile(f.id, { status: 'error', error: '開けませんでした' });
        say(`「${f.name}」を開けませんでした`, 'bad');
      }
      return;
    }
    patchFile(f.id, { status: 'ready', pageCount: ins.pageCount, pages: ins.pages, meta: ins.meta });
    appendPages(f.id, ins.pageCount);
    if (!metaTouched.current && (ins.meta.title || ins.meta.author)) {
      metaTouched.current = true;
      setMeta((m) => ({ ...m, title: ins.meta.title, author: ins.meta.author, subject: ins.meta.subject, keywords: ins.meta.keywords }));
    }
    if (view.ok) outline(f.id).then((o) => o.length && patchFile(f.id, { outline: o }), () => {});
    if (file.size > BIG_FILE) setWarn(`「${f.name}」は ${formatBytes(file.size)} あります。端末のメモリによっては、処理に時間がかかったり途中で止まったりすることがあります。`);
  }

  async function addImage(file: File, kind: string) {
    const f = newFile(file, 'image');
    try {
      const n = await normalizeImage(file, kind as 'jpeg');
      const done: SrcFile = { ...f, blob: n.blob, mime: n.mime, status: 'ready', pageCount: 1, pages: [{ w: n.w, h: n.h, rot: 0 }], url: URL.createObjectURL(n.blob) };
      setFiles((m) => new Map(m).set(f.id, done));
      appendPages(f.id, 1);
      return true;
    } catch {
      say(`「${f.name}」は画像として読み込めませんでした`, 'bad');
      return false;
    }
  }

  async function addFiles(list: File[]) {
    if (list.length === 0) return;
    const rejected: string[] = [];
    let images = 0;
    setBusy({ label: 'ファイルを読み込んでいます', done: 0, total: list.length });
    try {
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        setBusy({ label: `読み込み中: ${file.name}`, done: i, total: list.length });
        const kind = sniff(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
        if (kind === 'pdf') await addPdf(file);
        else if (IMAGE_KINDS.includes(kind)) (await addImage(file, kind)) && images++;
        else rejected.push(file.name);
      }
    } finally {
      setBusy(null);
    }
    if (rejected.length) say(`PDF・画像（JPEG/PNG など）ではないため読み込めませんでした: ${rejected.join('、')}`, 'bad');
    else if (images && tab !== 'images' && tab !== 'toimg') say(`画像 ${images} 枚を追加しました。用紙の大きさや余白は「画像→PDF」で設定できます`);
    const total = itemsRef.current.length;
    if (total > MANY_PAGES) setWarn(`全部で ${total} ページあります。端末によっては表示や保存に時間がかかります。`);
  }

  async function unlock(password: string) {
    const id = pwFor;
    const f = id ? filesRef.current.get(id) : undefined;
    if (!id || !f) return;
    try {
      const bytes = new Uint8Array(await f.blob.arrayBuffer());
      await openPdf(id, bytes, password);
      const pages = await pageInfos(id);
      patchFile(id, { status: 'ready', unlocked: true, pageCount: pages.length, pages });
      appendPages(id, pages.length);
      outline(id).then((o) => o.length && patchFile(id, { outline: o }), () => {});
      nextLocked(id);
      say(`「${f.name}」を開きました（表示と PDF→画像 だけ使えます）`, 'warn');
    } catch (e) {
      setPwError((e as Error).message === 'BAD_PASSWORD' ? 'パスワードが違います' : '開けませんでした');
    }
  }
  const nextLocked = (doneId: string) => {
    setPwError('');
    const rest = [...filesRef.current.values()].filter((x) => x.status === 'locked' && x.id !== doneId);
    setPwFor(rest[0]?.id ?? null);
  };
  const skipLocked = () => {
    const id = pwFor;
    if (!id) return;
    setFiles((m) => {
      const n = new Map(m);
      n.delete(id);
      return n;
    });
    nextLocked(id);
  };

  // ページの外へのドロップ（ページ全体で受ける）
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragOver(true);
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragOver(false);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragOver(false);
      void addFiles([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  });

  // ---- 選択 ----
  const select = (id: string, mode: 'toggle' | 'range' | 'only') => {
    setSelected((cur) => {
      if (mode === 'only') return new Set([id]);
      if (mode === 'range' && anchor.current) {
        const ids = itemsRef.current.map((x) => x.uid);
        const a = ids.indexOf(anchor.current);
        const b = ids.indexOf(id);
        if (a >= 0 && b >= 0) {
          const n = new Set(cur);
          for (let i = Math.min(a, b); i <= Math.max(a, b); i++) n.add(ids[i]);
          return n;
        }
      }
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      anchor.current = id;
      return n;
    });
  };
  // 消えたページは選択から外す
  useEffect(() => {
    const ids = new Set(items.map((x) => x.uid));
    setSelected((cur) => {
      const n = new Set([...cur].filter((x) => ids.has(x)));
      return n.size === cur.size ? cur : n;
    });
    setCuts((cur) => {
      const n = new Set([...cur].filter((x) => ids.has(x)));
      return n.size === cur.size ? cur : n;
    });
  }, [items]);

  // ---- ページの編集 ----
  const targets = () => (selected.size ? selected : new Set(items.map((x) => x.uid)));
  const rotate = (delta: number, only?: string) => {
    if (!items.length) return;
    const t = only ? new Set([only]) : targets();
    commit((cur) => cur.map((it) => (t.has(it.uid) ? { ...it, rot: normRot(it.rot + delta) } : it)));
    if (!only) say(selected.size ? `${t.size} ページを${delta > 0 ? '右' : '左'}に回転しました` : `すべてのページ（${t.size} ページ）を${delta > 0 ? '右' : '左'}に回転しました`);
  };
  const remove = (only?: string) => {
    const t = only ? new Set([only]) : selected;
    if (!t.size) return;
    commit((cur) => cur.filter((it) => !t.has(it.uid)));
    say(`${t.size} ページを削除しました（Ctrl+Z で元に戻せます）`);
  };
  const duplicate = (only?: string) => {
    const t = only ? new Set([only]) : selected;
    if (!t.size) return;
    const fresh = new Set<string>();
    commit((cur) =>
      cur.flatMap((it) => {
        if (!t.has(it.uid)) return [it];
        const c = { ...it, uid: uid() };
        fresh.add(c.uid);
        return [it, c];
      }),
    );
    say(`${t.size} ページを複製しました`);
  };
  const insertBlank = () => {
    const cur = items;
    let at = cur.length;
    for (let i = cur.length - 1; i >= 0; i--)
      if (selected.has(cur[i].uid)) {
        at = i + 1;
        break;
      }
    const ref = cur[at - 1] ?? cur[0];
    const d = ref ? visualDims(ref, files) : { w: 595.28, h: 841.89 };
    const item: PageItem = { uid: uid(), src: '', index: -1, rot: 0, blank: { w: d.w, h: d.h } };
    commit((c) => [...c.slice(0, at), item, ...c.slice(at)]);
    setSelected(new Set([item.uid]));
    say(`${at + 1} ページ目に空白ページを入れました（${describeSize(d.w, d.h)}）`);
  };
  const doUndo = () => setHist((h) => undo(h));
  const doRedo = () => setHist((h) => redo(h));
  const onDrop = (id: string, to: number) => {
    const pick = selected.has(id) ? (x: PageItem) => selected.has(x.uid) : (x: PageItem) => x.uid === id;
    commit((cur) => {
      const next = moveItems(cur, pick, to);
      return next.every((x, i) => x === cur[i]) ? cur : next;
    });
  };
  const move = (delta: -1 | 1) => {
    if (!selected.size) return;
    commit((cur) => nudge(cur, (x) => selected.has(x.uid), delta));
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`li[data-uid="${[...selected][0]}"] input.sel`)?.focus());
  };

  // ---- ファイル単位 ----
  const fileOrder = groupOrder(
    items.filter((x) => !x.blank),
    (x) => x.src,
  );
  const listedFiles = [...fileOrder.map((id) => files.get(id)!).filter(Boolean), ...[...files.values()].filter((f) => f.status === 'locked' || (f.status === 'loading' && !fileOrder.includes(f.id)))];
  const moveFile = (id: string, dir: -1 | 1) => commit((cur) => reorderGroups(cur, (x) => (x.blank ? `blank:${x.uid}` : x.src), arrayMove(fileOrder, fileOrder.indexOf(id), fileOrder.indexOf(id) + dir)));
  const dropFile = (id: string, to: number) => {
    const from = fileOrder.indexOf(id);
    if (from < 0) return;
    const order = arrayMove(fileOrder, from, to > from ? to - 1 : to);
    commit((cur) => reorderGroups(cur, (x) => (x.blank ? `blank:${x.uid}` : x.src), order));
  };
  const sortByName = () => {
    const order = [...fileOrder].sort((a, b) => (files.get(a)?.name ?? '').localeCompare(files.get(b)?.name ?? '', 'ja', { numeric: true }));
    commit((cur) => reorderGroups(cur, (x) => (x.blank ? `blank:${x.uid}` : x.src), order));
    say('ファイル名の順に並べました');
  };
  const removeFile = (id: string) => {
    const f = files.get(id);
    commit((cur) => cur.filter((x) => x.src !== id));
    if (f?.status === 'locked') {
      setFiles((m) => {
        const n = new Map(m);
        n.delete(id);
        return n;
      });
    }
    say(`「${f?.name}」を外しました（Ctrl+Z で元に戻せます）`);
  };
  const applyRange = (id: string, text: string): string | null => {
    const f = files.get(id);
    if (!f) return null;
    const r = parseRange(text, f.pageCount);
    if (!r.ok) return r.error;
    commit((cur) => {
      const first = cur.findIndex((x) => x.src === id);
      const rotOf = new Map(cur.filter((x) => x.src === id).map((x) => [x.index, x.rot]));
      const block = r.pages.map((i) => ({ uid: uid(), src: id, index: i, rot: rotOf.get(i) ?? 0 }));
      const rest = cur.filter((x) => x.src !== id);
      const at = first < 0 ? rest.length : cur.slice(0, first).filter((x) => x.src !== id).length;
      return [...rest.slice(0, at), ...block, ...rest.slice(at)];
    });
    say(`「${f.name}」を ${r.pages.length} ページにしました`);
    return null;
  };

  // ---- 出力 ----
  const base = safeName(outName.trim() || defaultBase(items, files));
  const compressOn = prefs.compress !== 'off';

  async function runBuild(parts: { name: string; pages: PageItem[] }[], opt: { compress?: boolean } = {}): Promise<BuildResult | null> {
    const all = parts.flatMap((p) => p.pages);
    if (all.length === 0) {
      say('保存するページがありません', 'warn');
      return null;
    }
    const locked = lockedItems(all, files);
    if (locked.length) {
      say(`パスワード付き（編集が制限された）PDF のページは保存に含められません（${locked.length} ページ）。そのページを削除するか、「PDF→画像」で画像として保存してください`, 'bad');
      return null;
    }
    const used = [...new Set(all.filter((x) => !x.blank).map((x) => x.src))].map((id) => files.get(id)!);
    const sources: Source[] = used.map((f) => ({ id: f.id, blob: f.blob, kind: f.kind, mime: f.mime, w: f.pages[0]?.w, h: f.pages[0]?.h }));
    setBusy({ label: '準備しています', done: 0, total: all.length });
    try {
      const wm = prefs.watermark.on && prefs.watermark.text.trim() ? await renderWatermark(prefs.watermark.text.trim(), prefs.watermark.size, prefs.watermark.color) : undefined;
      const level = prefs.compress === 'off' ? (opt.compress ? 'medium' : 'off') : prefs.compress;
      const job = {
        parts: parts.map((p) => ({ name: p.name, pages: toOutPages(p.pages, files) })),
        layout: prefs.layout,
        sources,
        finish: {
          numbers: prefs.numbers.on ? prefs.numbers : undefined,
          watermark: wm ? { ...wm, opacity: prefs.watermark.opacity, angle: prefs.watermark.angle, tile: prefs.watermark.tile } : undefined,
          meta: { strip: meta.strip, title: meta.title.trim(), author: meta.author.trim(), subject: meta.subject.trim(), keywords: meta.keywords.trim() },
          compress: level === 'off' ? undefined : { quality: COMPRESS[level].quality, maxSide: COMPRESS[level].maxSide },
        },
      };
      return await engine.build(job, (p) => setBusy(p));
    } catch (e) {
      const m = (e as Error).message;
      say(m === 'WORKER_CRASHED' ? '処理が止まりました。メモリが足りない可能性があります。ページ数を減らして試してください' : `保存できませんでした（${m}）`, 'bad');
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function savePdf(opt: { compress?: boolean } = {}) {
    const name = `${base}.pdf`;
    const r = await runBuild([{ name, pages: items }], opt);
    if (!r) return;
    const out = r.parts[0];
    const usedIds = [...new Set(items.filter((x) => !x.blank).map((x) => x.src))];
    const before = usedIds.reduce((a, id) => a + (files.get(id)?.size ?? 0), 0);
    if (r.stats) {
      const info: ResultInfo = { name, pages: out.pageCount, before, after: out.bytes.length, stats: r.stats };
      // 大きくなった、または圧縮し直せた画像が 1 つもないときは「効果なし」として、自動では保存しない
      if (out.bytes.length >= before || r.stats.recompressed === 0) {
        setResult({ ...info, noEffect: true, pending: out.bytes });
        say(r.stats.recompressed === 0 ? '軽量化の効果がありませんでした（圧縮し直せる画像がありません。保存していません）' : '軽量化の効果がありませんでした（元のファイルのほうが小さいため、保存していません）', 'warn');
        setTab('info');
        return;
      }
      setResult(info);
    } else setResult({ name, pages: out.pageCount, before, after: out.bytes.length });
    download(out.bytes, name, 'application/pdf');
    say(`保存しました: ${name}（${out.pageCount} ページ・${formatBytes(out.bytes.length)}）`);
  }

  const extractSel = async () => {
    if (!selected.size) return;
    const pages = items.filter((x) => selected.has(x.uid));
    const name = `${base}_抽出.pdf`;
    const r = await runBuild([{ name, pages }]);
    if (!r) return;
    download(r.parts[0].bytes, name, 'application/pdf');
    say(`${pages.length} ページを取り出して保存しました: ${name}`);
  };

  const bookmarks = useMemo(() => {
    const out: { at: number; title: string }[] = [];
    const seen = new Set<string>();
    items.forEach((it, i) => {
      if (it.blank) return;
      const f = files.get(it.src);
      for (const b of f?.outline ?? []) {
        const k = `${it.src}:${b.index}`;
        if (b.index === it.index && !seen.has(k)) {
          seen.add(k);
          out.push({ at: i, title: b.title });
        }
      }
    });
    return out;
  }, [items, files]);

  const plan = useMemo(
    () =>
      planSplit(items.length, {
        mode: prefs.splitMode,
        ranges,
        every: prefs.splitEvery,
        bookmarks,
        cuts: items.map((x, i) => (cuts.has(x.uid) ? i : -1)).filter((i) => i >= 0),
      }),
    [items, prefs.splitMode, prefs.splitEvery, ranges, bookmarks, cuts],
  );

  async function doSplit() {
    if (!plan.ok) return say(plan.error, 'warn');
    const n = plan.parts.length;
    const names = uniqueNames(plan.parts.map((p, i) => `${base}_${seq(i + 1, n)}${p.title ? `_${safeName(p.title, 40)}` : prefs.splitMode === 'ranges' ? `_p${p.label}` : ''}.pdf`));
    const r = await runBuild(plan.parts.map((p, i) => ({ name: names[i], pages: p.pages.map((k) => items[k]) })));
    if (!r) return;
    if (r.parts.length === 1) {
      download(r.parts[0].bytes, r.parts[0].name, 'application/pdf');
      say(`保存しました: ${r.parts[0].name}`);
      return;
    }
    const zip = makeZip(r.parts.map((p) => ({ name: p.name, data: p.bytes })));
    const zname = `${base}_分割.zip`;
    download(zip, zname, 'application/zip');
    say(`${r.parts.length} 個の PDF に分けて保存しました: ${zname}（${formatBytes(zip.length)}）`);
  }

  async function exportImages() {
    const e = prefs.exportImg;
    const list = e.target === 'selected' && selected.size ? items.filter((x) => selected.has(x.uid)) : items;
    if (!list.length) return say('書き出すページがありません', 'warn');
    const blocked = list.filter((x) => !x.blank && files.get(x.src)?.encrypted && !files.get(x.src)?.unlocked);
    if (blocked.length) return say('編集が制限された PDF のページは画像にできません。そのページを外してください', 'bad');
    const ext = e.format === 'png' ? 'png' : 'jpg';
    const out: { name: string; data: Uint8Array }[] = [];
    const scale0 = e.dpi / 72;
    try {
      for (let i = 0; i < list.length; i++) {
        setBusy({ label: `画像にしています（${i + 1} / ${list.length}）`, done: i, total: list.length });
        const it = list[i];
        const d = visualDims(it, files);
        // 大きすぎるキャンバスは作れないので、4,000 万画素・長辺 12,000px までに抑える
        const scale = Math.min(scale0, Math.sqrt(40e6 / (d.w * d.h)), 12000 / Math.max(d.w, d.h));
        let c: HTMLCanvasElement;
        if (it.blank) c = blankCanvas(d.w, d.h, scale);
        else {
          const f = files.get(it.src)!;
          if (f.kind === 'image') c = await rasterImage(f.blob, it.rot, 12000);
          else c = await renderPage(f.id, it.index, scale, it.rot);
        }
        out.push({ name: `${base}_${seq(i + 1, list.length)}.${ext}`, data: await canvasBytes(c, e.format, e.quality) });
        c.width = c.height = 0;
      }
    } catch {
      setBusy(null);
      return say('画像にできませんでした（メモリが足りない可能性があります。解像度を下げてください）', 'bad');
    }
    setBusy(null);
    if (out.length === 1) {
      download(out[0].data, out[0].name, e.format === 'png' ? 'image/png' : 'image/jpeg');
      return say(`保存しました: ${out[0].name}`);
    }
    const zip = makeZip(out);
    const zname = `${base}_画像.zip`;
    download(zip, zname, 'application/zip');
    say(`${out.length} 枚の画像を保存しました: ${zname}（${formatBytes(zip.length)}）`);
  }

  // ---- キーボード ----
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (busy || pwFor || help) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (mod && (k === 's' || k === 'S')) {
      e.preventDefault();
      if (items.length) void savePdf();
      return;
    }
    if (isTyping(e.target)) return;
    if (mod && !e.shiftKey && (k === 'z' || k === 'Z')) return e.preventDefault(), doUndo();
    if (mod && ((e.shiftKey && (k === 'z' || k === 'Z')) || k === 'y' || k === 'Y')) return e.preventDefault(), doRedo();
    if (mod && (k === 'a' || k === 'A')) {
      if (!items.length) return;
      e.preventDefault();
      return setSelected(new Set(items.map((x) => x.uid)));
    }
    if (mod || (e.altKey && !k.startsWith('Arrow'))) return;
    if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowUp')) return e.preventDefault(), move(-1);
    if (e.altKey && (k === 'ArrowRight' || k === 'ArrowDown')) return e.preventDefault(), move(1);
    switch (k) {
      case 'o':
      case 'O':
        return fileInput.current?.click();
      case 'Escape':
        return setSelected(new Set());
      case 'Delete':
      case 'Backspace':
        if (selected.size) e.preventDefault();
        return remove();
      case 'r':
        return rotate(90);
      case 'R':
        return rotate(-90);
      case 'l':
      case 'L':
        return rotate(-90);
      case 'd':
      case 'D':
        return duplicate();
      case 'b':
      case 'B':
        return items.length ? insertBlank() : undefined;
      case 'e':
      case 'E':
        return void extractSel();
      case '?':
        return setHelp(true);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const resetPrefs = () => {
    setPrefs({ ...DEFAULT_PREFS });
    say('設定を初期状態に戻しました');
  };

  const pageCount = items.length;
  const fileCount = fileOrder.length;
  const selCount = selected.size;
  const has = pageCount > 0;
  const finishing = [prefs.numbers.on && 'ページ番号', prefs.watermark.on && '透かし', compressOn && '軽量化', meta.strip && '情報の削除'].filter(Boolean) as string[];
  const pwFile = pwFor ? files.get(pwFor) : undefined;

  return (
    <div class={`app${busy ? ' is-busy' : ''}`}>
      <input
        ref={fileInput}
        id="file-input"
        type="file"
        multiple
        accept={ACCEPT}
        class="vh"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const el = e.target as HTMLInputElement;
          void addFiles([...(el.files ?? [])]);
          el.value = '';
        }}
      />
      <div class="work">
        <div class="toolbar" role="toolbar" aria-label="ページの操作">
          <button type="button" class="btn primary" onClick={() => fileInput.current?.click()} data-testid="add">
            <Icon name="plus" /> ファイルを追加
          </button>
          <span class="tb-group">
            <button type="button" class="btn" disabled={!has} onClick={() => setSelected(new Set(items.map((x) => x.uid)))}>
              すべて選択
            </button>
            <button type="button" class="btn" disabled={!selCount} onClick={() => setSelected(new Set())}>
              選択を解除
            </button>
          </span>
          <span class="tb-group">
            <button type="button" class="btn icon-text" disabled={!has} onClick={() => rotate(-90)} title="左に回転（L / Shift+R）">
              <Icon name="rotl" /> <span>左に回転</span>
            </button>
            <button type="button" class="btn icon-text" disabled={!has} onClick={() => rotate(90)} title="右に回転（R）">
              <Icon name="rotr" /> <span>右に回転</span>
            </button>
            <button type="button" class="btn icon-text" disabled={!selCount} onClick={() => duplicate()} title="複製（D）">
              <Icon name="copy" /> <span>複製</span>
            </button>
            <button type="button" class="btn icon-text" disabled={!has} onClick={insertBlank} title="空白ページを入れる（B）">
              <Icon name="blank" /> <span>空白ページ</span>
            </button>
            <button type="button" class="btn icon-text danger" disabled={!selCount} onClick={() => remove()} title="削除（Delete）" data-testid="delete">
              <Icon name="trash" /> <span>削除</span>
            </button>
            <button type="button" class="btn icon-text" disabled={!selCount} onClick={() => void extractSel()} title="選んだページを PDF に（E）" data-testid="extract">
              <Icon name="extract" /> <span>抽出</span>
            </button>
          </span>
          <span class="tb-group">
            <button type="button" class="btn icon-only" disabled={!hist.past.length} onClick={doUndo} aria-label="元に戻す" title="元に戻す（Ctrl+Z）" data-testid="undo">
              <Icon name="undo" />
            </button>
            <button type="button" class="btn icon-only" disabled={!hist.future.length} onClick={doRedo} aria-label="やり直す" title="やり直す（Ctrl+Shift+Z）" data-testid="redo">
              <Icon name="redo" />
            </button>
          </span>
          <label class="zoom">
            <span>表示サイズ</span>
            <input type="range" min={90} max={260} step={10} value={prefs.thumb} aria-label="サムネイルの表示サイズ" onInput={(e) => setPrefs((p) => ({ ...p, thumb: Number((e.target as HTMLInputElement).value) }))} />
          </label>
          <button type="button" class="btn icon-only" onClick={() => setHelp(true)} aria-label="キーボード操作の一覧" title="キーボード操作（?）">
            <Icon name="help" />
          </button>
        </div>
        <p class="summary" data-testid="summary" aria-live="polite">
          {has ? (
            <>
              {fileCount} ファイル・<strong>{pageCount}</strong> ページ{selCount ? `（${selCount} ページを選択中）` : ''}
            </>
          ) : (
            'まだファイルがありません'
          )}
        </p>
        {warn && (
          <div class="banner warn" role="alert">
            <p>{warn}</p>
            <button type="button" class="btn small" onClick={() => setWarn(null)}>
              閉じる
            </button>
          </div>
        )}
        {busy && (
          <div class="progress" role="status" data-testid="progress">
            <span>{busy.label}</span>
            <progress max={Math.max(1, busy.total)} value={busy.done} aria-label="進み具合" />
            <span class="pct">{busy.total ? Math.round((busy.done / busy.total) * 100) : 0}%</span>
          </div>
        )}
        {has ? (
          <PageGrid
            items={items}
            files={files}
            selected={selected}
            thumb={prefs.thumb}
            onSelect={select}
            onDrop={onDrop}
            onAction={(id, a) => (a === 'rotr' ? rotate(90, id) : a === 'rotl' ? rotate(-90, id) : a === 'delete' ? remove(id) : duplicate(id))}
            cutMode={tab === 'split' && prefs.splitMode === 'cut'}
            cuts={cuts}
            onToggleCut={(id) =>
              setCuts((c) => {
                const n = new Set(c);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              })
            }
            numbers={prefs.numbers}
            watermark={prefs.watermark}
            fileNo={fileNo.current}
          />
        ) : (
          <div class={`dropzone${dragOver ? ' over' : ''}`} data-testid="dropzone">
            <svg class="dz-art" viewBox="0 0 120 90" aria-hidden="true">
              <rect x="14" y="10" width="46" height="62" rx="5" class="dz-a" />
              <rect x="46" y="18" width="46" height="62" rx="5" class="dz-b" />
              <path d="M58 46h18M58 54h26M58 62h14" class="dz-l" />
              <circle cx="96" cy="20" r="12" class="dz-c" />
              <path d="M96 14v12M90 20h12" class="dz-p" />
            </svg>
            <p class="dz-title">{init.drop}</p>
            <p class="dz-sub">PDF・JPEG・PNG に対応。複数まとめて選べます</p>
            <button type="button" class="btn primary big" onClick={() => fileInput.current?.click()} data-testid="pick">
              ファイルを選ぶ
            </button>
            <p class="dz-privacy">
              <Icon name="lock" size={14} /> ファイルはアップロードされません。処理はすべてこの端末の中で行います
            </p>
          </div>
        )}
        {dragOver && has && <div class="drop-veil" aria-hidden="true">ドロップして追加</div>}
      </div>

      <aside class="panel" aria-label="操作の設定">
        <div class="tabs" role="tablist" aria-label="機能">
          {TABS.map((t) => (
            <button
              type="button"
              role="tab"
              key={t.id}
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              class={tab === t.id ? 'on' : ''}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => {
                const i = TABS.findIndex((x) => x.id === tab);
                const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -2;
                if (j === -2) return;
                e.preventDefault();
                const n = TABS[(j + TABS.length) % TABS.length];
                setTab(n.id);
                requestAnimationFrame(() => document.getElementById(`tab-${n.id}`)?.focus());
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div class="tabpanel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'merge' && (
            <FileList
              files={listedFiles}
              items={items}
              onMove={moveFile}
              onDropFile={dropFile}
              onRemove={removeFile}
              onRange={applyRange}
              onSort={sortByName}
              onUnlock={(id) => (setPwError(''), setPwFor(id))}
              fileNo={fileNo.current}
            />
          )}
          {tab === 'split' && (
            <SplitPanel
              prefs={prefs}
              setPrefs={setPrefs}
              ranges={ranges}
              setRanges={setRanges}
              plan={plan}
              hasBookmarks={bookmarks.length > 0}
              cutCount={cuts.size}
              onClearCuts={() => setCuts(new Set())}
              disabled={!has || !!busy}
              onRun={() => void doSplit()}
            />
          )}
          {tab === 'images' && <ImagesPanel prefs={prefs} setPrefs={setPrefs} imageCount={items.filter((x) => files.get(x.src)?.kind === 'image').length} onAdd={() => fileInput.current?.click()} />}
          {tab === 'toimg' && (
            <ToImagePanel prefs={prefs} setPrefs={setPrefs} selCount={selCount} first={items[0] ? visualDims(items[0], files) : null} disabled={!has || !!busy} onRun={() => void exportImages()} count={prefs.exportImg.target === 'selected' && selCount ? selCount : pageCount} />
          )}
          {tab === 'stamp' && <StampPanel prefs={prefs} setPrefs={setPrefs} />}
          {tab === 'info' && (
            <InfoPanel
              prefs={prefs}
              setPrefs={setPrefs}
              meta={meta}
              setMeta={(m) => {
                metaTouched.current = true;
                setMeta(m);
              }}
              result={result}
              disabled={!has || !!busy}
              onCompress={() => void savePdf({ compress: true })}
              onSaveAnyway={() => {
                if (!result?.pending) return;
                download(result.pending, result.name, 'application/pdf');
                setResult({ ...result, pending: undefined });
                say(`保存しました: ${result.name}`);
              }}
            />
          )}
        </div>
        <div class="savebar">
          <label class="outname">
            <span>保存するファイル名</span>
            <span class="outname-row">
              <input type="text" value={outName} placeholder={defaultBase(items, files)} onInput={(e) => setOutName((e.target as HTMLInputElement).value)} data-testid="outname" />
              <span class="ext">.pdf</span>
            </span>
          </label>
          {finishing.length > 0 && (
            <p class="finishing" data-testid="finishing">
              保存時に: {finishing.join('・')}
            </p>
          )}
          <button type="button" class="btn primary big wide" disabled={!has || !!busy} onClick={() => void savePdf()} data-testid="save-pdf">
            <Icon name="save" /> PDF を保存{has ? `（${pageCount} ページ）` : ''}
          </button>
        </div>
        <div class="panel-foot">
          <label class="theme">
            <span>表示</span>
            <select value={prefs.theme} onChange={(e) => setPrefs((p) => ({ ...p, theme: (e.target as HTMLSelectElement).value as Prefs['theme'] }))} aria-label="表示の色">
              <option value="auto">自動（端末に合わせる）</option>
              <option value="light">ライト</option>
              <option value="dark">ダーク</option>
            </select>
          </label>
          <button type="button" class="btn small ghost" onClick={resetPrefs}>
            設定を初期状態に戻す
          </button>
          <p class="engine-note">処理: {engine.kind === 'worker' ? 'Web Worker（端末内）' : 'メインスレッド（端末内）'}</p>
        </div>
        <AdSlot place="panel" />
      </aside>

      <div class={`toast${toast ? ` ${toast.kind}` : ''}`} role="status" aria-live="polite" data-testid="toast">
        {toast?.text}
      </div>

      <Dialog open={!!pwFile} title="パスワードを入れて開く" onClose={skipLocked}>
        <PasswordForm key={pwFor ?? ''} name={pwFile?.name ?? ''} error={pwError} onSubmit={(pw) => void unlock(pw)} onSkip={skipLocked} />
      </Dialog>

      <Dialog open={help} title="キーボード操作" onClose={() => setHelp(false)} wide>
        <dl class="keys">
          {(
            [
              ['O', 'ファイルを追加'],
              ['Ctrl + S（⌘ + S）', 'PDF を保存'],
              ['← → ↑ ↓', 'ページの間を移動（ページのチェックボックスで）'],
              ['Space', 'ページを選ぶ／外す'],
              ['Shift + クリック', '範囲をまとめて選ぶ'],
              ['Ctrl + A', 'すべて選択'],
              ['Esc', '選択を解除'],
              ['Alt + ← →', '選んだページを前後に移動'],
              ['R ／ L（Shift + R）', '右に回転 ／ 左に回転（選んでいなければ全ページ）'],
              ['D', '選んだページを複製'],
              ['B', '選んだページの後ろに空白ページ'],
              ['Delete', '選んだページを削除'],
              ['E', '選んだページを抽出して保存'],
              ['Ctrl + Z ／ Ctrl + Shift + Z', '元に戻す ／ やり直す'],
              ['?', 'この一覧'],
            ] as const
          ).map(([a, b]) => (
            <div key={a}>
              <dt>
                <kbd>{a}</kbd>
              </dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
        <p class="hint">マウスではページをドラッグして並べ替えられます。スマホではページの右上のつまみ（⋮⋮）を長押ししたまま動かします。</p>
      </Dialog>
    </div>
  );
}

function PasswordForm({ name, error, onSubmit, onSkip }: { name: string; error: string; onSubmit: (pw: string) => void; onSkip: () => void }) {
  const [pw, setPw] = useState('');
  return (
    <form
      class="pw-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (pw) onSubmit(pw);
      }}
    >
      <p>
        「<strong>{name}</strong>」はパスワードで保護されています。開くためのパスワードを入れてください。
      </p>
      <label class="field">
        <span>パスワード</span>
        <input type="password" value={pw} autoComplete="off" autoFocus onInput={(e) => setPw((e.target as HTMLInputElement).value)} aria-invalid={!!error} aria-describedby="pw-err pw-note" data-testid="pw-input" />
      </label>
      <p id="pw-err" class="error" role="alert">
        {error}
      </p>
      <p id="pw-note" class="hint">
        パスワードはこの端末の中で PDF を開くためだけに使い、保存も送信もしません。パスワード付きの PDF は表示と「PDF→画像」だけ使えます（保護の解除はしません）。
      </p>
      <div class="row-end">
        <button type="button" class="btn" onClick={onSkip}>
          このファイルを外す
        </button>
        <button type="submit" class="btn primary" disabled={!pw}>
          開く
        </button>
      </div>
    </form>
  );
}

