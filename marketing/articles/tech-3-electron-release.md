---
媒体: Zenn（または Qiita）
タグ案: Electron, GitHubActions, electron-builder, CI/CD, 個人開発
想定読者: Electron アプリを個人で配りたい人
文字数: 約 5,000 字
---

# 個人開発の Electron アプリを、GitHub Actions だけで Windows・Mac・Linux 向けにリリースする（署名なし版の現実的な運用）

個人で作ったデスクトップアプリ（Electron）を 3 本、GitHub Releases で配っています。
コード署名の証明書はまだ買っていない段階で、**「package.json の version を上げて main に入れたら、3 OS のインストーラーがリリースに並ぶ」** ところまでを GitHub Actions だけで自動化しました。

この記事では、そのワークフローと、1 つのリポジトリに複数アプリを置くときの工夫、署名なしで配るときに利用者向けに書いておくべきことをまとめます。

## 全体像

```
apps/
  app-a/  (Electron + electron-builder)
  app-b/
  app-c/
.github/workflows/
  app-a-release.yml
  app-b-release.yml
  app-c-release.yml
```

- アプリごとにワークフローを 1 本。`paths` で **そのアプリのディレクトリが変わったときだけ** 動く
- ビルドは OS ごとのランナー（macos / windows / ubuntu）の matrix
- リリースのタグは `<アプリ名>-v<version>`（例: `app-a-v0.2.0`）。1 つのリポジトリに複数アプリがあってもタグがぶつからない
- **同じ version のリリースがすでにあれば、ビルドだけして上書きしない**（冪等）

## electron-builder の設定

`package.json` の `build` に OS ごとのターゲットと、配布ファイル名を決めておきます。ファイル名を固定しておくと、ダウンロードページやパッケージマネージャーのマニフェストから参照しやすくなります。

```json
{
  "build": {
    "appId": "app.example.desktop",
    "productName": "AppA",
    "directories": { "output": "release", "buildResources": "build" },
    "mac": {
      "category": "public.app-category.productivity",
      "target": [{ "target": "dmg", "arch": ["universal"] }],
      "extendInfo": { "LSUIElement": true }
    },
    "win": { "target": [{ "target": "nsis", "arch": ["x64"] }] },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "artifactName": "AppA-Setup-${version}.${ext}"
    },
    "dmg": { "artifactName": "AppA-${version}-mac.${ext}" },
    "linux": { "target": "AppImage", "artifactName": "AppA-${version}.${ext}" },
    "publish": null
  },
  "scripts": {
    "dist:mac": "electron-builder --mac --publish never",
    "dist:win": "electron-builder --win --publish never",
    "dist:linux": "electron-builder --linux AppImage --publish never"
  }
}
```

- Mac は `universal`（Intel と Apple シリコンの両方）。ファイルは大きくなりますが、利用者に CPU を選ばせずに済みます。
- `LSUIElement: true` は、メニューバー（トレイ）常駐型のアプリで Dock にアイコンを出さない設定です。
- **`--publish never`** にして、electron-builder 自身にはアップロードさせません。リリースは後段のジョブでまとめて作ります（3 OS の成果物を 1 つのリリースに集めるため）。

## ワークフロー

```yaml
name: app-a-release

on:
  push:
    branches: [main]
    paths: ["apps/app-a/**", ".github/workflows/app-a-release.yml"]
    tags: ["app-a-v*"]
  workflow_dispatch:

permissions:
  contents: write

defaults:
  run:
    working-directory: apps/app-a

jobs:
  build:
    strategy:
      fail-fast: false
      matrix:
        include:
          - { os: macos-latest,   script: "dist:mac" }
          - { os: windows-latest, script: "dist:win" }
          - { os: ubuntu-latest,  script: "dist:linux" }
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "22"
          cache: npm
          cache-dependency-path: apps/app-a/package-lock.json
      - run: npm ci
      - run: npm test
      - name: 画面テスト（Linux のみ）
        if: runner.os == 'Linux'
        run: xvfb-run -a npm run e2e
      - name: インストーラーを作る（署名なし）
        run: npm run ${{ matrix.script }}
        env:
          CSC_IDENTITY_AUTO_DISCOVERY: "false"
      - uses: actions/upload-artifact@v4
        with:
          name: app-a-${{ matrix.os }}
          path: |
            apps/app-a/release/*.dmg
            apps/app-a/release/*.exe
            apps/app-a/release/*.AppImage
          if-no-files-found: error

  release:
    needs: build
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: バージョンを決める
        id: v
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          v=$(node -p "require('./apps/app-a/package.json').version")
          echo "tag=app-a-v$v" >> "$GITHUB_OUTPUT"
          if gh release view "app-a-v$v" >/dev/null 2>&1; then
            echo "exists=true" >> "$GITHUB_OUTPUT"
          else
            echo "exists=false" >> "$GITHUB_OUTPUT"
          fi
      - uses: actions/download-artifact@v4
        if: steps.v.outputs.exists == 'false'
        with:
          path: dist
          merge-multiple: true
      - uses: softprops/action-gh-release@v2
        if: steps.v.outputs.exists == 'false'
        with:
          tag_name: ${{ steps.v.outputs.tag }}
          target_commitish: ${{ github.sha }}
          name: AppA ${{ steps.v.outputs.tag }}
          files: dist/*
          body: |
            - Windows: `AppA-Setup-*.exe`（「Windows によって PC が保護されました」と出たら「詳細情報」→「実行」）
            - Mac: `AppA-*-mac.dmg`（初回は Finder でアプリを右クリック →「開く」）
            - Linux: `*.AppImage`
            現在は署名なしの試作版です。
```

