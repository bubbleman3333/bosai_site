---
媒体: Qiita（Zenn にも可）
公開の目安: すぐ
タグ案: CSV, Excel, 文字コード, JavaScript, ShiftJIS
注意: Qiita は宣伝だけの記事を嫌います。本文は「仕組みの説明」が主で、ツールの紹介は最後に 1 か所だけにしています。
---

# CSV を Excel で開くと文字化けする理由と、ブラウザだけで直す方法（Shift_JIS / UTF-8 / BOM）

「システムから書き出した CSV を Excel で開いたら日本語が文字化けした」「Excel で保存した CSV を別のツールに入れたら化けた」——よくあるこの問題は、ほぼすべて **文字コードの食い違い** で説明できます。この記事では、原因と、データをどこにも送らずブラウザの中だけで直す方法をまとめます。

## なぜ化けるのか

| 書き出した側 | 読み込んだ側 | 結果 |
|---|---|---|
| UTF-8（BOM なし） | Excel（日本語版） | Excel は BOM がないと Shift_JIS（CP932）として読むので化ける |
| Shift_JIS（Excel の「CSV」保存） | Web サービス・プログラム（UTF-8 前提） | 化ける |
| UTF-8（BOM あり） | Excel | 正しく開ける |

ポイントは **BOM**（ファイル先頭の `EF BB BF` の 3 バイト）です。Excel は BOM を見て UTF-8 と判断します。

## 文字コードを判定する

ブラウザの `TextDecoder` は `fatal: true` を付けると、不正なバイト列で例外を投げます。これを使うと「UTF-8 として正しく読めるか」を判定できます。

```js
async function detectAndDecode(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  // BOM があれば UTF-8 で確定
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return { encoding: 'utf-8-bom', text: new TextDecoder('utf-8').decode(buf.subarray(3)) };
  }
  try {
    return { encoding: 'utf-8', text: new TextDecoder('utf-8', { fatal: true }).decode(buf) };
  } catch {
    // UTF-8 として不正 → 日本語環境では Shift_JIS（Windows-31J）の可能性が高い
    return { encoding: 'shift_jis', text: new TextDecoder('shift_jis').decode(buf) };
  }
}
```

ASCII だけのファイルはどちらで読んでも同じなので、この順番（BOM → UTF-8 → Shift_JIS）で実用上ほぼ困りません。

## Excel で化けない CSV を書き出す

UTF-8 の先頭に BOM を付けるだけです。

```js
function downloadCsvForExcel(csvText, filename) {
  const blob = new Blob(['﻿', csvText], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename });
  a.click();
  URL.revokeObjectURL(a.href);
}
```

逆に「Shift_JIS で渡してほしい」と言われるシステム向けには、ブラウザ標準の `TextEncoder` は UTF-8 しか出せないので、変換表を持つライブラリ（encoding-japanese など）を使います。

## CSV 自体の落とし穴

- **セルの中の改行・カンマ・ダブルクォート**: `"` で囲み、中の `"` は `""` に。単純な `split(',')` では壊れます。
- **先頭の 0 が消える**（郵便番号・電話番号）: Excel が数値として読むため。CSV 側では防げないので、Excel の「データ → テキストまたは CSV から」で列を文字列に指定します。
- **`=` や `+` で始まるセル**: Excel が数式として実行することがあります（CSV インジェクション）。他人から受け取った CSV は注意。

## ブラウザだけで直すツール

上の処理（文字コードの自動判定、Excel 用の BOM 付き書き出し、Shift_JIS での書き出し）に加えて、結合・差分・重複削除・JSON や Markdown への変換をまとめた無料ツールを作りました。ファイルはブラウザの中だけで処理し、サーバーには送りません。

https://bubbleman3333.github.io/bosai_site/hyou/csv-mojibake/
