/**
 * 抽選の記録（公平性のため）。日時・方式・入力の要約・入力の指紋（SHA-256 の先頭）・結果を残し、
 * テキスト・画像で保存できるようにする。記録は端末の localStorage にだけ保存する。
 */
import { TOOL_LABEL, type Tool } from './state.ts';

export type Rec = {
  id: string;
  /** 実行した時刻（ミリ秒） */
  at: number;
  tool: Tool;
  /** 方式（例: 「12 人から 3 人を重複なしで抽選（補欠 1 人）」） */
  method: string;
  /** 入力の要約（例: 「名簿 12 人: 佐藤、鈴木、高橋 ほか」） */
  input: string;
  /** 入力の指紋（SHA-256 の先頭 16 文字）。同じ名簿で行ったことを後から確かめられる */
  fingerprint: string;
  result: string[];
};

export const RNG_NOTE = '乱数: Web Crypto API（crypto.getRandomValues）・偏りのない整数化（棄却法）';

const pad = (n: number) => String(n).padStart(2, '0');
export function formatAt(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 名簿の要約（先頭 5 人＋ほか N 人） */
export function summarizeNames(names: string[], label = '名簿'): string {
  if (!names.length) return `${label}なし`;
  const head = names.slice(0, 5).join('、');
  return `${label} ${names.length} 件: ${head}${names.length > 5 ? ` ほか ${names.length - 5} 件` : ''}`;
}

/** 入力の指紋。crypto.subtle が無い環境（http の古いブラウザなど）では簡易ハッシュ */
export async function fingerprint(items: string[]): Promise<string> {
  const text = items.join('\n');
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)]
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return `fnv-${(h >>> 0).toString(16)}`;
  }
}

export function recordLines(r: Rec): string[] {
  return [
    '【抽選の記録】Kujibiki（くじびき）',
    `日時: ${formatAt(r.at)}`,
    `方式: ${TOOL_LABEL[r.tool]} — ${r.method}`,
    `入力: ${r.input}`,
    `入力の指紋: ${r.fingerprint}`,
    RNG_NOTE,
    '— 結果 —',
    ...r.result,
  ];
}

export const recordText = (r: Rec) => recordLines(r).join('\n') + '\n';

export const recordFileName = (r: Rec, ext: string) => {
  const d = new Date(r.at);
  return `kujibiki-${r.tool}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
};

export const HISTORY_MAX = 100;

export function pushHistory(list: Rec[], r: Rec, max = HISTORY_MAX): Rec[] {
  return [r, ...list.filter((x) => x.id !== r.id)].slice(0, max);
}

export function normalizeHistory(v: unknown): Rec[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((r): r is Rec => !!r && typeof r === 'object' && typeof (r as Rec).id === 'string' && typeof (r as Rec).at === 'number' && Array.isArray((r as Rec).result))
    .slice(0, HISTORY_MAX);
}

export const newId = () => {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return a[0].toString(36) + a[1].toString(36);
};
