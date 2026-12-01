# 自分の tap（bubbleman3333/homebrew-tap）の Casks/hikidashi.rb に置く下書き。
# 署名・公証していないため、本家 homebrew/cask には出せない（README.md 参照）。
cask "hikidashi" do
  version "0.2.1"
  sha256 "【SHA256 を小文字 64 桁で。手順は README.md】"

  url "https://github.com/bubbleman3333/bosai_site/releases/download/hikidashi-v#{version}/Hikidashi-#{version}-mac.dmg",
      verified: "github.com/bubbleman3333/bosai_site/"
  name "Hikidashi"
  desc "Clipboard history and text snippets with variables, opened with Ctrl+Shift+V"
  homepage "https://bubbleman3333.github.io/bosai_site/tools/desktop/"

  livecheck do
    url "https://github.com/bubbleman3333/bosai_site/releases"
    regex(%r{/hikidashi-v?(\d+(?:\.\d+)+)}i)
    strategy :page_match
  end

  depends_on macos: ">= :big_sur"

  app "Hikidashi.app"

  zap trash: [
    "~/Library/Application Support/Hikidashi",
    "~/Library/Preferences/app.hikidashi.desktop.plist",
    "~/Library/Saved Application State/app.hikidashi.desktop.savedState",
  ]

  caveats <<~EOS
    Hikidashi は署名・公証されていません。初回は Finder でアプリを右クリック →「開く」で起動してください。
  EOS
end
