import type { FontKey, FontRegistry } from '../fonts';
import type { VNode } from '../h';
import type { Align, OgParams, Theme } from '../params';
import type { TextBox, TypesetResult } from '../typeset/fit';

export interface Canvas {
  width: number;
  height: number;
}

export type OptionalField = 'subtitle' | 'site' | 'author' | 'date' | 'tag' | 'bg';

/** 任意項目のうち実際に指定されたもの（無いときは詰める） */
export interface Present {
  subtitle: boolean;
  site: boolean;
  author: boolean;
  date: boolean;
  tags: boolean;
}

/** テンプレ既定とパラメータを合わせた最終値 */
export interface Resolved {
  theme: Theme;
  accent: string; // '#rrggbb'
  bg?: string; // '#rrggbb'
  /** bg → bg2 の斜めグラデーション */
  bg2?: string;
  /** 文字色の指定 */
  fg?: string;
  /** fg がパレット由来（4.5:1 を要求）か、利用者の指定（3:1 を要求）か */
  fgStrict?: boolean;
  font: FontKey;
  align: Align;
}

export interface LayoutInput {
  canvas: Canvas;
  present: Present;
  r: Resolved;
}

export interface TextBoxDef extends TextBox {
  weight: number;
  /** 省略時は r.font */
  font?: FontKey;
}

export interface SetText extends TypesetResult {
  weight: number;
  family: string;
}

export interface TemplateCtx extends LayoutInput {
  p: OgParams;
  title: SetText;
  subtitle?: SetText;
  fonts: FontRegistry;
  watermark: boolean;
  /** 自動補正した項目（X-OG-Adjusted） */
  adjusted: Set<string>;
  /** タイトルの文字色と、その下の背景色（テスト用に記録） */
  colors?: { title: string; bgs: string[] };
  /** 1 行に収める（はみ出したら「…」） */
  one(text: string | undefined, key: FontKey, weight: number, size: number, maxWidth: number): string;
  family(key: FontKey): string;
}

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  version: number;
  defaults: { theme: Theme; font: FontKey; align: Align; accent: string };
  supports: OptionalField[];
  layout(input: LayoutInput): { title: TextBoxDef; subtitle?: TextBoxDef };
  render(ctx: TemplateCtx): VNode;
}
