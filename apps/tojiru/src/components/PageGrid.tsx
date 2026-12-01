import { useEffect, useRef, useState } from 'preact/hooks';
import { thumbnail } from '../engine/pdfjs.ts';
import { planNumbers } from '../lib/place.ts';
import type { NumberSettings, WatermarkSettings } from '../lib/settings.ts';
import { visualDims, type PageItem, type SrcFile } from '../state.ts';
import { useDragSort } from './dragSort.ts';
import { Icon } from './ui.tsx';
import { WM_FONT } from '../media.ts';

function Thumb({ item, file, px }: { item: PageItem; file?: SrcFile; px: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string | null>(file?.kind === 'image' ? (file.url ?? null) : null);
  const [failed, setFailed] = useState(false);
  const canRender = !item.blank && file?.kind === 'pdf' && (file.status === 'ready' || (file.encrypted && file.unlocked));
  useEffect(() => {
    if (!canRender || !file) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const want = Math.round(Math.min(600, px * Math.min(2, window.devicePixelRatio || 1)));
        // 大きさの段階をそろえてキャッシュを効かせる
        const step = want <= 200 ? 200 : want <= 360 ? 360 : 600;
        thumbnail(file.id, item.index, step).then(
          (u) => alive && setUrl(u),
          () => alive && setFailed(true),
        );
      },
      { rootMargin: '400px' },
    );
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [file?.id, file?.status, file?.unlocked, item.index, canRender, px > 200]);

  const info = item.blank ? { w: item.blank.w, h: item.blank.h, rot: 0 } : (file?.pages[item.index] ?? { w: 595, h: 842, rot: 0 });
  // 画像（サムネイル）は元の /Rotate を反映済み。追加の回転だけ CSS で回す
  const baseRot = file?.kind === 'pdf' ? info.rot : 0;
  const bw = baseRot % 180 ? info.h : info.w;
  const bh = baseRot % 180 ? info.w : info.h;
  const ar = `${bw} / ${bh}`;
  const rot = item.rot;
  // 枠は正方形。長いほうの辺を枠に合わせるので、90 度回しても枠に収まる
  const style = { aspectRatio: ar, transform: rot ? `rotate(${rot}deg)` : undefined };
  return (
    <div class="thumb-box" ref={ref}>
      <div class={`sheet ${bw >= bh ? 'land' : 'port'}${item.blank ? ' blank' : ''}${url ? ' loaded' : ''}`} style={style} data-rot={rot}>
        {url && <img src={url} alt="" draggable={false} />}
        {!url && !item.blank && !failed && file?.status !== 'locked' && <span class="spin" aria-hidden="true" />}
        {item.blank && <span class="blank-label">空白</span>}
        {failed && <span class="blank-label">表示できません</span>}
      </div>
    </div>
  );
}

const POS_CLASS: Record<string, string> = {
  'bottom-center': 'b c',
  'bottom-right': 'b r',
  'bottom-left': 'b l',
  'top-center': 't c',
  'top-right': 't r',
  'top-left': 't l',
};

