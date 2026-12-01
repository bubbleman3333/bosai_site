/**
 * 大文字⇔小文字と、プログラムでよく使う書き方（camelCase・snake_case など）。
 * 全角の英字（Ａ・ａ）も大文字・小文字を変える。
 */

export type CaseMode = 'upper' | 'lower' | 'title' | 'sentence' | 'swap';

export function changeCase(text: string, mode: CaseMode): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'swap':
      return Array.from(text, (ch) => {
        const u = ch.toUpperCase();
        return u === ch ? ch.toLowerCase() : u;
      }).join('');
    case 'title':
      // 単語（英字の並び）の先頭だけ大文字。's などはそのまま
      return text.replace(/[A-Za-zＡ-Ｚａ-ｚÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-z]+)?/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'sentence':
      // 文の先頭（文頭・。.!? のあと）だけ大文字、ほかは小文字
      return text.toLowerCase().replace(/(^|[.!?。！？]\s*|\n\s*)([a-zａ-ｚà-ÿ])/g, (_m, p: string, c: string) => p + c.toUpperCase());
  }
}

export type IdentCase = 'camel' | 'pascal' | 'snake' | 'constant' | 'kebab' | 'dot' | 'space';

/** 1 行ずつ、単語に分けてつなぎ直す（helloWorld・hello_world・Hello World などのどれからでも） */
export function identCase(text: string, mode: IdentCase): string {
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(/^(\s*)(.*?)(\s*)$/)!;
      const words = splitWords(m[2]);
      if (!words.length) return line;
      return m[1] + joinWords(words, mode) + m[3];
    })
    .join('\n');
}

export function splitWords(s: string): string[] {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[\s_\-.]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

function joinWords(w: string[], mode: IdentCase): string {
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  switch (mode) {
    case 'camel':
      return w[0] + w.slice(1).map(cap).join('');
    case 'pascal':
      return w.map(cap).join('');
    case 'snake':
      return w.join('_');
    case 'constant':
      return w.join('_').toUpperCase();
    case 'kebab':
      return w.join('-');
    case 'dot':
      return w.join('.');
    case 'space':
      return w.join(' ');
  }
}
