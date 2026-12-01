/**
 * 「もっと便利に」の欄の見た目。色はページの文字色（currentColor）から作るので、
 * どのアプリのテーマ・ダークモードでもコントラストが保たれる。
 */
export const CSS = `
.rt{box-sizing:border-box;max-width:min(1100px,100% - 32px);margin:32px auto 24px;padding:18px 18px 14px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:12px;font-size:15px;line-height:1.7}
.rt *{box-sizing:border-box}
.rt-h{margin:0 0 10px;font-size:17px;line-height:1.4}
.rt-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.rt-grid:empty{display:none}
.rt-item{padding:12px 14px;border-radius:10px;background:color-mix(in srgb,currentColor 5%,transparent);min-width:0}
.rt-h3{margin:0 0 4px;font-size:15px;line-height:1.4}
.rt-text{margin:0 0 8px;overflow-wrap:anywhere}
.rt-actions{display:flex;flex-wrap:wrap;gap:8px;margin:0}
.rt-btn{font:inherit;font-size:14px;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 45%,transparent);border-radius:8px;padding:6px 12px;min-height:36px;cursor:pointer}
.rt-btn:hover{background:color-mix(in srgb,currentColor 8%,transparent)}
.rt-primary{font-weight:700;border-color:currentColor}
.rt-btn:focus-visible,.rt a:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.rt a{color:inherit;text-decoration:underline;text-underline-offset:3px}
.rt-next{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.rt-next a{font-weight:700}
.rt-reason{display:block;font-size:14px;overflow-wrap:anywhere}
.rt-links{margin:12px 0 0;font-size:14px}
.rt-links a{display:inline-block;padding:6px 0;min-height:24px}
.rt-new{display:inline-block;margin-left:2px;padding:0 6px;border:1px solid currentColor;border-radius:999px;font-size:11px;font-weight:700;line-height:1.6;text-decoration:none;vertical-align:1px}
@media print{.rt{display:none}}
`;
