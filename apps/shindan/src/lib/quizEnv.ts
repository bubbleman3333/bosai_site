import type { ElementDef, QuizDefinition, TypeDef } from '../quizzes/types.ts';
import { DEFAULT_SLUG, ogDir, quizPrefix } from '../quizzes/index.ts';
import { normalizeBase } from './route.ts';

/** 定義＋ベースパスから、画面で使う索引とパスをまとめたもの */
export interface QuizEnv {
  def: QuizDefinition;
  ui: QuizDefinition['ui'];
  base: string;
  /** ベースを含む、この診断・言語のパスの頭。例: "/" / "/en/" */
  root: string;
  elements: Record<string, ElementDef>;
  elementKeys: string[];
  typeMap: Record<string, TypeDef>;
  getType: (id: string) => TypeDef | undefined;
  path: {
    top: () => string;
    type: (id: string) => string;
    types: () => string;
    pair: (a: string, b: string) => string;
  };
  /** ストレージのキー。第 1 診断は "shindan:<name>"、2 本目以降は "shindan:<slug>:<name>" */
  storageKey: (name: string) => string;
  /** OGP 画像のディレクトリ（ベース・サイト URL を含まない相対） */
  ogDir: string;
}

export function makeEnv(def: QuizDefinition, base = '/'): QuizEnv {
  const b = normalizeBase(base);
  const root = b + quizPrefix(def);
  const typeMap: Record<string, TypeDef> = Object.fromEntries(def.types.map((t) => [t.id, t]));
  return {
    def,
    ui: def.ui,
    base: b,
    root,
    elements: Object.fromEntries(def.elements.map((e) => [e.key, e])),
    elementKeys: def.elements.map((e) => e.key),
    typeMap,
    getType: (id) => (Object.prototype.hasOwnProperty.call(typeMap, id) ? typeMap[id] : undefined),
    path: {
      top: () => root,
      type: (id) => `${root}t/${id}/`,
      types: () => `${root}types/`,
      pair: (a, b2) => `${root}pair/${a}_${b2}/`,
    },
    storageKey: (name) => (def.slug === DEFAULT_SLUG ? `shindan:${name}` : `shindan:${def.slug}:${name}`),
    ogDir: ogDir(def),
  };
}