export function PageGrid(p: {
  items: PageItem[];
  files: Map<string, SrcFile>;
  selected: Set<string>;
  thumb: number;
  onSelect: (uid: string, mode: 'toggle' | 'range' | 'only') => void;
  onDrop: (uid: string, to: number) => void;
  onAction: (uid: string, action: 'rotr' | 'rotl' | 'delete' | 'dup') => void;
  cutMode: boolean;
  cuts: Set<string>;
  onToggleCut: (uid: string) => void;
  numbers: NumberSettings;
  watermark: WatermarkSettings;
  fileNo: Map<string, number>;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const { dragKey, dropIndex, onPointerDown } = useDragSort({
    container: listRef,
    itemSelector: ':scope > li.card',
    axis: 'grid',
    onDrop: p.onDrop,
    ghostText: (key) => {
      const n = p.selected.has(key) ? p.selected.size : 1;
      return `${n} ページを移動`;
    },
  });
  const numPlan = p.numbers.on ? new Map(planNumbers(p.items.length, p.numbers).map((x) => [x.index, x.text])) : null;
  const total = p.items.length;

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (!t.matches('input.sel')) return;
    const li = t.closest('li.card') as HTMLElement | null;
    const all = [...(listRef.current?.querySelectorAll<HTMLElement>(':scope > li.card') ?? [])];
    const i = li ? all.indexOf(li) : -1;
    if (i < 0) return;
    let j = i;
    if (e.altKey) return; // Alt+矢印は移動（アプリ側）
    if (e.key === 'ArrowRight') j = i + 1;
    else if (e.key === 'ArrowLeft') j = i - 1;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const top = all[i].offsetTop;
      const cols = all.filter((x) => x.offsetTop === all[0].offsetTop).length || 1;
      j = e.key === 'ArrowDown' ? i + cols : i - cols;
      void top;
    } else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = all.length - 1;
    else return;
    e.preventDefault();
    j = Math.max(0, Math.min(all.length - 1, j));
    all[j].querySelector<HTMLInputElement>('input.sel')?.focus();
    all[j].scrollIntoView({ block: 'nearest' });
  };

  return (
    <ol class="grid" ref={listRef} style={{ '--thumb': `${p.thumb}px` }} onKeyDown={onKey} aria-label="ページ一覧" data-testid="grid">
      {p.items.map((it, i) => {
        const f = it.blank ? undefined : p.files.get(it.src);
        const sel = p.selected.has(it.uid);
        const dims = visualDims(it, p.files);
        const locked = !!f?.encrypted;
        const dragging = dragKey !== null && (dragKey === it.uid || (p.selected.has(dragKey) && sel));
        const cls = ['card', sel && 'selected', dragging && 'is-dragging', dropIndex === i && 'drop-before', dropIndex === total && i === total - 1 && 'drop-after', locked && 'locked'].filter(Boolean).join(' ');
        const srcLabel = it.blank ? '空白ページ' : f?.kind === 'image' ? `画像 ${f.name}` : `${f?.name ?? ''} の ${it.index + 1} ページ目`;
        const color = f ? f.color : -1;
        return (
          <li class={cls} key={it.uid} data-uid={it.uid} data-testid="page" data-src={it.src} data-index={it.index} data-rot={it.rot} style={{ '--fc': color >= 0 ? `var(--f${color})` : '#5d625f' }}>
            <div
              class="thumb"
              onPointerDown={(e) => onPointerDown(e as unknown as PointerEvent, it.uid)}
              onClick={(e) => p.onSelect(it.uid, e.shiftKey ? 'range' : 'toggle')}
              aria-hidden="true"
            >
              <Thumb item={it} file={f} px={p.thumb} />
              {numPlan?.has(i) && <span class={`ov-num ${POS_CLASS[p.numbers.pos]}`}>{numPlan.get(i)}</span>}
              {p.watermark.on && p.watermark.text && (
                <svg class="ov-wm" viewBox="0 0 100 100" aria-hidden="true" data-text={p.watermark.text}>
                  <text x="50" y="50" text-anchor="middle" dominant-baseline="middle" transform={`rotate(${-p.watermark.angle} 50 50)`} fill={p.watermark.color} fill-opacity={Math.min(1, p.watermark.opacity * 1.6)} font-family={WM_FONT} font-weight="800" font-size="13" textLength={Math.min(84, p.watermark.text.length * 13) } lengthAdjust="spacingAndGlyphs">
                    {p.watermark.text}
                  </text>
                </svg>
              )}
              <span class="src" title={srcLabel}>
                {it.blank ? '空白' : f?.kind === 'image' ? '画像' : `${p.fileNo.get(it.src) ?? ''}-${it.index + 1}`}
                {dims.w > dims.h ? '・横' : ''}
              </span>
              {locked && (
                <span class="badge lock" title="パスワード付き（表示のみ）">
                  <Icon name="lock" size={14} />
                </span>
              )}
              <span class="handle" data-drag-handle>
                <Icon name="grip" size={16} />
              </span>
            </div>
            <div class="cap">
              <label class="sel-label">
                <input type="checkbox" class="sel" checked={sel} onClick={(e) => (e.stopPropagation(), p.onSelect(it.uid, (e as MouseEvent).shiftKey ? 'range' : 'toggle'))} aria-label={`${i + 1} ページ目（${srcLabel}）を選ぶ`} />
                <span class="no">{i + 1}</span>
              </label>
              <span class="mini-actions">
                <button type="button" class="mini" tabIndex={-1} onClick={() => p.onAction(it.uid, 'rotl')} aria-label={`${i + 1} ページ目を左に回転`} title="左に回転">
                  <Icon name="rotl" size={15} />
                </button>
                <button type="button" class="mini" tabIndex={-1} onClick={() => p.onAction(it.uid, 'rotr')} aria-label={`${i + 1} ページ目を右に回転`} title="右に回転">
                  <Icon name="rotr" size={15} />
                </button>
                <button type="button" class="mini danger" tabIndex={-1} onClick={() => p.onAction(it.uid, 'delete')} aria-label={`${i + 1} ページ目を削除`} title="削除">
                  <Icon name="trash" size={15} />
                </button>
              </span>
            </div>
            {p.cutMode && i < total - 1 && (
              <button type="button" class={`cut${p.cuts.has(it.uid) ? ' on' : ''}`} aria-pressed={p.cuts.has(it.uid)} onClick={() => p.onToggleCut(it.uid)} data-testid="cut">
                <Icon name="cut" size={14} />
                <span class="vh">{i + 1} ページ目の後ろで区切る</span>
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}
