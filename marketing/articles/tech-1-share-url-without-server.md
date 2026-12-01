---
媒体: Qiita / Zenn（どちらか 1 つに全文。もう片方には要約＋リンクにすると重複コンテンツを避けられます）
タグ案: JavaScript, TypeScript, CompressionStream, PWA, アルゴリズム
想定読者: フロントエンドの中級者
文字数: 約 5,500 字
---

# サーバーなしでデータを共有する：URL の #ハッシュに圧縮 JSON を入れる設計と、送金回数を最少にする精算アルゴリズム

旅行や飲み会の立替を記録して「誰が誰にいくら払えば終わるか」を出す Web アプリを作ったときの設計メモです。
要件は **ログインなし・サーバーなし（静的ホスティングだけ）・それでも他の人と結果を共有したい** でした。

この記事では次の 2 つを書きます。

1. データを URL のフラグメント（`#` 以降）に入れて共有する方法と、その落とし穴
2. 「送金回数が最少」になる精算をビットマスク DP で求める方法

## 1. なぜフラグメントなのか

URL の `#` 以降（フラグメント）は **HTTP リクエストに含まれません**。つまり `https://example.com/app/#import=...` を開いても、サーバー（GitHub Pages や CDN）のアクセスログには `#` より前しか残りません。

- クエリ文字列（`?data=...`）だと、サーバーのログや Referer に残る
- フラグメントなら、データはブラウザの中だけで完結する

サーバーを持たないアプリでも「受け取った人が URL を開くだけで同じデータが見られる」状態を作れます。

ただし **URL を知っている人は誰でも中身を読める** ので、暗号化ではありません。アプリの FAQ にも「URL を知っている人だけが内容を見られる」と書いています。

## 2. 小さくする：短いキーの配列 → deflate-raw → base64url

LINE やメッセンジャーに貼る前提なので、URL は短いほど良いです。3 段階で縮めました。

### 2-1. オブジェクトを「配列のタプル」に詰め直す

保存用のデータ構造はそのまま JSON にすると、キー名が毎回繰り返されて大きくなります。共有用には専用の形（`Packed`）を用意して、

- メンバーは ID ではなく **配列の添字** で参照する
- 立替 1 件は `[払った人, 金額, 通貨, メモ, 日付, 割り方, 割り方のデータ]` のタプル
- 省略できる値（カテゴリなど）は **末尾にあるときだけ** push する

という形にしました。

```ts
type Packed = {
  v: number;            // 形式のバージョン
  n: string;            // グループ名
  m: string[];          // メンバー名（添字が ID 代わり）
  e: Array<[number, number, string, string, string, 'q' | 'a' | 'r', unknown[], ...unknown[]]>;
  // ...
};
```

`v`（バージョン）を最初から入れておくのが大事です。共有 URL は**何年も後に開かれる**ことがあるので、形を変えたときに古い URL を読み分けられるようにします。

### 2-2. CompressionStream で deflate-raw

ブラウザ標準の `CompressionStream` が主要ブラウザで使えるようになったので、ライブラリなしで圧縮できます。`gzip` ではなく `deflate-raw` にしたのは、ヘッダーとチェックサムの分（十数バイト）を削るためです。

```ts
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, max = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let len = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    len += value.length;
    if (len > max) {            // ← 展開後のサイズに上限を付ける（後述）
      await reader.cancel();
      throw new Error('大きすぎます');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
```

### 2-3. base64url

URL に入れるので、`+` `/` `=` を使わない base64url にします。`String.fromCharCode(...bytes)` を一度に呼ぶと大きな配列で引数の上限に当たるため、32KB ずつ区切っています。

```ts
export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
```

組み立てるとこうなります。

