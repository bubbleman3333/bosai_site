import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fmtHours, monthDays } from '../lib/calendar.ts';
import { assign, copyRect, norm, parseTsv, pasteAt, toggleLock, toggleWishOff, toTsv, type Rect } from '../lib/edit.ts';
import { summarizeDays, summarizeMembers } from '../lib/summary.ts';
import type { Sheet } from '../lib/types.ts';
import { WEEK_JA } from '../lib/types.ts';
import type { Violation } from '../lib/validate.ts';
import { textOn } from './ui.tsx';

type Props = {
  sheet: Sheet;
  /** 表示する日の範囲（1 始まり、両端を含む） */
  from: number;
  to: number;
  autoLock: boolean;
  violations: Violation[];
  onChange: (next: Sheet, history?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onAutoLock: (v: boolean) => void;
  notify: (msg: string) => void;
};

const CELL_ERRORS = new Set(['wishOff', 'consecutive', 'nightRest', 'akeRest', 'ngPair', 'notAllowed']);

export function Grid(p: Props) {
  const s = p.sheet;
  const days = useMemo(() => monthDays(s.year, s.month), [s.year, s.month]);
  const visible = days.filter((d) => d.day >= p.from && d.day <= p.to);
  const pm = useMemo(() => new Map(s.patterns.map((x) => [x.id, x])), [s.patterns]);
  const keyed = s.patterns.slice(0, 9);
  const work = s.patterns.filter((x) => x.kind === 'work' || x.kind === 'night');
  const [sel, setSel] = useState<Rect>({ r0: 0, c0: p.from - 1, r1: 0, c1: p.from - 1 });
  const [mode, setMode] = useState<'select' | 'paint'>('select');
  const [brush, setBrush] = useState<string>(work[0]?.id ?? s.patterns[0]?.id ?? '');
  const drag = useRef<null | { kind: 'select' | 'paint' }>(null);
  const clip = useRef<string[][] | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const sheetRef = useRef(s);
  sheetRef.current = s;

  // 表示範囲が変わったら選択を範囲の中へ
  useEffect(() => {
    setSel((x) => {
      const r = Math.min(x.r1, Math.max(0, s.members.length - 1));
      const c = Math.min(Math.max(x.c1, p.from - 1), p.to - 1);
      return x.c1 >= p.from - 1 && x.c1 <= p.to - 1 && x.r1 === r ? x : { r0: r, c0: c, r1: r, c1: c };
    });
  }, [p.from, p.to, s.members.length]);

  const ms = useMemo(() => summarizeMembers(s), [s]);
  const ds = useMemo(() => summarizeDays(s), [s]);
  const bad = useMemo(() => {
    const set = new Set<string>();
    for (const v of p.violations) if (CELL_ERRORS.has(v.type) && v.day && v.memberId) {
      set.add(`${v.memberId}:${v.day - 1}`);
      if (v.otherId) set.add(`${v.otherId}:${v.day - 1}`);
    }
    return set;
  }, [p.violations]);

  const r = norm(sel);
  const inSel = (ri: number, c: number) => ri >= r.r0 && ri <= r.r1 && c >= r.c0 && c <= r.c1;
  const cellId = (ri: number, c: number) => `cell-${ri}-${c}`;

  const apply = (pid: string) => {
    if (!s.members.length) return;
    p.onChange(assign(s, sel, pid, p.autoLock));
  };
  const move = (dr: number, dc: number, extend: boolean) => {
    const R = s.members.length - 1;
    setSel((x) => {
      const nr = Math.max(0, Math.min(R, x.r1 + dr));
      const nc = Math.max(p.from - 1, Math.min(p.to - 1, x.c1 + dc));
      const out = extend ? { ...x, r1: nr, c1: nc } : { r0: nr, c0: nc, r1: nr, c1: nc };
      requestAnimationFrame(() => document.getElementById(cellId(nr, nc))?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      return out;
    });
  };
  const copy = () => {
    clip.current = copyRect(s, sel);
    return toTsv(s, clip.current);
  };
  const paste = (data?: string[][]) => {
    const d = data ?? clip.current;
    if (!d) {
      p.notify('先にコピーする範囲を選んでください');
      return;
    }
    p.onChange(pasteAt(s, r.r0, r.c0, d, p.autoLock));
    p.notify(`${d.length} 行 × ${d[0]?.length ?? 0} 日を貼り付けました`);
  };

  const onKey = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (mod && (k === 'z' || k === 'Z')) {
      e.preventDefault();
      e.shiftKey ? p.onRedo() : p.onUndo();
      return;
    }
    if (mod && (k === 'y' || k === 'Y')) {
      e.preventDefault();
      p.onRedo();
      return;
    }
    if (mod && (k === 'c' || k === 'C')) {
      copy();
      return; // copy イベントでタブ区切りも書き出す
    }
    if (mod && (k === 'x' || k === 'X')) {
      copy();
      apply('');
      return;
    }
    if (mod && (k === 'a' || k === 'A')) {
      e.preventDefault();
      setSel({ r0: 0, c0: p.from - 1, r1: Math.max(0, s.members.length - 1), c1: p.to - 1 });
      return;
    }
    if (mod || e.altKey) return;
    const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (arrows[k]) {
      e.preventDefault();
      move(arrows[k][0], arrows[k][1], e.shiftKey);
    } else if (k === 'Home' || k === 'End') {
      e.preventDefault();
      const c = k === 'Home' ? p.from - 1 : p.to - 1;
      setSel((x) => (e.shiftKey ? { ...x, c1: c } : { r0: x.r1, c0: c, r1: x.r1, c1: c }));
    } else if (/^[1-9]$/.test(k)) {
      const pat = keyed[Number(k) - 1];
      if (pat) {
        e.preventDefault();
        apply(pat.id);
        if (r.r0 === r.r1 && r.c0 === r.c1) move(0, 1, false);
      }
    } else if (k === '0' || k === 'Delete' || k === 'Backspace') {
      e.preventDefault();
      apply('');
    } else if (k === 'l' || k === 'L') {
      e.preventDefault();
      p.onChange(toggleLock(s, sel));
    } else if (k === 'k' || k === 'K') {
      e.preventDefault();
      p.onChange(toggleWishOff(s, sel));
    } else if (k === 'Escape') {
      setSel((x) => ({ r0: x.r1, c0: x.c1, r1: x.r1, c1: x.c1 }));
    }
  };

  const onCopy = (e: ClipboardEvent) => {
    const t = copy();
    e.clipboardData?.setData('text/plain', t);
    e.preventDefault();
    p.notify('コピーしました（Excel などにも貼り付けられます）');
  };
  const onPaste = (e: ClipboardEvent) => {
    const text = e.clipboardData?.getData('text/plain') ?? '';
    e.preventDefault();
    if (text) {
      const { data, unknown } = parseTsv(s, text);
      paste(data);
      if (unknown) p.notify(`読めない文字が ${unknown} 個あったので空欄にしました`);
    } else paste();
  };

  const at = (ev: PointerEvent): [number, number] | null => {
    const el = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-c]');
    if (!el || !tableRef.current?.contains(el)) return null;
    return [Number(el.dataset.r), Number(el.dataset.c)];
  };
  const paintCell = (ri: number, c: number, history: boolean) => {
    const cur = sheetRef.current;
    const m = cur.members[ri];
    if (!m || cur.cells[m.id][c] === brush) return;
    p.onChange(assign(cur, { r0: ri, c0: c, r1: ri, c1: c }, brush, p.autoLock), history);
  };
  const onDown = (ev: PointerEvent, ri: number, c: number) => {
    if (ev.button !== 0) return;
    tableRef.current?.focus({ preventScroll: true });
    if (mode === 'paint') {
      drag.current = { kind: 'paint' };
      paintCell(ri, c, true);
      ev.preventDefault();
      return;
    }
    drag.current = { kind: 'select' };
    setSel((x) => (ev.shiftKey ? { ...x, r1: ri, c1: c } : { r0: ri, c0: c, r1: ri, c1: c }));
  };
  const onMove = (ev: PointerEvent) => {
    if (!drag.current) return;
    const hit = at(ev);
    if (!hit) return;
    if (drag.current.kind === 'paint') paintCell(hit[0], hit[1], false);
    else setSel((x) => (x.r1 === hit[0] && x.c1 === hit[1] ? x : { ...x, r1: hit[0], c1: hit[1] }));
  };
  useEffect(() => {
    const up = () => (drag.current = null);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  const count = (r.r1 - r.r0 + 1) * (r.c1 - r.c0 + 1);
  const selLabel = s.members.length
    ? `${s.members[r.r0]?.name ?? ''}${r.r1 > r.r0 ? `〜${s.members[r.r1]?.name ?? ''}` : ''} ${s.month}/${r.c0 + 1}${r.c1 > r.c0 ? `〜${s.month}/${r.c1 + 1}` : ''}（${count} マス）`
    : '';

  return (
    <div class="grid-wrap">
      <div class="palette" role="toolbar" aria-label="勤務パターンを入れる">
        <div class="seg" role="radiogroup" aria-label="入力のしかた">
          <button type="button" role="radio" aria-checked={mode === 'select'} class={`seg-b ${mode === 'select' ? 'on' : ''}`} onClick={() => setMode('select')}>
            選んで入れる
          </button>
          <button type="button" role="radio" aria-checked={mode === 'paint'} class={`seg-b ${mode === 'paint' ? 'on' : ''}`} onClick={() => setMode('paint')}>
            なぞってぬる
          </button>
        </div>
        <div class="chips">
          {s.patterns.map((x, i) => (
            <button
              type="button"
              key={x.id}
              class={`chip ${mode === 'paint' && brush === x.id ? 'on' : ''}`}
              style={{ '--chip': x.color, '--chip-fg': textOn(x.color) }}
              aria-pressed={mode === 'paint' ? brush === x.id : undefined}
              title={`${x.name}${x.start && x.end ? ` ${x.start}〜${x.end}` : ''}${i < 9 ? `（キー ${i + 1}）` : ''}`}
              onClick={() => (mode === 'paint' ? setBrush(x.id) : apply(x.id))}
            >
              <span class="chip-s" aria-hidden="true">
                {x.short}
              </span>
              {x.name}
              {i < 9 && <kbd class="chip-k">{i + 1}</kbd>}
            </button>
          ))}
          <button type="button" class={`chip clear ${mode === 'paint' && brush === '' ? 'on' : ''}`} aria-pressed={mode === 'paint' ? brush === '' : undefined} onClick={() => (mode === 'paint' ? setBrush('') : apply(''))}>
            消す<kbd class="chip-k">0</kbd>
          </button>
        </div>
        <div class="tools">
          <button type="button" class="btn sm" onClick={() => p.onChange(toggleWishOff(s, sel))} title="キー K">
            希望休
          </button>
          <button type="button" class="btn sm" onClick={() => p.onChange(toggleLock(s, sel))} title="キー L">
            固定・解除
          </button>
          <button type="button" class="btn sm" onClick={() => (copy(), p.notify('コピーしました'))}>
            コピー
          </button>
          <button type="button" class="btn sm" onClick={() => paste()}>
            貼り付け
          </button>
          <button type="button" class="btn sm" onClick={p.onUndo} disabled={!p.canUndo} title="Ctrl + Z">
            元に戻す
          </button>
          <button type="button" class="btn sm" onClick={p.onRedo} disabled={!p.canRedo} title="Ctrl + Y">
            やり直し
          </button>
          <label class="check sm">
            <input type="checkbox" checked={p.autoLock} onChange={(e) => p.onAutoLock((e.currentTarget as HTMLInputElement).checked)} />
            手で入れたセルを固定
          </label>
        </div>
      </div>
      <p class="sel-info" aria-live="polite">
        {selLabel && <>選択中: {selLabel}</>}
      </p>
      {s.members.length === 0 ? (
        <p class="empty">「メンバー」タブで、シフトに入る人を登録してください。</p>
      ) : (
        <div class="grid-scroll">
          <table
            ref={tableRef}
            class={`shift-grid ${mode === 'paint' ? 'painting' : ''}`}
            role="grid"
            aria-label={`${s.year}年${s.month}月のシフト表`}
            aria-multiselectable="true"
            tabIndex={0}
            aria-activedescendant={cellId(sel.r1, sel.c1)}
            onKeyDown={onKey}
            onCopy={onCopy}
            onPaste={onPaste}
            onPointerMove={onMove}
            onClick={() => {
              if (document.activeElement !== tableRef.current) tableRef.current?.focus({ preventScroll: true });
            }}
          >
            <thead>
              <tr>
                <th scope="col" class="name-h">
                  氏名
                </th>
                {visible.map((d) => (
                  <th scope="col" key={d.day} class={`day-h dow-${d.dow} ${d.holiday ? 'hol' : ''}`} title={d.holiday ?? undefined}>
                    <span class="dn">{d.day}</span>
                    <span class="dw">{d.holiday ? '祝' : WEEK_JA[d.dow]}</span>
                  </th>
                ))}
                <th scope="col" class="sum-h">
                  日数
                </th>
                <th scope="col" class="sum-h">
                  時間
                </th>
              </tr>
            </thead>
            <tbody>
              {s.members.map((m, ri) => (
                <tr key={m.id}>
                  <th scope="row" class="name">
                    {m.name}
                  </th>
                  {visible.map((d) => {
                    const c = d.day - 1;
                    const v = s.cells[m.id][c];
                    const pat = pm.get(v);
                    const locked = s.locks[m.id][c];
                    const wish = s.wishes[m.id][c];
                    const err = bad.has(`${m.id}:${c}`);
                    const selected = inSel(ri, c);
                    return (
                      <td
                        key={c}
                        id={cellId(ri, c)}
                        role="gridcell"
                        aria-selected={selected}
                        data-r={ri}
                        data-c={c}
                        class={`cell ${selected ? 'sel' : ''} ${ri === sel.r1 && c === sel.c1 ? 'cur' : ''} ${locked ? 'locked' : ''} ${err ? 'err' : ''} ${d.weekend ? 'we' : ''}`}
                        style={pat ? { '--cbg': pat.color, '--cfg': textOn(pat.color) } : undefined}
                        onPointerDown={(e) => onDown(e as PointerEvent, ri, c)}
                      >
                        <span class="v">{pat?.short ?? ''}</span>
                        {wish === 'off' && (
                          <span class="wish" title="希望休">
                            <span class="sr">希望休</span>
                          </span>
                        )}
                        {wish && wish !== 'off' && (
                          <span class="wish w2" title={`${pm.get(wish)?.name ?? ''}の希望`}>
                            <span class="sr">{pm.get(wish)?.name ?? ''}の希望</span>
                          </span>
                        )}
                        {locked && <span class="sr">固定</span>}
                        {err && <span class="sr">条件の違反あり</span>}
                      </td>
                    );
                  })}
                  <td class="sum">{ms[ri]?.workDays ?? 0}</td>
                  <td class="sum">{fmtHours(ms[ri]?.hours ?? 0)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {work.map((x) => (
                <tr key={x.id} class="need-row">
                  <th scope="row" class="name need-name">
                    <span class="need-dot" style={{ background: x.color }} aria-hidden="true" />
                    {x.name}
                  </th>
                  {visible.map((d) => {
                    const sum = ds[d.day - 1];
                    const have = sum?.count[x.id] ?? 0;
                    const need = sum?.need[x.id] ?? 0;
                    const diff = have - need;
                    return (
                      <td key={d.day} class={`need ${diff < 0 ? 'short' : diff > 0 ? 'over' : need ? 'ok' : ''}`} title={`${s.month}/${d.day} ${x.name}: ${have} 人（必要 ${need} 人）`}>
                        {have}
                        <span class="need-n">/{need}</span>
                      </td>
                    );
                  })}
                  <td class="sum" colSpan={2} />
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
      )}
      <details class="keys">
        <summary>キーボード・マウスの操作</summary>
        <ul>
          <li>矢印キーで移動、Shift + 矢印やドラッグで範囲を選ぶ</li>
          <li>数字キー 1〜9 で勤務パターンを入れる（番号はボタンの右の数字）、0・Delete で消す</li>
          <li>K で希望休、L で固定・解除（固定したセルは自動作成で変わりません）</li>
          <li>Ctrl + C / Ctrl + V でコピー・貼り付け（Excel のセルの貼り付けも可）、Ctrl + Z で元に戻す、Ctrl + Y でやり直し</li>
          <li>「なぞってぬる」にすると、選んだパターンでクリック・ドラッグした所をぬれます（スマホは指でなぞる）</li>
        </ul>
      </details>
    </div>
  );
}
