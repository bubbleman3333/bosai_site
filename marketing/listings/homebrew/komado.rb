# 自分の tap（bubbleman3333/homebrew-tap）の Casks/komado.rb に置く下書き。
# 署名・公証していないため、本家 homebrew/cask には出せない（README.md 参照）。
cask "komado" do
  version "0.1.1"
  sha256 "【SHA256 を小文字 64 桁で。手順は README.md】"

  url "https://github.com/bubbleman3333/bosai_site/releases/download/komado-v#{version}/Komado-#{version}-mac.dmg",
      verified: "github.com/bubbleman3333/bosai_site/"
  name "Komado"
  desc "A tiny always-on-top Pomodoro timer window with automatic time tracking"
  homepage "https://bubbleman3333.github.io/bosai_site/tools/desktop/"

  livecheck do
    url "https://github.com/bubbleman3333/bosai_site/releases"
    regex(%r{/komado-v?(\d+(?:\.\d+)+)}i)
    strategy :page_match
  end

  depends_on macos: ">= :big_sur"

  app "Komado.app"

  zap trash: [
    "~/Library/Application Support/Komado",
    "~/Library/Preferences/app.komado.desktop.plist",
    "~/Library/Saved Application State/app.komado.desktop.savedState",
  ]

  caveats <<~EOS
    Komado は署名・公証されていません。初回は Finder でアプリを右クリック →「開く」で起動してください。
  EOS
end
