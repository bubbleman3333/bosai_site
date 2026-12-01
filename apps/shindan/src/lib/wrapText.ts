/** 行頭に来てはいけない文字 */
const NO_LINE_START = '、。，．,.)）」』】！？!?ー〜…・';

/**
 * 折り返しの単位に分ける。英数字の語（後ろの空白ごと）は 1 単位、日本語は 1 文字ずつ。
 * 例: "Live-Report Parrot" → ["Live-Report ", "Parrot"]、"午前 2 時" → ["午", "前", " ", "2 ", "時"]
 */
function tokenize(text: string): string[] {
  return text.match(/[\x21-\x7e‘’·]+ *|\n| +|[\s\S]/gu) ?? [];
}

/**
 * 折り返し。日本語は 1 文字単位で折り、行頭に「、。」などが来ないよう前の行の末尾 1 単位ごと送る。
 * 英語は語の途中で折らない（1 語が幅より長いときだけ文字単位）。行末の空白は幅に数えない。
 * measure は文字列の描画幅を返す関数（Canvas の measureText など）。
 */
export function wrapText(measure: (s: string) => number, text: string, maxWidth: number): string[] {
  if (!text) return [];
  const fits = (s: string) => measure(s.replace(/ +$/, '')) <= maxWidth;
  const lines: string[] = [];
  let cur: string[] = [];
  const push = () => {
    lines.push(cur.join(''));
    cur = [];
  };
  const tokens: string[] = [];
  for (const tk of tokenize(text)) {
    // 1 語だけで幅を超える英単語は文字単位に分ける
    if (tk.length > 1 && !fits(tk)) tokens.push(...Array.from(tk));
    else tokens.push(tk);
  }
  for (const tk of tokens) {
    if (tk === '\n') {
      push();
      continue;
    }
    if (cur.length === 0 || fits(cur.join('') + tk)) {
      cur.push(tk);
      continue;
    }
    if (NO_LINE_START.includes(tk[0]) && cur.length > 1) {
      // 禁則: 直前の 1 単位を連れて次の行へ
      const moved = cur.pop()!;
      push();
      cur = [moved, tk];
    } else {
      push();
      cur = [tk];
    }
  }
  if (cur.length) push();
  return lines;
}
