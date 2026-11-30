/** SVG → PNG。MVP は resvg-js（src/node/rasterizer.ts）、将来 resvg-wasm に差し替える */
export interface Rasterizer {
  toPng(svg: string, outputWidth: number): Promise<Uint8Array> | Uint8Array;
}
