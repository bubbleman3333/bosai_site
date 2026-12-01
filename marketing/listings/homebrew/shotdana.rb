# 自分の tap（bubbleman3333/homebrew-tap）の Casks/shotdana.rb に置く下書き。
# 署名・公証していないため、本家 homebrew/cask には出せない（README.md 参照）。
cask "shotdana" do
  version "0.2.1"
  sha256 "【SHA256 を小文字 64 桁で。手順は README.md】"

  url "https://github.com/bubbleman3333/bosai_site/releases/download/shotdana-v#{version}/Shotdana-#{version}-mac.dmg",
      verified: "github.com/bubbleman3333/bosai_site/"
  name "Shotdana"
  desc "Automatically renames, tags and files your screenshots using on-device OCR"
  homepage "https://bubbleman3333.github.io/bosai_site/tools/desktop/"

  livecheck do
    url "https://github.com/bubbleman3333/bosai_site/releases"
    regex(%r{/shotdana-v?(\d+(?:\.\d+)+)}i)
    strategy :page_match
  end

  depends_on macos: ">= :big_sur"

  app "Shotdana.app"

  zap trash: [
    "~/Library/Application Support/Shotdana",
    "~/Library/Preferences/app.shotdana.desktop.plist",
    "~/Library/Saved Application State/app.shotdana.desktop.savedState",
  ]

  caveats <<~EOS
    Shotdana は署名・公証されていません。初回は Finder でアプリを右クリック →「開く」で起動してください。
  EOS
end
