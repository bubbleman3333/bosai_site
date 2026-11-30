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
