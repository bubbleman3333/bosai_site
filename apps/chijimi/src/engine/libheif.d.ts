declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  type HeifImage = {
    get_width(): number;
    get_height(): number;
    display(data: { data: Uint8ClampedArray; width: number; height: number }, cb: (d: unknown) => void): void;
    free?(): void;
  };
  type Lib = { HeifDecoder: new () => { decode(buf: Uint8Array): HeifImage[] } };
  const factory: (opts?: Record<string, unknown>) => Lib | Promise<Lib>;
  export default factory;
}
