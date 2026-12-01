---
媒体: Zenn（または Qiita）
タグ案: JavaScript, WebWorker, OffscreenCanvas, PDF, pdf-lib
想定読者: ブラウザで重い処理をしたいフロントエンドの人
文字数: 約 6,000 字
---

# ファイルをアップロードしない画像圧縮と PDF 編集：Web Worker・OffscreenCanvas・pdf-lib で作るときの実践メモ

「画像を 200KB 以下にしたい」「PDF を結合したい」という用途のオンラインツールは多いですが、多くはファイルをサーバーにアップロードします。
契約書や身分証の写真のような、**外に出したくないファイル** を扱う人のために、処理をすべてブラウザの中で完結させるツールを 2 つ作りました（画像の圧縮・変換と、PDF の結合・分割）。

この記事は、そのときに効いた実装の工夫をまとめたものです。

1. 重い処理を Web Worker + OffscreenCanvas に逃がし、使えない環境ではメインスレッドで同じコードを動かす
2. 「200KB 以下」に収める画質を二分探索で探す
3. 画像のデコードで気をつけること（EXIF の向き・HEIC・拡張子を信じない）
4. pdf-lib でページを組み立てるときの注意（回転・画像の再圧縮・壊れたファイル）
5. Worker が落ちたときの復旧

## 1. Worker とメインスレッドで「同じコード」を動かす

画像の縮小や JPEG のエンコードを UI スレッドでやると、大きな写真を 20 枚放り込んだときに画面が固まります。Web Worker に移すのが定石ですが、`document.createElement('canvas')` は Worker では使えません。そこで **Canvas を作る関数とエンコードする関数を差し替えられる「環境」オブジェクト** にして、処理本体はどちらでも動くようにしました。

```ts
export type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

export interface Env {
  canvas(w: number, h: number): AnyCanvas;
  encode(c: AnyCanvas, type: string, quality?: number): Promise<Blob>;
}

export const offscreenEnv: Env = {
  canvas: (w, h) => new OffscreenCanvas(w, h),
  encode: (c, type, quality) => (c as OffscreenCanvas).convertToBlob({ type, quality }),
};

export const domEnv: Env = {
  canvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }),
  encode: (c, type, quality) =>
    new Promise((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), type, quality)),
};
```

どちらを使うかは機能検出で決めます。

```ts
const canUseWorker = () =>
  typeof Worker !== 'undefined' &&
  typeof OffscreenCanvas !== 'undefined' &&
  typeof createImageBitmap !== 'undefined' &&
  'convertToBlob' in OffscreenCanvas.prototype;
```

Worker とのやりとりは「リクエスト ID 付きのメッセージ」と「ID → Promise の Map」でラップして、画面側からは `await engine.process(file, job)` と普通の非同期関数として呼べるようにしました。E2E テストではクエリ（`?engine=main`）でメインスレッド版に切り替えて、両方の経路を同じテストで確かめています。

## 2. 「200KB 以下」を二分探索で

「◯KB 以下」の指定に答えるには、実際にエンコードしてみるしかありません（JPEG のサイズは画像の中身しだい）。画質 q に対してサイズはおおむね単調増加なので、**収まる中で最も高い画質を二分探索** します。

```ts
export async function searchTarget(encode: (q: number, scale: number) => Promise<{ size: number }>, o: {
  target: number; maxQuality: number; minQuality?: number; allowShrink: boolean; lossy: boolean; steps?: number;
}) {
  // 1) 最高画質で収まればそれで終わり
  // 2) 最低画質でも収まらなければ、縮小に進む
  // 3) その間を二分探索（7 回で 1% 刻み程度）
}
```

ポイントは 3 つです。

- **最低画質でも収まらないときは、縮小率を見積もってやり直す**。ファイルサイズはおおむね画素数（面積）に比例するので、辺の縮小率は `sqrt(目標 / 実際) × 0.95` にすると、たいてい 1〜2 回で収まります（最大 4 回で打ち切り）。
- **PNG は画質で調整できない**（可逆）ので、二分探索をせず縮小だけにする。
- **1KB = 1000 バイトで計算する**。アップロード先が 1000 で数えるか 1024 で数えるかわからないので、厳しい方に合わせて「収まったのに弾かれた」を防ぎます。

`encode` を引数で受けるので、単体テストでは偽のエンコーダー（`size = 画質 × 定数`）を渡して探索のロジックだけを高速に検査できます。

## 3. デコードで気をつけること

### EXIF の向き
スマホの写真は、画素は横向きのまま EXIF の Orientation で「90 度回して表示して」と指定されていることがよくあります。`createImageBitmap` のオプションで向きを反映させてから処理します。

```ts
const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
```

これを忘れると「縮小したら横倒しになった」と言われます。逆に EXIF を削除する機能では、**向きを画素に焼き込んでから** メタデータを捨てる必要があります。

### 拡張子と MIME を信じない
`photo.jpg` が実は HEIC、ということが普通にあります（iPhone からの転送経路による）。先頭のバイト（マジックナンバー）を見て形式を判定しています。PDF も「先頭 1024 バイト以内に `%PDF-` があれば PDF」とみなしました（前にゴミが付いた PDF が実在するため）。

