/** 行頭に来てはいけない文字 */
const NO_LINE_START = '、。，．,.)）」』】！？!?ー〜…・';

/**
 * 日本語向けの折り返し。1 文字単位で折り、行頭に「、。」などが来ないよう前の行の末尾 1 文字ごと送る。
 * measure は文字列の描画幅を返す関数（Canvas の measureText など）。
 */
export function wrapText(measure: (s: string) => number, text: string, maxWidth: number): string[] {
  if (!text) return [];
  const lines: string[] = [];
  let cur = '';
  for (const ch of Array.from(text)) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    if (cur === '' || measure(cur + ch) <= maxWidth) {
      cur += ch;
      continue;
    }
    const chars = Array.from(cur);
    if (NO_LINE_START.includes(ch) && chars.length > 1) {
      // 禁則: 直前の 1 文字を連れて次の行へ
      const moved = chars.pop()!;
      lines.push(chars.join(''));
      cur = moved + ch;
    } else {
      lines.push(cur);
      cur = ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
