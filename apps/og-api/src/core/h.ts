/** satori に渡す素のオブジェクト要素（JSX を使わないための小さなヘルパ） */
export type Style = Record<string, string | number | undefined>;
export interface VNode {
  type: string;
  props: { style?: Style; children?: Child | Child[]; [k: string]: unknown };
}
export type Child = VNode | string | null | undefined | false;

function clean(children: Child[]): Array<VNode | string> {
  return children.flat().filter((c): c is VNode | string => c !== null && c !== undefined && c !== false && c !== '');
}

/** 汎用 */
export function h(type: string, props: Record<string, unknown> | null, ...children: Child[]): VNode {
  const kids = clean(children);
  return { type, props: { ...(props ?? {}), children: kids.length === 1 ? kids[0] : kids } };
}

/** display:flex を既定にした div（satori は複数子要素に flex が必須） */
export function box(style: Style, ...children: Child[]): VNode {
  return h('div', { style: { display: 'flex', boxSizing: 'border-box', ...style } }, ...children);
}
