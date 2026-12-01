---
title: スマホでPDFを結合する方法｜iPhone・Androidで複数のPDFを1つに
description: スマホでPDFを結合するには、iPhoneならプレビューAppの「ファイルから挿入」、AndroidやiPhoneの両方ならブラウザで使える結合ツールが手軽です。公式に確認できた方法、紙の書類を1つのPDFにするスキャン機能、よくある失敗をまとめました。
category: gazou-pdf
tags: [PDF, PDF結合, スマホ]
keywords: [PDF 結合 スマホ, PDF 結合 iPhone]
published: 2026-12-01
updated: 2026-12-01
tools: [tojiru/ketsugou/, tojiru/narabekae/]
sources:
  - name: Apple「iPhone ユーザガイド：Add, delete, rotate, move, or crop PDF pages in Preview on iPhone」
    as_of: 2026年12月時点
    url: https://support.apple.com/guide/iphone/add-delete-rotate-move-or-crop-pdf-pages-iphbf4977cff/ios
  - name: Apple「iPhone ユーザガイド：Get started with Preview on iPhone」
    as_of: 2026年12月時点
    url: https://support.apple.com/en-ca/guide/iphone/iph7239ea3b5/ios
  - name: Google ドライブ ヘルプ「Google ドライブでドキュメントをスキャンする（Android）」
    as_of: 2026年12月時点
    url: https://support.google.com/drive/answer/3145835?hl=ja&co=GENIE.Platform%3DAndroid
  - name: Tojiru（PDF ツール）README・「PDF 結合」ページの仕様
    as_of: 2026年12月時点
faq:
  - q: iPhoneに「プレビュー」Appが見当たりません。
    a: プレビューAppは比較的新しいiOSに入っているAppです。見当たらない場合はiOSのバージョンを確認するか、ブラウザで使える結合ツールを使ってください。
  - q: Androidに標準のPDF結合機能はありますか？
    a: 執筆時点で、Androidに標準で入っている結合機能はGoogleの公式ヘルプでは確認できませんでした。機種ごとのアプリによって異なるため、ブラウザの結合ツールを使うのが確実です。
  - q: 結合すると画質は落ちますか？
    a: Tojiruの結合では、ページの中身（文字・図形・画像）をそのまま新しいPDFにコピーするため劣化しません。文字の検索やコピーも元のPDFと同じようにできます。
  - q: パスワード付きのPDFも結合できますか？
    a: Tojiruでは、パスワード付きのPDFは表示と画像化だけに使え、結合の保存には含められません。作成したアプリで保護を外して保存し直してから読み込んでください。
---

スマホで複数の PDF を 1 つにまとめるなら、**iPhone は「プレビュー」App の「ファイルから挿入」**、**iPhone・Android 共通ならブラウザで使える PDF 結合ツール**が手軽です。紙の書類を何枚か撮って 1 つの PDF にしたいだけなら、スキャン機能で最初から複数ページの PDF を作る方法もあります。ここでは公式ヘルプ（2026年12月時点）で確認できた方法を紹介します。

## iPhone：プレビュー App で別の PDF を挿入する

Apple の iPhone ユーザガイドによると、iPhone の「プレビュー」App では PDF にページを追加できます。

1. 1 つ目の PDF をプレビューで開く
2. ページ数の表示をタップしてサムネイルを出す（出ない場合はページを 2 本指でピンチ）
3. サムネイルを長押しして「**ファイルから挿入**」を選ぶ
4. 2 つ目の PDF（または画像）を選ぶ

同じメニューには空白ページの追加や書類のスキャンもあり、サムネイルを長押しして「ページを削除」も選べます。プレビュー App は比較的新しい iOS に入っている App なので、見当たらない場合は iOS のバージョンを確認してください。

> **注意:** ファイル App の長押しメニューから PDF を作る方法を紹介する記事もありますが、Apple の公式ガイドでは執筆時点で手順を確認できなかったため、ここでは扱いません。

## Android：標準機能は機種しだい

Android については、PDF を結合する標準機能を Google の公式ヘルプでは確認できませんでした。メーカー独自のアプリで対応している場合もありますが、機種によって違います。どの機種でも同じ手順でできるのは、Chrome などのブラウザで動く結合ツールを使う方法です。

## 紙の書類なら「スキャン」で最初から 1 つに

紙の書類を撮って提出するなら、結合の前にスキャン機能で複数ページの PDF にしてしまうのが早道です。

| 端末 | 公式に確認できた方法 | ポイント |
|---|---|---|
| Android | Google ドライブ App のカメラアイコン → 撮影 →「＋」で次のページ → 完了 → PDF で保存 | 切り抜き・フィルタ・撮り直しもできる |
| iPhone | プレビュー App の「書類をスキャン」 | 撮ったページが 1 つの PDF にまとまる |
| どちらでも | 撮った写真をブラウザのツールで PDF に変換 | 用紙サイズ（A4 など）をそろえられる |

## 方法の比較

| 方法 | 既存の PDF 同士 | 画像との混在 | 順番の入れ替え |
|---|---|---|---|
| プレビュー App（iPhone） | できる（ファイルから挿入） | できる | ページの移動も可（ガイドに記載） |
| Google ドライブのスキャン（Android） | できない（新しく撮る用） | ― | 撮り直し・削除 |
| ブラウザの結合ツール（Tojiru） | できる | できる | ドラッグで自由に |

## よくある間違い

- **順番を確認せずに保存する**: 提出書類は順番が大事です。保存前にサムネイルで並びを確かめます。
- **写真をそのまま大量に入れる**: スマホの写真は 1 枚数 MB あり、結合した PDF が重くなりがちです。重くなったら [PDF の容量を小さくする方法](article:pdf-yoryo-chiisaku) を参照してください。
- **iPhone の HEIC 写真を混ぜようとする**: ツールによっては HEIC を読み込めません。先に [HEIC を JPG に変換](article:heic-jpg-henkan) しておきます。
- **パスワード付き PDF を結合しようとする**: 保護を外さないと結合できないことが多いです。

## ツールで一発で済ませる方法

**Tojiru の「PDF 結合」** は、iPhone の Safari や Android の Chrome で開き、「ファイルを選ぶ」から PDF をまとめて選ぶだけで使えます。ファイルの順番はドラッグや ↑↓ ボタン、「名前順」で、ページの順番はサムネイルのドラッグで並べ替えられます（スマホではページ右上のつまみを長押ししたまま動かします）。ファイルごとに「1-3,5」のように使うページを指定でき、JPEG・PNG の画像も一緒に 1 つの PDF にまとめられます。ファイルは外部に送信されず、ブラウザの中で処理されます。

::tool tojiru/ketsugou/ PDF を結合する（Tojiru）
::tool tojiru/narabekae/ PDF のページを並べ替える（Tojiru）

保存した PDF は「ファイル」App やダウンロードフォルダに入ります。逆に PDF を分けたいときは [PDF を分割・ページを抜き出す方法](article:pdf-bunkatsu-houhou) をどうぞ。