### HEIC
HEIC はブラウザが（Safari 以外）デコードできないので、libheif の WebAssembly 版を **HEIC が来たときだけ動的 import** します。初回の読み込みが重いぶん、JPEG だけ使う人には一切読み込ませないのが大事です。

### 縮小の画質
`createImageBitmap` の `resizeWidth`/`resizeHeight` と `resizeQuality: 'high'` を使うと、Canvas の `drawImage` で一気に縮めるよりきれいに縮小できます（ブラウザが高品質のフィルタを使う）。

## 4. pdf-lib でページを組み立てる

PDF の結合・分割・回転・並べ替えは、すべて「新しい `PDFDocument` に、元の PDF のページを好きな順番で `copyPages` する」という 1 つの操作に落とせます。

```ts
const out = await PDFDocument.create();
for (const run of runs) {                  // 同じファイルから連続するページはまとめて
  const src = await PDFDocument.load(bytes);
  const copied = await out.copyPages(src, run.map((p) => p.index));
  copied.forEach((cp, k) => {
    const base = cp.getRotation().angle;    // 元から付いている回転に、ユーザーの回転を足す
    cp.setRotation(degrees((((base + run[k].rot) % 360) + 360) % 360));
    out.addPage(cp);
  });
}
const bytes = await out.save({ useObjectStreams: true });
```

- **回転は「元の回転 + 追加の回転」**。元から `/Rotate 90` のページに「右に 90 度」を足すと 180 度。ここを上書きすると元から回っていたページが崩れます。ページ番号や透かしを描くときも、回転したページでは座標系が回っているので、表示上の位置に合わせて変換が要ります。
- **同じファイルのページはまとめて copyPages**。1 ページずつ呼ぶとフォントなどの共有リソースが重複して、ファイルが太ります。
- **`useObjectStreams: true`** で保存すると、オブジェクトをまとめて圧縮できて少し小さくなります。

### 画像の再圧縮で「軽量化」
スキャンした PDF が重いのは、たいてい中の画像が原因です。pdf-lib で全オブジェクトを列挙し、`/Subtype /Image` のものだけを JPEG に再圧縮して差し替えました。安全のため、次のものは**触りません**。

- 8bit 以外、`/ImageMask`、`/Decode`、`/Mask` を持つ画像
- CMYK や特色（色が変わるおそれがある）
- 64×64 未満の小さな画像
- 再圧縮しても **1 割以上小さくならない** 画像

`/SMask`（透明度）や `/Intent` などの付随する辞書の項目は、新しい画像オブジェクトにコピーします。「軽くなったけど透明部分が黒くなった」を防ぐためです。

### サムネイルは pdf.js、組み立ては pdf-lib
表示（サムネイル）には pdf.js、組み立てには pdf-lib と役割を分けました。pdf.js も Worker で描画するので、100 ページの PDF を入れても UI は固まりません。

## 5. Worker が落ちたら作り直す

数百 MB の PDF や巨大な画像を処理すると、Worker がメモリ不足で落ちることがあります。`onerror` で待っている処理をすべて失敗にし、**Worker を作り直します**。元のファイルは画面側（メインスレッド）が持っているので、ユーザーはもう一度ボタンを押すだけで済みます。

```ts
w.onerror = () => {
  for (const p of this.pending.values()) p.rej(new Error('WORKER_CRASHED'));
  this.pending.clear();
  w.terminate();
  this.w = this.spawn();
};
```

エラー文は「処理が止まりました。メモリが足りない可能性があります。ページ数を減らして試してください」のように、ユーザーができることを書くようにしています。

## 6. 「本当に送っていない」をテストで保証する

「ファイルを外部に送りません」と書く以上、それをテストで確かめています。Playwright の E2E で、ページが出したリクエストをすべて記録し、**自分のオリジン以外へのリクエストが 0 件** であることを全シナリオで検査しています。フォントや解析タグを足した瞬間にテストが落ちるので、うっかり外部通信を混ぜることがありません。

## まとめ

- Canvas の作り方とエンコードを差し替えられるようにすれば、Worker とメインスレッドで同じ処理コードが動く
- 目標サイズは二分探索、収まらなければ面積比から縮小率を見積もる
- 向き（EXIF）・本当の形式（マジックナンバー）・HEIC は動的 import
- pdf-lib は「新しい文書に copyPages」で全部の編集を表現できる。回転は足し算、画像の再圧縮は安全なものだけ
- Worker は落ちる前提で作り直す。外部通信 0 件は E2E で保証する

---

この記事の内容は、ブラウザだけで動く次の 2 つのツールで使っています（無料・登録不要・ファイルは外部に送りません）。

- 画像の圧縮・リサイズ・変換「Chijimi」: https://bubbleman3333.github.io/bosai_site/chijimi/
- PDF の結合・分割・ページ編集「Tojiru」: https://bubbleman3333.github.io/bosai_site/tojiru/
