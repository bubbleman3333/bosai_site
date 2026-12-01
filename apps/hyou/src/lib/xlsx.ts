/**
 * Excel（.xlsx）の読み書き。xlsx は XML を ZIP にまとめたもの。ZIP の展開・圧縮は fflate（MIT）を使い、
 * XML はここで読む（値・共有文字列・日付の書式だけを扱う。数式は計算済みの値を読む）。
 * ふりがな（rPh）は読まない。日付の書式のセルは 2026/12/01 の形の文字にする。
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { colLetter, letterToIndex } from './table.ts';

export type Sheet = { name: string; rows: string[][] };

const ENT: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
export function unescapeXml(s: string): string {
  return s
    .replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (_, e: string) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
      return ENT[e];
    })
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
}

export function escapeXml(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag);
  return m ? unescapeXml(m[1]) : null;
};

/** <t> の中身だけをつなげる（ふりがな rPh の中は飛ばす） */
function textOf(xml: string): string {
  const noPh = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
  let out = '';
  const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(noPh))) out += m[1] ? unescapeXml(m[1]) : '';
  return out;
}

const BUILTIN_DATE = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
const BUILTIN_TIME = new Set([18, 19, 20, 21, 32, 33, 45, 46, 47]);

type Kind = 'date' | 'time' | 'datetime' | null;
function kindOfFormat(code: string): Kind {
  const c = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '').toLowerCase();
  const hasTime = /[hs]/.test(c);
  if (/[ydg]/.test(c.replace('general', ''))) return hasTime ? 'datetime' : 'date';
  if (hasTime) return 'time';
  return null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Excel のシリアル値 → 2026/12/01（時刻があれば 2026/12/01 9:30:00） */
export function serialToText(v: number, kind: Exclude<Kind, null>, date1904 = false): string {
  const ms = Math.round(((date1904 ? v + 1462 : v) - 25569) * 86400000);
  const d = new Date(ms);
  const ymd = `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())}`;
  const hms = `${d.getUTCHours()}:${pad(d.getUTCMinutes())}${d.getUTCSeconds() ? `:${pad(d.getUTCSeconds())}` : ''}`;
  if (kind === 'time') return hms;
  if (kind === 'datetime' || v % 1 !== 0) return `${ymd} ${hms}`;
  return ymd;
}

/** 15 桁に丸めて表示（0.1+0.2 → 0.3） */
export function numText(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  if (Number.isInteger(n) && Math.abs(n) < 1e21) return String(n);
  return String(parseFloat(n.toPrecision(15)));
}

function resolvePath(target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = `xl/${target}`.split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p && p !== '.') out.push(p);
  }
  return out.join('/');
}

export function isXlsx(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
}

/** xlsx を読む。シートごとの行（空の行・列も位置を保つ。末尾の空行は除く） */
export function readXlsx(bytes: Uint8Array): Sheet[] {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name.endsWith('.xml') || f.name.endsWith('.rels') });
  } catch {
    throw new Error('Excel ファイルとして読めませんでした（壊れているか、パスワード付きの可能性があります）');
  }
  const get = (p: string) => (files[p] ? strFromU8(files[p]) : null);
  const wb = get('xl/workbook.xml');
  if (!wb) throw new Error('Excel（.xlsx）の形ではありません。古い .xls は Excel で .xlsx か CSV に保存し直してください');
  const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(wb);
  const rels = get('xl/_rels/workbook.xml.rels') ?? '';
  const relMap = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = attr(m[1], 'Id');
    const target = attr(m[1], 'Target');
    if (id && target) relMap.set(id, resolvePath(target));
  }
  // 共有文字列
  const sst: string[] = [];
  const ss = get('xl/sharedStrings.xml');
  if (ss) for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)) sst.push(m[1] ? textOf(m[1]) : '');
  // 書式（日付かどうか）
  const xfKind: Kind[] = [];
  const st = get('xl/styles.xml');
  if (st) {
    const custom = new Map<number, string>();
    for (const m of st.matchAll(/<numFmt\b([^>]*)\/?>/g)) {
      const id = Number(attr(m[1], 'numFmtId'));
      const code = attr(m[1], 'formatCode') ?? '';
      custom.set(id, code);
    }
    const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st)?.[1] ?? '';
    for (const m of xfs.matchAll(/<xf\b([^>]*?)(?:\/>|>)/g)) {
      const id = Number(attr(m[1], 'numFmtId') ?? 0);
      let k: Kind = null;
      if (custom.has(id)) k = kindOfFormat(custom.get(id)!);
      else if (BUILTIN_DATE.has(id)) k = id === 22 ? 'datetime' : 'date';
      else if (BUILTIN_TIME.has(id)) k = 'time';
      xfKind.push(k);
    }
  }
  const sheets: Sheet[] = [];
  for (const m of wb.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const name = attr(m[1], 'name') ?? `Sheet${sheets.length + 1}`;
    const rid = attr(m[1], 'r:id') ?? '';
    const path = relMap.get(rid) ?? `xl/worksheets/sheet${sheets.length + 1}.xml`;
    const xml = get(path);
    if (!xml) continue;
    sheets.push({ name, rows: readSheet(xml, sst, xfKind, date1904) });
  }
  return sheets;
}

