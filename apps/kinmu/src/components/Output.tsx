import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { patternsCsv, safeFileName, toCsv, toIcs } from '../lib/exporters.ts';
import { sheetPng } from '../lib/png.ts';
import { PAPER_MM, printLayout } from '../lib/print.ts';
import { makeBackup, parseBackup, type Prefs } from '../lib/store.ts';
import type { Sheet } from '../lib/types.ts';
import { PrintSheet } from './PrintSheet.tsx';
import { download, Section } from './ui.tsx';

type Props = {
  sheet: Sheet;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
  onChange: (s: Sheet) => void;
  allSheets: () => Sheet[];
  onImport: (sheets: Sheet[]) => void;
  notify: (m: string) => void;
};

export function Output({ sheet: s, prefs, onPrefs, onChange, allSheets, onImport, notify }: Props) {
  const [who, setWho] = useState(s.members[0]?.id ?? '');
  const [withOff, setWithOff] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const base = safeFileName(`${s.title}_${s.year}-${String(s.month).padStart(2, '0')}`);
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night');
  const L = printLayout({ paper: prefs.paper, days: 31, members: s.members.length, footRows: work.length, summary: prefs.printSummary, note: prefs.printNote && !!s.note.trim() });
  const tooMany = L.rowH <= 5 && s.members.length > 0;
  const paperW = PAPER_MM[prefs.paper].w;

  return (
    <>
      <Section title="印刷・PDF で保存" id="out-print" desc="用紙の横向きに、1 か月分を 1 枚で印刷します。PDF で保存するときは、印刷の画面で「送信先」を「PDF に保存」にしてください。広告や画面のボタンは印刷されません。">
        <div class="print-opts">
          <fieldset class="seg-f">
            <legend>用紙（横向き）</legend>
            {(['A4', 'A3'] as const).map((p) => (
              <label class="check" key={p}>
                <input type="radio" name="paper" checked={prefs.paper === p} onChange={() => onPrefs({ paper: p })} />
                {p} 横
              </label>
            ))}
          </fieldset>
          <fieldset class="seg-f">
            <legend>色</legend>
            <label class="check">
              <input type="radio" name="pcolor" checked={prefs.color} onChange={() => onPrefs({ color: true })} />
              カラー
            </label>
            <label class="check">
              <input type="radio" name="pcolor" checked={!prefs.color} onChange={() => onPrefs({ color: false })} />
              白黒
            </label>
          </fieldset>
          <label class="check">
            <input type="checkbox" checked={prefs.printSummary} onChange={(e) => onPrefs({ printSummary: (e.currentTarget as HTMLInputElement).checked })} />
            右に日数・時間・夜勤を入れる
          </label>
          <label class="check">
            <input type="checkbox" checked={prefs.printNote} onChange={(e) => onPrefs({ printNote: (e.currentTarget as HTMLInputElement).checked })} />
            下にメモを入れる
          </label>
        </div>
        <label class="field">
          <span>表のタイトル</span>
          <input value={s.title} maxLength={60} onChange={(e) => onChange({ ...s, title: (e.currentTarget as HTMLInputElement).value.trim() || s.title })} />
        </label>
        <label class="field">
          <span>メモ（連絡事項など。印刷の下に出ます）</span>
          <textarea rows={2} maxLength={300} value={s.note} onChange={(e) => onChange({ ...s, note: (e.currentTarget as HTMLTextAreaElement).value })} />
        </label>
        {tooMany && <p class="note">メンバーが多いので、{prefs.paper === 'A4' ? 'A3 にするか、' : ''}2 ページ目に続けて印刷されます。</p>}
        <button type="button" class="btn primary big" onClick={() => window.print()}>
          印刷する・PDF で保存
        </button>
        <Preview paperW={paperW}>
          <PrintSheet sheet={s} paper={prefs.paper} color={prefs.color} summary={prefs.printSummary} note={prefs.printNote} />
        </Preview>
      </Section>

      <Section title="ファイルに保存" id="out-files" desc="CSV は Excel・Google スプレッドシート・Numbers で開けます。Excel で文字化けするときは「Excel 用」を使ってください。">
        <div class="file-btns">
          <button type="button" class="btn" onClick={() => download(toCsv(s, { excel: true }), `${base}.csv`, 'text/csv;charset=utf-8')}>
            Excel 用 CSV
          </button>
          <button type="button" class="btn" onClick={() => download(toCsv(s), `${base}_utf8.csv`, 'text/csv;charset=utf-8')}>
            CSV（UTF-8）
          </button>
          <button type="button" class="btn" onClick={() => download(toCsv(s, { excel: true, label: 'name' }), `${base}_名前.csv`, 'text/csv;charset=utf-8')}>
            CSV（勤務名で）
          </button>
          <button
            type="button"
            class="btn"
            onClick={async () => {
              try {
                download(await sheetPng(s, prefs.color), `${base}.png`);
              } catch {
                notify('画像を作れませんでした');
              }
            }}
          >
            画像（PNG）
          </button>
          <button type="button" class="btn" onClick={() => download(patternsCsv(s), `${safeFileName(s.title)}_勤務パターン.csv`, 'text/csv;charset=utf-8')}>
            勤務パターンの一覧（CSV）
          </button>
        </div>
      </Section>

      <Section title="個人のシフトをカレンダーに（iCal）" id="out-ical" desc="1 人分のシフトを .ics ファイルにします。iPhone・Android・Google カレンダー・Outlook に読み込むと、勤務が予定として入ります。">
        <div class="row-form">
          <label class="field">
            <span>メンバー</span>
            <select value={who} onChange={(e) => setWho((e.currentTarget as HTMLSelectElement).value)}>
              {s.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label class="check">
            <input type="checkbox" checked={withOff} onChange={(e) => setWithOff((e.currentTarget as HTMLInputElement).checked)} />
            休みも終日の予定で入れる
          </label>
          <button
            type="button"
            class="btn"
            disabled={!who}
            onClick={() => {
              const m = s.members.find((x) => x.id === who);
              if (m) download(toIcs(s, m.id, { includeOff: withOff }), `${safeFileName(`${m.name}_${s.year}-${String(s.month).padStart(2, '0')}`)}.ics`, 'text/calendar;charset=utf-8');
            }}
          >
            カレンダー用ファイル（.ics）
          </button>
        </div>
      </Section>

      <Section title="バックアップ" id="out-backup" desc="保存しているすべてのシフト表を 1 つのファイル（JSON）にします。別のパソコン・スマホに移すときや、念のための控えに。">
        <div class="file-btns">
          <button type="button" class="btn" onClick={() => download(JSON.stringify(makeBackup(allSheets()), null, 1), `kinmu_backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json')}>
            バックアップを保存（JSON）
          </button>
          <button type="button" class="btn" onClick={() => fileRef.current?.click()}>
            バックアップから読み込む
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            class="sr"
            tabIndex={-1}
            aria-label="バックアップのファイル"
            onChange={async (e) => {
              const f = (e.currentTarget as HTMLInputElement).files?.[0];
              (e.currentTarget as HTMLInputElement).value = '';
              if (!f) return;
              const list = parseBackup(await f.text());
              if (!list) return notify('Kinmu のバックアップとして読めませんでした');
              onImport(list);
            }}
          />
        </div>
      </Section>
    </>
  );
}

/** 印刷の縮小プレビュー（用紙の幅を画面の幅に合わせて縮める） */
function Preview({ paperW, children }: { paperW: number; children: ComponentChildren }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [h, setH] = useState(0);
  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      const pxPerMm = 96 / 25.4;
      const sc = Math.min(1, (o.clientWidth - 24) / (paperW * pxPerMm));
      setScale(sc);
      setH(i.offsetHeight * sc + 24);
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(o);
    ro?.observe(i);
    return () => ro?.disconnect();
  }, [paperW]);
  return (
    <div class="preview" ref={outer} style={{ height: h ? `${h}px` : undefined }} role="img" aria-label="印刷のプレビュー">
      <div class="preview-inner" ref={inner} style={{ width: `${paperW}mm`, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