### ポイント

**1. version は package.json が唯一の正**
タグを手で打つ運用だと、package.json と食い違う事故が起きます。リリースジョブで `node -p "require(...).version"` を読んでタグ名を決めるので、**version を上げてマージするだけ**でリリースされます。

**2. 冪等にする（同じ version なら何もしない）**
`paths` で絞っていても、README を直しただけでワークフローは動きます。`gh release view` で同じタグのリリースがあるかを確かめ、あればアップロードをスキップします。ビルドとテストは毎回走るので、「マージ前の確認」としても機能します。

**3. `fail-fast: false`**
Mac のビルドだけ落ちたときに、Windows と Linux の成果物まで捨てないためです。ただしリリースジョブは `needs: build` なので、1 つでも落ちればリリースは作られません（中途半端なリリースを出さない）。

**4. `CSC_IDENTITY_AUTO_DISCOVERY: "false"`**
証明書がない状態で electron-builder が Mac のキーチェーンを探しに行って失敗するのを止めます。署名を導入したら、ここを外して証明書を Secrets から渡します。

**5. `merge-multiple: true`**
3 つのランナーの成果物を 1 つのディレクトリに集めて、1 つのリリースに全部添付します。

**6. Linux だけ xvfb で E2E**
Playwright の Electron サポートで実アプリを起動するテストを、画面のない Linux ランナーでは `xvfb-run` で動かしています。3 OS 全部で E2E を回すと時間がかかるので、OS 依存の部分は単体テストでモックしています。

## 署名なしで配るときに書いておくこと

署名なしの実行ファイルは、OS が警告を出します。**警告が出ることと、その開き方を先に書いておく**のが、問い合わせを減らす一番の方法でした。

| OS | 出る警告 | 開き方（リリース本文とダウンロードページに書く） |
|---|---|---|
| Windows | 「Windows によって PC が保護されました」（SmartScreen） | 「詳細情報」→「実行」 |
| Mac | 「開発元を確認できないため開けません」 | Finder でアプリを右クリック →「開く」（macOS のバージョンによっては「システム設定 → プライバシーとセキュリティ」から許可） |
| Linux | なし（実行権限が必要） | `chmod +x *.AppImage` |

あわせて、

- **アプリが外部と通信するかどうか** を README とダウンロードページに明記する（例: 「データはパソコンの中だけに保存。通信するのはライセンス確認のときだけ」）
- ソースが公開されているなら、そのリンクを置く

と、「署名なし＝怪しい」という印象をかなり和らげられます。

## 次の一手（署名・ストア・パッケージマネージャー）

- **Windows**: Microsoft Store に MSIX（electron-builder の `appx` ターゲット）で出すと、ストアが署名するので SmartScreen の警告が出ません。個人の開発者登録は無料です。winget にも、GitHub Releases の URL と SHA256 を書いたマニフェストで登録できます。
- **Mac**: Apple Developer Program に入って署名と公証（notarization）をする。electron-builder の `mac.notarize` で CI に組み込めます。
- **SHA256**: リリースに `SHA256SUMS.txt` を添付しておくと、パッケージマネージャーのマニフェスト更新や、利用者による検証が楽になります。

```yaml
      - name: SHA256 を添付
        run: (cd dist && sha256sum * > SHA256SUMS.txt)
```

## まとめ

- アプリごとのワークフロー＋`paths`＋`<アプリ名>-v<version>` のタグで、1 リポジトリに複数アプリを置ける
- version は package.json だけで決め、同じ version なら上書きしない
- electron-builder は `--publish never` にして、リリースは後段でまとめて作る
- 署名なしの間は、警告と開き方・通信の有無を正直に書く

---

このワークフローで配っているアプリです（Windows・Mac・Linux、無料で使えます）。

- Hikidashi — クリップボード履歴と定型文
- Shotdana — スクリーンショットの自動整理（OCR はローカル）
- Komado — 画面の隅の小窓で使う集中タイマーと作業記録

https://bubbleman3333.github.io/bosai_site/tools/desktop/
