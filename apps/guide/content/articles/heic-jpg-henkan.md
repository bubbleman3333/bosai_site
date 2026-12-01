---
title: HEICをJPGに変換する方法｜開けないときの対処（Windows・Mac・iPhone）
description: HEICはiPhoneの標準の写真形式で、WindowsやWebサービスで開けないことがあります。Windows・Mac・iPhoneそれぞれでJPGにする方法、最初からJPEGで撮る設定、ブラウザでまとめて変換する手順をまとめました。
category: gazou-pdf
tags: [HEIC, 画像変換, iPhone]
keywords: [HEIC JPG 変換, HEIC 開けない]
published: 2026-12-01
updated: 2026-12-01
tools: [chijimi/heic-jpg/]
sources:
  - name: Apple サポート「Using HEIF or HEVC media on Apple devices（Apple デバイスで HEIF/HEVC メディアを使う）」
    as_of: 2026年12月時点
    url: https://support.apple.com/116944
  - name: Apple「プレビューユーザガイド：Convert image file types using Preview on Mac」
    as_of: 2026年12月時点
    url: https://support.apple.com/guide/preview/convert-image-file-types-prvw1012/mac
  - name: Microsoft Store「HEIF 画像拡張機能」
    as_of: 2026年12月時点
    url: https://apps.microsoft.com/detail/9pmmsr1cgpwg?hl=en-US&gl=US
faq:
  - q: HEICとHEIFは違うものですか？
    a: HEIFは画像形式の名前で、iPhoneで撮った写真は拡張子が.heicのファイルとして保存されます。日常的にはほぼ同じものと考えて差し支えありません。
  - q: WindowsでHEICが開けないのはなぜですか？
    a: HEICを表示するための部品が入っていないためです。Microsoft Storeの「HEIF 画像拡張機能」と、.heicの表示に必要なHEVCビデオ拡張機能を入れると表示できるようになります。
  - q: これから撮る写真をJPEGにしたいです。
    a: iPhoneの「設定」→「カメラ」→「フォーマット」で「互換性優先」を選ぶと、新しく撮る写真はJPEGになります。すでに撮った写真は変わりません。
  - q: JPGに変換すると画質は落ちますか？
    a: JPEGは画質を少し落として容量を小さくする形式ですが、画質90前後なら見た目の違いはほとんどわかりません。容量はHEICより大きくなることが多いです。
---

HEIC（ヒーク）は iPhone の標準の写真形式です。容量が小さい一方で、Windows・一部の Web サービス・古いソフトでは開けなかったりアップロードできなかったりします。**一番手早いのは、ブラウザの変換ツールで JPG にまとめて変換すること**。Mac ならプレビューの「書き出す」でも変換できます。これから撮る写真は、iPhone の設定で最初から JPEG にもできます。

## HEICとは

Apple のサポート記事（2026年12月時点）によると、iPhone は「高効率」の設定で写真を HEIF 形式（ファイルの拡張子は .heic）で保存します。HEIF は JPEG より圧縮効率が高く、見た目の画質を保ったまま容量を節約できるのが特長です。その代わり、対応していない環境では開けません。

## 環境ごとの変換方法

| 環境 | 方法 | 備考 |
|---|---|---|
| どの端末でも | ブラウザの変換ツールに入れて JPG で保存 | 複数枚をまとめて変換できる |
| Mac | プレビューで開いて「ファイル」→「書き出す」→ フォーマットで JPEG | 画質も選べる |
| Windows | Microsoft Store の拡張機能を入れて表示 | 変換ではなく「開けるようにする」方法 |
| iPhone（これから撮る分） | 「設定」→「カメラ」→「フォーマット」→「互換性優先」 | 撮影済みの写真は変わらない |
| iPhone → パソコンへの取り込み | 取り込むときに JPEG に変換される場合がある | 設定で変わる（下記） |

### Mac：プレビューで書き出す

Apple のプレビューユーザガイドによると、画像を開いて「ファイル」→「書き出す」を選び、フォーマットのメニューで JPEG を選ぶと変換できます。JPEG では画質を調整できます。複数の画像を 1 つのウインドウで開き、サイドバーで選んで同じ操作をすれば、まとめて変換できるとも書かれています。

### Windows：拡張機能で開けるようにする

Microsoft Store の「HEIF 画像拡張機能」は、Windows で HEIF 形式のファイルを読み書きできるようにする拡張機能です。ストアの説明では、.heic の画像を表示するには HEVC ビデオ拡張機能も必要とされています。拡張機能は単体で起動するアプリではなく、入れたあとはフォトなどのアプリで開けるようになるしくみです。

### iPhone：最初から JPEG で撮る・取り込み時の変換

Apple のサポート記事では、「設定」→「カメラ」→「フォーマット」で「互換性優先」を選ぶと、新しく撮る写真と動画は JPEG と H.264 になると説明されています。また、iPhone を USB でつないで Mac や PC に取り込むと、JPEG に変換される場合があり、変換させたくないときは「設定」→「App」→「写真」で「元のフォーマットのまま」を選ぶとされています（表記は iOS のバージョンで異なる場合があります）。メールなどで送るときも、相手が対応していなければ互換性の高い形式で送られることがあります。

## よくある間違い

- **拡張子だけ .jpg に書き換える**: 中身は HEIC のままなので開けません。必ず変換して保存し直します。
- **「互換性優先」にすれば過去の写真も JPEG になると思う**: 変わるのはこれから撮る写真だけです。
- **容量を気にせず変換する**: JPEG は HEIC より大きくなりがちです。送り先に容量の上限があるなら、変換と同時にリサイズや圧縮もしておきます（[iPhoneで画像の容量を小さくする方法](article:iphone-gazou-yoryo-chiisaku)）。
- **位置情報がついたまま送る**: 変換しても位置情報が残る方法もあります。人に送る前に確認しましょう。

## ツールで一発で済ませる方法

**Chijimi の「HEIC を JPG に変換」** は、iPhone の写真（.heic）をドロップするだけで JPG にし、複数枚なら ZIP でまとめて保存できます。PNG や WebP も選べ、画質やサイズも同時に調整できます。HEIC を読み込むための部品（libheif）を同じサイトから読み込み、端末の中で変換するので、写真は外部に送信されません。位置情報などの EXIF も既定で取り除いて保存します。

::tool chijimi/heic-jpg/ HEIC を JPG に変換する（Chijimi）

初めて HEIC を読み込むときは変換用の部品（約 2MB）を読み込むため、数秒かかります。Live Photos や連写の HEIC は 1 枚目（代表の写真）を変換します。変換した写真を PDF にまとめたいときは [PDF の容量を小さくする方法](article:pdf-yoryo-chiisaku) もあわせてどうぞ。
