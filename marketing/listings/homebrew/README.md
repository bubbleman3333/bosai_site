# Homebrew cask（Mac）の下書き

## 本家（homebrew/cask）には今は出せない

Homebrew は、**署名・公証（notarization）されていないアプリの cask を受け付けない／順次削除する方針** を 2025 年に発表しています。Hikidashi・Shotdana・Komado は署名なしなので、**自分の tap** で配るのが現実的です。
Apple Developer Program に入って署名・公証をしたら、本家への登録を検討してください。

## 自分の tap で配る手順

1. GitHub に公開リポジトリ `bubbleman3333/homebrew-tap` を作る（名前は `homebrew-` で始める決まり）
2. このフォルダの `hikidashi.rb` `shotdana.rb` `komado.rb` を、そのリポジトリの `Casks/` に置く
3. 各ファイルの `sha256` を埋める（下記）
4. 利用者はこう入れる:

```bash
brew tap bubbleman3333/tap
brew install --cask hikidashi
```

## SHA256 の調べ方

```bash
curl -sL "https://github.com/bubbleman3333/bosai_site/releases/download/hikidashi-v0.2.1/Hikidashi-0.2.1-mac.dmg" | shasum -a 256
```

出てきた 64 桁（小文字）を `sha256 "…"` に貼ります。版を上げたら `version` と `sha256` の 2 行を直すだけです（URL は `#{version}` で組み立てています）。

## 手元で確かめる

```bash
brew install --cask ./hikidashi.rb
brew audit --cask --strict hikidashi    # tap に置いたあと
brew uninstall --cask --zap hikidashi   # 後片付け（設定も消える）
```

## 中身について

- `depends_on macos: ">= :big_sur"`: Electron 33 の動作環境（macOS 11 以降）に合わせています。
- `zap`: アンインストール時に `--zap` を付けたときだけ消す設定・データの場所（Electron の既定の保存先）。
- `caveats`: 署名なしのため、初回は右クリック →「開く」が必要なことを表示します。
- Gatekeeper の隔離属性を外すオプション（`--no-quarantine`）を勧める書き方は、利用者の安全のためにしていません。
