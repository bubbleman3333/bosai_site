/**
 * 名簿の読み取り。1 行に 1 人。Excel やスプレッドシートからの貼り付け（タブ区切り）と CSV（カンマ区切り）に対応。
 *   列: 名前, グループ（男女・クラスなど。任意）, 経験・レベル（○ や 数字。任意）, 重み（口数。任意）
 * 1 行目が「名前」「氏名」「name」で始まるときは見出しとして読み飛ばす。見出しの列名で並びを変えることもできる。
 */
export type Member = {
  name: string;
  /** グループ（男女・学年など）。空なら無し */
  group: string;
  /** 経験・レベル（0 以上の数。○ や「経験者」は 1） */
  level: number;
  /** 抽選の重み（口数）。既定 1 */
  weight: number;
};

const HEAD_NAME = /^(名前|氏名|なまえ|name|名|参加者)$/i;
const HEAD_GROUP = /^(グループ|性別|男女|group|gender|属性|クラス|組|学年|部署)$/i;
const HEAD_LEVEL = /^(経験|経験者|レベル|level|skill|実力|強さ)$/i;
const HEAD_WEIGHT = /^(重み|口数|weight|票|確率)$/i;

/** CSV の 1 行を分ける（"…" の中のカンマ、"" のエスケープに対応） */
export function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"' && cur.trim() === '') {
      q = true;
      cur = '';
    } else if (c === sep) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** 経験・レベルの欄を数にする（○・◯・はい・経験者・yes → 1、×・空 → 0、数字はそのまま） */
export function parseLevel(s: string): number {
  const t = s.trim().normalize('NFKC');
  if (!t) return 0;
  if (/^(○|◯|〇|o|y|yes|true|はい|有|あり|経験者|経験あり|◎)$/i.test(t)) return 1;
  if (/^(×|x|n|no|false|いいえ|無|なし|未経験|初心者|-)$/i.test(t)) return 0;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function parseWeight(s: string): number {
  const t = s.trim().normalize('NFKC').replace(/^[x×*]/i, '').replace(/口$/, '');
  if (!t) return 1;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 1_000_000) : 1;
}

/** 名前の比較用（全角半角・空白・敬称を無視） */
export function nameKey(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/(さん|くん|君|ちゃん|様|さま|先生)$/u, '')
    .toLowerCase();
}

export type ParseResult = { members: Member[]; duplicates: string[]; hasGroup: boolean; hasLevel: boolean; hasWeight: boolean };

/**
 * 名簿のテキストを読む。重複した名前は 2 人目以降に「(2)」を付けて残し、duplicates に入れて知らせる。
 * 1 行に読点・カンマ区切りで複数の名前だけが並んでいるとき（例「佐藤、鈴木、高橋」）は、全体が 1 行なら 1 人ずつに分ける。
 */
export function parseRoster(text: string): ParseResult {
  let lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/^﻿/, ''))
    .filter((l) => l.trim() !== '');
  // 「佐藤、鈴木、高橋」のように 1 行に名前だけを並べたとき
  if (lines.length === 1 && /[、，,]/.test(lines[0]) && !/\t/.test(lines[0])) {
    const parts = lines[0].split(/[、，,]/).map((s) => s.trim()).filter(Boolean);
    // 「佐藤,女,○」のような 1 人分の CSV と区別するため、読点か 4 つ以上の並びのときだけ分ける
    if (parts.length >= 2 && (/[、，]/.test(lines[0]) || parts.length >= 4) && parts.every((p) => !/^\d+(\.\d+)?$/.test(p))) lines = parts;
  }
  const sep = lines.some((l) => l.includes('\t')) ? '\t' : ',';
  let col = { name: 0, group: 1, level: 2, weight: 3 };
  if (lines.length) {
    const head = splitCsvLine(lines[0], sep);
    if (HEAD_NAME.test(head[0] ?? '') || head.some((h) => HEAD_NAME.test(h))) {
      const find = (re: RegExp) => head.findIndex((h) => re.test(h));
      col = { name: Math.max(0, find(HEAD_NAME)), group: find(HEAD_GROUP), level: find(HEAD_LEVEL), weight: find(HEAD_WEIGHT) };
      lines = lines.slice(1);
    }
  }
  const seen = new Map<string, number>();
  const duplicates: string[] = [];
  const members: Member[] = [];
  let hasGroup = false;
  let hasLevel = false;
  let hasWeight = false;
  for (const l of lines) {
    const cells = sep === ',' && !l.includes(',') ? [l.trim()] : splitCsvLine(l, sep);
    let name = (cells[col.name] ?? '').trim();
    if (!name) continue;
    if (name.length > 60) name = name.slice(0, 60);
    const group = col.group >= 0 ? (cells[col.group] ?? '').trim().slice(0, 20) : '';
    const levelRaw = col.level >= 0 ? cells[col.level] ?? '' : '';
    const weightRaw = col.weight >= 0 ? cells[col.weight] ?? '' : '';
    if (group) hasGroup = true;
    if (levelRaw.trim()) hasLevel = true;
    if (weightRaw.trim()) hasWeight = true;
    const k = nameKey(name);
    const c = (seen.get(k) ?? 0) + 1;
    seen.set(k, c);
    if (c > 1) {
      duplicates.push(name);
      name = `${name}(${c})`;
    }
    members.push({ name, group, level: parseLevel(levelRaw), weight: parseWeight(weightRaw) });
  }
  return { members, duplicates, hasGroup, hasLevel, hasWeight };
}

/** 名前だけの一覧 */
export const namesOf = (text: string) => parseRoster(text).members.map((m) => m.name);

/** 名簿のサンプル（「サンプルを入れる」ボタン） */
export const SAMPLE_ROSTER = ['佐藤 陽菜,女,○', '鈴木 蓮,男,', '高橋 結衣,女,', '田中 湊,男,○', '伊藤 葵,女,○', '渡辺 大翔,男,', '山本 凛,女,', '中村 悠真,男,○', '小林 芽依,女,', '加藤 颯,男,', '吉田 紬,女,○', '山田 樹,男,'].join('\n');
