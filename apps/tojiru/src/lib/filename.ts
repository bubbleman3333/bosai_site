/** ファイル名の整え方 */

/** 拡張子を外した名前 */
export function baseName(name: string): string {
  const n = name.replace(/^.*[\\/]/, '');
  const i = n.lastIndexOf('.');
  return i > 0 ? n.slice(0, i) : n;
}

/** ファイル名に使えない文字を置きかえ、長すぎる名前を切る */
export function safeName(s: string, max = 80): string {
  const t = s
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  return Array.from(t).slice(0, max).join('') || 'document';
}

/** 連番の桁数（10 個なら 2 桁） */
export const padWidth = (count: number) => Math.max(2, String(count).length);

export const seq = (n: number, count: number) => String(n).padStart(padWidth(count), '0');

/** 同じ名前が重なったら -2, -3 を付ける */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((n) => {
    if (!used.has(n.toLowerCase())) {
      used.add(n.toLowerCase());
      return n;
    }
    const dot = n.lastIndexOf('.');
    const stem = dot > 0 ? n.slice(0, dot) : n;
    const ext = dot > 0 ? n.slice(dot) : '';
    let k = 2;
    while (used.has(`${stem}-${k}${ext}`.toLowerCase())) k++;
    const out = `${stem}-${k}${ext}`;
    used.add(out.toLowerCase());
    return out;
  });
}

/** 1,234,567 バイト → 「1.2MB」（1KB=1,000 バイト） */
export function formatBytes(n: number): string {
  if (n < 1000) return `${n}B`;
  if (n < 1000 * 1000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}KB`;
  if (n < 1000 ** 3) return `${(n / 1000 ** 2).toFixed(n < 10 * 1000 ** 2 ? 2 : 1)}MB`;
  return `${(n / 1000 ** 3).toFixed(2)}GB`;
}