function readSheet(xml: string, sst: string[], xfKind: Kind[], date1904: boolean): string[][] {
  const data = /<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(xml)?.[1] ?? '';
  const rows: string[][] = [];
  let rowNo = 0;
  for (const rm of data.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(attr(rm[1], 'r') ?? rowNo + 1);
    rowNo = r;
    const cells: string[] = [];
    let col = 0;
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(cm[1], 'r');
      if (ref) col = letterToIndex(ref.replace(/\d+$/, ''));
      const t = attr(cm[1], 't') ?? 'n';
      const s = Number(attr(cm[1], 's') ?? 0);
      const inner = cm[2] ?? '';
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      let out = '';
      if (t === 's') out = v !== undefined ? (sst[Number(v)] ?? '') : '';
      else if (t === 'inlineStr') out = textOf(/<is>([\s\S]*?)<\/is>/.exec(inner)?.[1] ?? '');
      else if (t === 'str' || t === 'e') out = v !== undefined ? unescapeXml(v) : '';
      else if (t === 'b') out = v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : '';
      else if (t === 'd') out = v !== undefined ? unescapeXml(v).replace('T', ' ').replace(/-/g, '/') : '';
      else if (v !== undefined) {
        const k = xfKind[s];
        out = k && Number.isFinite(Number(v)) ? serialToText(Number(v), k, date1904) : numText(v);
      }
      while (cells.length < col) cells.push('');
      cells[col] = out;
      col++;
    }
    while (rows.length < r - 1) rows.push([]);
    rows[r - 1] = cells;
  }
  while (rows.length && rows[rows.length - 1].every((c) => c === '')) rows.pop();
  return rows;
}

export type WriteOptions = {
  /** 数として読めるセルを数値で書く（先頭の 0 や 16 桁以上は文字のまま） */
  numbers?: boolean;
  /** 1 行目を太字にして固定する */
  headerStyle?: boolean;
};

/** 数値として書いてよい文字か（0123・1e5・16 桁以上・カンマ入りは文字のまま） */
export function asNumberCell(s: string): boolean {
  return /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(s) && s.replace(/[-.]/g, '').length <= 15;
}

export function sheetName(s: string): string {
  const n = s.replace(/[[\]:*?/\\]/g, '_').replace(/^'+|'+$/g, '').slice(0, 31);
  return n || 'Sheet1';
}

/** 表示幅のめやす（全角は 2） */
const width = (s: string) => {
  let w = 0;
  for (const ch of s) w += /[\u0000-ÿ｡-ﾟ]/.test(ch) ? 1 : 2;
  return w;
};

export function writeXlsx(sheets: Sheet[], opt: WriteOptions = {}): Uint8Array {
  const numbers = opt.numbers ?? true;
  const header = opt.headerStyle ?? true;
  const names: string[] = [];
  for (const s of sheets) {
    let n = sheetName(s.name);
    let k = 2;
    while (names.includes(n)) n = `${sheetName(s.name).slice(0, 28)}(${k++})`;
    names.push(n);
  }
  const files: Record<string, Uint8Array> = {};
  const ct = sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  files['[Content_Types].xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ct}</Types>`,
  );
  files['_rels/.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  );
  files['xl/workbook.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names
      .map((n, i) => `<sheet name="${escapeXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('')}</sheets></workbook>`,
  );
  files['xl/_rels/workbook.xml.rels'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
      .join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  );
  files['xl/styles.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Yu Gothic"/><family val="3"/><charset val="128"/></font><font><b/><sz val="11"/><name val="Yu Gothic"/><family val="3"/><charset val="128"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F1EC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  );
  sheets.forEach((s, si) => {
    const parts: string[] = [];
    const widths: number[] = [];
    s.rows.forEach((row, ri) => {
      const cells: string[] = [];
      row.forEach((v, ci) => {
        const val = v ?? '';
        if (ri < 200) widths[ci] = Math.max(widths[ci] ?? 0, Math.min(width(val), 60));
        if (val === '') return;
        const ref = `${colLetter(ci)}${ri + 1}`;
        const style = header && ri === 0 ? ' s="1"' : '';
        if (numbers && !(header && ri === 0) && asNumberCell(val)) cells.push(`<c r="${ref}"${style}><v>${val}</v></c>`);
        else cells.push(`<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`);
      });
      parts.push(`<row r="${ri + 1}">${cells.join('')}</row>`);
    });
    const cols = widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(6, Math.min(w + 2, 62))}" customWidth="1"/>`).join('')}</cols>` : '';
    const pane = header && s.rows.length > 1 ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
    files[`xl/worksheets/sheet${si + 1}.xml`] = strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}${cols}<sheetData>${parts.join('')}</sheetData></worksheet>`,
    );
  });
  return zipSync(files, { level: 6 });
}
