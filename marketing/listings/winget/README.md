# winget（Windows パッケージマネージャー）への登録手順

登録されると、利用者は次のコマンドでインストール・更新できるようになります。

```powershell
winget install Bubbleman3333.Hikidashi
winget install Bubbleman3333.Shotdana
winget install Bubbleman3333.Komado
```

マニフェストの下書きは `manifests/b/Bubbleman3333/<アプリ>/<版>/` にあります（winget-pkgs リポジトリと同じ置き場所・ファイル名）。
**`【SHA256 …】` と `【リリース日 …】` だけを埋めれば** 提出できる形にしています。

| アプリ | 版 | インストーラー |
|---|---|---|
| Hikidashi | 0.2.1 | https://github.com/bubbleman3333/bosai_site/releases/download/hikidashi-v0.2.1/Hikidashi-Setup-0.2.1.exe |
| Shotdana | 0.2.1 | https://github.com/bubbleman3333/bosai_site/releases/download/shotdana-v0.2.1/Shotdana-Setup-0.2.1.exe |
| Komado | 0.1.1 | https://github.com/bubbleman3333/bosai_site/releases/download/komado-v0.1.1/Komado-Setup-0.1.1.exe |

## 1. SHA256 を調べる（どれか 1 つの方法で）

**A. Windows の PowerShell（いちばん簡単）**
```powershell
Invoke-WebRequest -Uri "https://github.com/bubbleman3333/bosai_site/releases/download/hikidashi-v0.2.1/Hikidashi-Setup-0.2.1.exe" -OutFile Hikidashi-Setup.exe
(Get-FileHash Hikidashi-Setup.exe -Algorithm SHA256).Hash
```
表示された 64 桁（大文字）を `InstallerSha256:` に貼ります。

**B. wingetcreate を使う（SHA256 の計算とマニフェストの作成を自動でやってくれる）**
```powershell
winget install Microsoft.WingetCreate
wingetcreate new https://github.com/bubbleman3333/bosai_site/releases/download/hikidashi-v0.2.1/Hikidashi-Setup-0.2.1.exe
```
質問に答えるとマニフェストができます。説明文などはこのフォルダの YAML からコピーしてください。

**C. Mac / Linux**
```bash
curl -sL "<インストーラーの URL>" | shasum -a 256   # Linux は sha256sum
```
小文字で出るので、winget には大文字に直して貼ります（大文字・小文字どちらでも通りますが、winget-pkgs の慣例は大文字）。

> リリースのワークフローに `sha256sum` を足して `SHA256SUMS.txt` を添付するようにすれば、次回からこの手順は要りません（`marketing/README.md` の「ビルド設定の変更案」）。

## 2. 手元で確かめる（Windows）

```powershell
winget settings --enable LocalManifestFiles     # 管理者の PowerShell で 1 回だけ
winget validate --manifest .\manifests\b\Bubbleman3333\Hikidashi\0.2.1\
winget install  --manifest .\manifests\b\Bubbleman3333\Hikidashi\0.2.1\
```

インストールの途中で SmartScreen の警告が出ることがあります（署名なしのため）。winget のレビューでも自動テスト（サンドボックスでのインストール）が走るので、ここで通ることを確かめておきます。

## 3. winget-pkgs に PR を出す

1. https://github.com/microsoft/winget-pkgs を fork
2. fork に `manifests/b/Bubbleman3333/Hikidashi/0.2.1/` の 4 ファイルを追加（1 アプリ 1 PR が原則）
3. PR を作る。テンプレートのチェック項目に答える（「CLA に同意」など）
4. 自動の検証（`Azure Pipelines`）が通るのを待つ。指摘があれば直して push
5. モデレーターが承認すると、数時間〜数日で `winget install` できるようになる

`wingetcreate submit` を使えば、fork・ブランチ・PR 作成までコマンド 1 つでできます（GitHub のトークンが必要）。

## 4. 版を上げるとき

```powershell
wingetcreate update Bubbleman3333.Hikidashi --version 0.2.2 --urls "https://github.com/bubbleman3333/bosai_site/releases/download/hikidashi-v0.2.2/Hikidashi-Setup-0.2.2.exe" --submit
```

自動化するなら、リリースのワークフローの最後に `vedantmgoyal9/winget-releaser` アクションを足すと、リリースのたびに PR が自動で作られます（winget-pkgs の fork と、`public_repo` 権限の PAT を Secrets に入れる必要あり）。

## 注意

- `InstallerType: nullsoft` は electron-builder の NSIS インストーラーのこと。サイレントインストール（`/S`）に対応しています。
- `Scope: user` は、今の設定（`perMachine` 未指定）でユーザー単位にインストールされるため。
- 署名なしのインストーラーも winget には登録できますが、モデレーターの判断や SmartScreen の評判によっては時間がかかることがあります。
- `License:` は、配布条件を README などで明記したらそれに合わせて直してください（今の package.json は `UNLICENSED`）。
