import { useState } from 'preact/hooks';
import { addMonth } from '../lib/calendar.ts';
import { hasHolidayData } from '../lib/holidays.ts';
import { createSheet, normalizeSheet, newId } from '../lib/sheet.ts';
import type { SheetMeta } from '../lib/store.ts';
import { TEMPLATES } from '../lib/templates.ts';
import type { Sheet } from '../lib/types.ts';
import { Dialog, NumInput } from './ui.tsx';

type Props = {
  sheet: Sheet;
  index: SheetMeta[];
  onOpen: (id: string) => void;
  onCreate: (s: Sheet) => void;
  onDelete: () => void;
  onRename: (title: string) => void;
  /** このページ向けのテンプレート（ランディング） */
  suggest?: string;
};

export function SheetBar({ sheet: s, index, onOpen, onCreate, onDelete, onRename, suggest }: Props) {
  const [open, setOpen] = useState(false);
  const next = addMonth(s.year, s.month, 1);
  const [form, setForm] = useState({ title: '', year: next.year, month: next.month, template: suggest ?? 'simple', mode: 'copy' as 'copy' | 'template', sample: true });
  const found = suggest ? TEMPLATES.find((t) => t.id === suggest) : undefined;
  // いまの表がすでにそのテンプレートの勤務パターンなら案内しない
  const same = !!found && found.patterns.length === s.patterns.length && found.patterns.every((p) => s.patterns.some((x) => x.id === p.id));
  const suggestTpl = same ? undefined : found;

  const openNew = (mode: 'copy' | 'template', template?: string) => {
    const n = addMonth(s.year, s.month, mode === 'copy' ? 1 : 0);
    setForm({ title: '', year: n.year, month: n.month, template: template ?? suggest ?? 'simple', mode, sample: true });
    setOpen(true);
  };
  const create = () => {
    const title = form.title.trim() || `${form.year}年${form.month}月 シフト表`;
    let ns: Sheet;
    if (form.mode === 'copy') {
      // メンバー・勤務パターン・必要人数・条件を引き継いで、シフトは空に
      ns = normalizeSheet({ ...JSON.parse(JSON.stringify(s)), id: newId('s'), title, year: form.year, month: form.month, cells: {}, locks: {}, wishes: {}, overrides: {}, note: s.note });
    } else {
      ns = createSheet({ year: form.year, month: form.month, template: form.template, title, sample: form.sample });
    }
    onCreate(ns);
    setOpen(false);
  };

  return (
    <div class="sheetbar">
      <div class="sheetbar-main">
        <label class="field sheet-select">
          <span>シフト表</span>
          <select value={s.id} onChange={(e) => onOpen((e.currentTarget as HTMLSelectElement).value)}>
            {index.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}（{m.year}年{m.month}月）
              </option>
            ))}
          </select>
        </label>
        <div class="sheetbar-btns">
          <button type="button" class="btn sm" onClick={() => openNew('copy')}>
            翌月の表を作る
          </button>
          <button type="button" class="btn sm" onClick={() => openNew('template')}>
            新しく作る
          </button>
          <button
            type="button"
            class="btn sm"
            onClick={() => {
              const t = prompt('シフト表の名前', s.title);
              if (t && t.trim()) onRename(t.trim().slice(0, 60));
            }}
          >
            名前を変更
          </button>
          <button
            type="button"
            class="btn sm danger"
            onClick={() => {
              if (confirm(`「${s.title}」を削除しますか？この操作は元に戻せません。`)) onDelete();
            }}
          >
            削除
          </button>
        </div>
      </div>
      {!hasHolidayData(s.year) && <p class="note">{s.year} 年の祝日は内蔵していないため、祝日は表示されません（2026〜2027 年に対応）。</p>}
      {suggestTpl && (
        <p class="suggest">
          このページ向けのテンプレート「{suggestTpl.name}」で作ることもできます。
          <button type="button" class="btn sm" onClick={() => openNew('template', suggestTpl.id)}>
            このテンプレートで新しく作る
          </button>
        </p>
      )}
      <Dialog open={open} title="シフト表を作る" onClose={() => setOpen(false)} id="new-sheet">
        <form
          class="dlg-body"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <fieldset class="seg-f">
            <legend>作り方</legend>
            <label class="check">
              <input type="radio" name="mode" checked={form.mode === 'copy'} onChange={() => setForm({ ...form, mode: 'copy' })} />
              いまの表のメンバー・勤務パターン・条件を引き継ぐ
            </label>
            <label class="check">
              <input type="radio" name="mode" checked={form.mode === 'template'} onChange={() => setForm({ ...form, mode: 'template' })} />
              テンプレートから作る
            </label>
          </fieldset>
          <div class="row-form">
            <NumInput label="年" value={form.year} min={2000} max={2100} onChange={(v) => setForm({ ...form, year: Math.floor(v) })} />
            <NumInput label="月" value={form.month} min={1} max={12} onChange={(v) => setForm({ ...form, month: Math.floor(v) })} />
          </div>
          <label class="field">
            <span>名前（空なら「{form.year}年{form.month}月 シフト表」）</span>
            <input value={form.title} maxLength={60} onInput={(e) => setForm({ ...form, title: (e.currentTarget as HTMLInputElement).value })} />
          </label>
          {form.mode === 'template' && (
            <>
              <label class="field">
                <span>テンプレート</span>
                <select value={form.template} onChange={(e) => setForm({ ...form, template: (e.currentTarget as HTMLSelectElement).value })}>
                  {TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <p class="small">{TEMPLATES.find((t) => t.id === form.template)?.desc}</p>
              <label class="check">
                <input type="checkbox" checked={form.sample} onChange={(e) => setForm({ ...form, sample: (e.currentTarget as HTMLInputElement).checked })} />
                見本のメンバーを入れる（あとで名前を変えられます）
              </label>
            </>
          )}
          <div class="dlg-actions">
            <button type="button" class="btn" onClick={() => setOpen(false)}>
              やめる
            </button>
            <button type="submit" class="btn primary">
              作る
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
