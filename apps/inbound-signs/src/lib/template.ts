/** 未入力の変数に入れる下線。印刷後に手書きできるようにする。 */
export const BLANK = '＿＿';

/**
 * `{name}` を vars の値で置き換える。1 回の走査で置換するので、
 * 値に `{...}` が含まれていても再帰的には置換しない。
 */
export function fill(text: string, vars: Record<string, string> = {}): string {
  return text.replace(/\{(\w+)\}/g, (_m, name: string) => {
    const v = vars[name];
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : BLANK;
  });
}

/** テキスト中のプレースホルダ名の集合（テスト・検証用） */
export function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
}