```ts
export async function shareUrl(g: Group, pageUrl: string) {
  const json = new TextEncoder().encode(JSON.stringify(pack(g)));
  const payload = toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
  return `${pageUrl.split('#')[0]}#import=${payload}`;
}
```

## 3. 受け取る側：URL は「外から来た入力」

共有 URL は誰でも作れるので、**中身を信用しない** 前提で読みます。ここが一番大事なところでした。

1. **長さの上限**: フラグメントの文字数に上限を設け、超えたら展開しない
2. **展開後のサイズの上限**: 小さな圧縮データが巨大に展開される（いわゆる zip bomb）のを防ぐため、`pipe` の `max` で展開中に打ち切る
3. **文字種の検査**: `/^[A-Za-z0-9_-]*$/` 以外は即エラー
4. **型と件数の検査**: メンバー数・立替の件数・文字列の長さに上限を設け、数値は `Number.isSafeInteger` などで確かめてから、アプリの型（`Group`）に組み立て直す
5. **途中で切れた URL**: メッセージアプリによっては長い URL が途中で切れるので、展開や JSON の解析に失敗したら「URL が途中で切れている可能性があります」と具体的に出す

`JSON.parse` した結果をそのまま state に入れない、というのが要点です。「`unknown` として受け取り、1 項目ずつ検査して自分の型に詰め直す」関数（`unpack`）を 1 か所に置き、バックアップファイルの復元も同じ関数を通すようにしました。

### 取り込みの UX

- 同じグループ（ID が同じ）なら「上書き」か「コピーとして取り込み」を選べる
- 取り込んだら `history.replaceState` でフラグメントを消す（再読み込みで二重に取り込まない・ブラウザ履歴にデータを残さない）

## 4. 精算：送金回数を最少にする

各メンバーの収支（払った額 − 負担した額）を出すと、合計は 0 になります。ここから「誰が誰にいくら」を組むのですが、**送金の回数を最少にする** 問題は、実は「収支の集合を、和が 0 になるグループにできるだけ多く分ける」問題に言い換えられます。

- 和が 0 のグループが k 人なら、その中は k−1 回の送金で清算できる
- 全体が n 人で、和 0 のグループに g 個分けられたら、送金回数は n − g
- だから **g を最大化** すればよい

これはビットマスク DP で解けます。`dp[mask]` を「集合 mask を和 0 のグループに分けたときの最大個数」とすると、

```ts
const size = 1 << n;
const sum = new Float64Array(size);   // 集合の収支の和
const dp = new Int16Array(size);
for (let mask = 1; mask < size; mask++) {
  const low = mask & -mask;
  const i = 31 - Math.clz32(low);
  sum[mask] = sum[mask ^ low] + items[i].net;
  let best = 0;
  for (let m = mask; m; m &= m - 1) {  // 1 人外した集合の最大値
    const b = m & -m;
    if (dp[mask ^ b] > best) best = dp[mask ^ b];
  }
  dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
}
```

「1 人ずつ足していって、和が 0 になった瞬間に区切る」順番を復元すれば、実際の送金の組み合わせが得られます。

計算量は O(2^n · n) なので、収支が 0 でない人が **16 人まで** は厳密解、それより多いときは「いちばん払いすぎの人といちばん払っていない人を組む」貪欲法に切り替えています（貪欲法は最大でも n−1 回で、ほとんどの場合十分です）。

テストでは、乱数で作った 300 ケースを総当たりの解と突き合わせて、DP が本当に最少回数になっていることを確かめています。

### 金額は整数で

外貨が混ざる（円とドルとウォンなど）ので、計算はすべて **基準通貨の最小単位の整数** で行いました。人数で割り切れない端数は「立て替えた人が持つ」か「最大剰余法で 1 単位ずつ配る」かを選べるようにし、合計が 1 円もずれないことをテストで保証しています。

## 5. まとめ

- フラグメント（`#`）に入れればサーバーにデータを送らずに共有できる。ただし暗号化ではない
- 短くするには「タプル化 → deflate-raw（CompressionStream）→ base64url」
- 受け取る側は **長さ・展開後サイズ・文字種・型** をすべて検査してから使う
- 送金回数の最少化は「和 0 のグループの最大個数」に言い換えてビットマスク DP

---

この記事のコードは、旅行や飲み会の立替を精算する Web アプリ「Tatekae」で使っているものです（無料・ログイン不要）。
https://bubbleman3333.github.io/bosai_site/tatekae/
