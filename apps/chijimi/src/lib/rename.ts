/**
 * ファイル名の一括変更ルール。
 * テンプレートの記号: {name} 元の名前 / {n} 連番 / {w} 幅 / {h} 高さ / {date} 今日の日付（YYYYMMDD） / {fmt} 形式
 */
export type RenameRule = {
  template: string;
  /** 連番の開始値 */
  start: number;
  /** 連番の桁数（0 = 桁をそろえない） */
  digits: number;
  /** 空白を _ に置き換える */
  spaceToUnderscore: boolean;
  /** 小文字にする（英字のみ） */
  lowercase: boolean;
};

export const DEFAULT_RENAME: RenameRule = { template: '{name}', start: 1, digits: 0, spaceToUnderscore: false, lowercase: false };

export const RENAME_EXAMPLES: Array<{ label: string; template: string }> = [
  { label: '元の名前のまま', template: '{name}' },
  { label: '元の名前_幅x高さ', template: '{name}_{w}x{h}' },
  { label: '元の名前_small', template: '{name}_small' },
  { label: 'image_連番', template: 'image_{n}' },
  { label: '日付_連番', template: '{date}_{n}' },
];

export type NameInput = { original: string; index: number; width: number; height: number; ext: string; date: Date };

/** 拡張子を除いた名前 */
export function baseName(file: string): string {
  const name = file.replace(/^.*[\\/]/, '');
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(0, i) : name;
}

const pad = (n: number, d: number) => String(n).padStart(d, '0');

export function ymd(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1, 2)}${pad(d.getDate(), 2)}`;
}

/** ファイル名に使えない文字を除く（Windows・macOS・ZIP で困る文字） */
export function sanitize(name: string): string {
  // eslint-disable-next-line no-control-regex
  const s = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim();
  return s.slice(0, 150) || 'image';
}

/** 1 枚分の新しいファイル名（拡張子つき） */
export function applyRename(rule: RenameRule, x: NameInput): string {
  const n = rule.start + x.index;
  const tpl = rule.template.trim() || '{name}';
  let s = tpl
    .replace(/\{name\}/g, baseName(x.original))
    .replace(/\{n\}/g, rule.digits > 0 ? pad(n, rule.digits) : String(n))
    .replace(/\{w\}/g, String(x.width))
    .replace(/\{h\}/g, String(x.height))
    .replace(/\{date\}/g, ymd(x.date))
    .replace(/\{fmt\}/g, x.ext);
  if (rule.spaceToUnderscore) s = s.replace(/[\s　]+/g, '_');
  if (rule.lowercase) s = s.replace(/[A-Z]/g, (c) => c.toLowerCase());
  return `${sanitize(s)}.${x.ext}`;
}

/** 同じ名前が重なったら「-2」「-3」を付ける（大文字・小文字は同じとみなす） */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((n) => {
    let out = n;
    const i = n.lastIndexOf('.');
    const stem = i > 0 ? n.slice(0, i) : n;
    const ext = i > 0 ? n.slice(i) : '';
    for (let k = 2; used.has(out.toLowerCase()); k++) out = `${stem}-${k}${ext}`;
    used.add(out.toLowerCase());
    return out;
  });
}
