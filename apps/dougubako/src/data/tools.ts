/**
 * ツールの一覧（ハブのデータの本体）。ビルド時の静的ページ生成と、ブラウザの検索の両方が読む。
 *
 * - id は apps/<id>/ のディレクトリ名で、公開 URL は <アプリのルート>/<id>/。
 * - landings は各アプリの「用途別ランディングページ」。path は各アプリの site.ts（LANDINGS）などと同じ値。
 *   tests/catalog.test.ts が各アプリのソースを読んで、ここにあるパスが実在するか・漏れがないかを確かめる。
 * - 新しいツールを足すときは、ここに 1 件足すだけで一覧・カテゴリ・検索・sitemap・構造化データに反映される。
 */
import type { CategoryId } from './categories.ts';

export type Landing = {
  /** アプリ内の相対パス（末尾スラッシュあり） */
  path: string;
  name: string;
  /** 検索用の言いかえ（名前に入っていない語） */
  keywords: string[];
};

export type DesktopInfo = {
  /** GitHub Releases のタグの頭（<tag>-v<版>）と、配布ファイル名の頭 */
  tag: string;
  file: string;
  /** apps/<pkg>/package.json が読めないときの版 */
  version: string;
  features: string[];
};

export type Tool = {
  id: string;
  /** 英字の名前（ブランド） */
  name: string;
  /** よみ */
  kana: string;
  /** 一言でいうと何か（カードの見出しに使う） */
  label: string;
  description: string;
  kind: 'web' | 'desktop' | 'extension';
  status: 'live' | 'soon';
  /** 先頭がメインのカテゴリ */
  categories: CategoryId[];
  keywords: string[];
  landings: Landing[];
  /** 公開日時（新着の並び順） */
  since: string;
  desktop?: DesktopInfo;
};

export const TOOLS: Tool[] = [
  {
    id: 'mojikazoe',
    name: 'Mojikazoe',
    kana: 'もじかぞえ',
    label: '文字数カウント＆文章チェック',
    description: '文字数・原稿用紙の枚数・SNS の残り文字数をリアルタイムで数え、ら抜き言葉や長すぎる文もチェック。',
    kind: 'web',
    status: 'live',
    categories: ['bunsho'],
    keywords: ['文字数', '文字カウント', '字数', '校正', '推敲', 'カウンター', 'もじすう'],
    landings: [
      { path: 'x-moji-count/', name: 'X（旧Twitter）の文字数カウント', keywords: ['ツイッター', 'Twitter', 'ポスト', '140字', '280'] },
      { path: 'genkou-youshi/', name: '原稿用紙の枚数換算', keywords: ['400字詰め', '作文', '読書感想文', '小論文'] },
      { path: 'es-moji-count/', name: 'ES・志望動機の文字数カウント', keywords: ['エントリーシート', '就活', '自己PR', '400字'] },
      { path: 'report-moji-count/', name: 'レポート・小論文の文字数カウント', keywords: ['大学', '論文', '課題', '2000字'] },
      { path: 'instagram-moji-count/', name: 'Instagram の文字数カウント', keywords: ['インスタ', 'キャプション', 'ハッシュタグ', 'プロフィール'] },
      { path: 'youtube-moji-count/', name: 'YouTube タイトル・説明欄の文字数', keywords: ['ユーチューブ', '動画', '概要欄'] },
      { path: 'meta-description/', name: 'SEO タイトル・メタディスクリプションの文字数', keywords: ['SEO', 'ブログ', 'title', '検索結果'] },
      { path: 'bunsho-check/', name: '文章チェック（ら抜き・重複表現）', keywords: ['校正', '誤字', 'ら抜き言葉', '文体', 'です・ます'] },
      { path: 'byte-count/', name: 'バイト数カウント', keywords: ['UTF-8', 'Shift_JIS', '全角', '半角', 'バイト'] },
    ],
    since: '2026-12-01T03:36:32Z',
  },
  {
    id: 'hizuke',
    name: 'Hizuke',
    kana: 'ひづけ',
    label: '日付・年齢・和暦の計算',
    description: '日数計算、何日後、土日祝を除く営業日、締め切り、年齢・学年、和暦⇔西暦、時間計算をひとつに。',
    kind: 'web',
    status: 'live',
    categories: ['keisan', 'kurashi'],
    keywords: ['日付', '日数', 'カレンダー', '何日', '曜日', '日にち'],
    landings: [
      { path: 'nissu/', name: '日数計算', keywords: ['何日間', '期間', '日付から日付', '経過日数'] },
      { path: 'nanichigo/', name: '何日後・何日前', keywords: ['100日後', '1週間後', '3か月後', '日付'] },
      { path: 'eigyoubi/', name: '営業日計算', keywords: ['土日祝', '営業日後', '平日', '稼働日'] },
      { path: 'kigen/', name: '期限・締め切りの計算', keywords: ['締切', 'デッドライン', '以内', '月末', '支払期日'] },
      { path: 'nenrei/', name: '年齢計算', keywords: ['満年齢', '数え年', '生年月日', '干支', '星座', '何歳'] },
      { path: 'gakunen/', name: '学年早見表・早生まれ', keywords: ['入学', '卒業', '小学校', '早生まれ'] },
      { path: 'wareki/', name: '和暦⇔西暦変換', keywords: ['令和', '平成', '昭和', '元号', '年号', '西暦'] },
      { path: 'jikan/', name: '時間計算', keywords: ['勤務時間', '時給', '残業', '深夜', '時刻', '分'] },
      { path: 'shukujitsu/', name: '祝日カレンダー', keywords: ['祝日', '休日', '連休', '振替休日', 'ゴールデンウィーク'] },
      { path: 'nenrei-hayamihyou/', name: '年齢早見表', keywords: ['生まれ年', '還暦', '長寿祝い', '干支'] },
      { path: 'wareki-hayamihyou/', name: '和暦早見表', keywords: ['明治', '大正', '昭和', '平成', '令和', '対応表'] },
    ],
    since: '2026-12-01T04:09:23Z',
  },
  {
    id: 'sanyo',
    name: 'Sanyo',
    kana: 'さんよう',
    label: 'お金の計算まとめ',
    description: '消費税・割引・給与の手取り・ローン返済・積立・時給換算・日割り・％・割り勘をひとつに。',
    kind: 'web',
    status: 'live',
    categories: ['okane', 'keisan'],
    keywords: ['お金', '計算', '電卓', '金額'],
    landings: [
      { path: 'shohizei/', name: '消費税の計算', keywords: ['税込', '税抜', '10%', '8%', '軽減税率', '内税', '外税'] },
      { path: 'zeikomi-zeinuki/', name: '税込・税抜の計算', keywords: ['税込み', '税抜き', '逆算', '本体価格', '消費税'] },
      { path: 'invoice/', name: 'インボイス・税率混在の計算', keywords: ['適格請求書', '端数処理', '8%と10%', '消費税'] },
      { path: 'waribiki/', name: '割引・値引きの計算', keywords: ['％オフ', '割引率', 'セール', 'ポイント還元', '何割引'] },
      { path: 'waribiki-gyakusan/', name: '元値（定価）の逆算', keywords: ['定価', '割引前', '逆算'] },
      { path: 'tedori/', name: '給与の手取り計算', keywords: ['年収', '月収', '社会保険料', '所得税', '住民税', '給料'] },
      { path: 'loan/', name: 'ローン返済シミュレーション', keywords: ['住宅ローン', '返済額', '元利均等', '元金均等', '金利'] },
      { path: 'kuriage-hensai/', name: '繰上げ返済の計算', keywords: ['住宅ローン', '期間短縮', '返済額軽減', '利息'] },
      { path: 'kariire-kanougaku/', name: '借入可能額の計算', keywords: ['住宅ローン', '年収', '返済負担率', 'いくら借りられる'] },
      { path: 'tsumitate/', name: '積立・複利の計算', keywords: ['NISA', '投資', '複利', '運用', '資産'] },
      { path: 'mokuhyo-tsumitate/', name: '目標額からの積立額の逆算', keywords: ['貯金', '老後資金', '教育資金', '毎月いくら'] },
      { path: 'jikyu-gesshu/', name: '時給・月給・年収の換算', keywords: ['時給', '月給', '年収', 'パート', 'アルバイト', '給料'] },
      { path: 'hiwari/', name: '日割り計算', keywords: ['家賃', '日割り', '月額', '退去', '入居'] },
      { path: 'percent/', name: '％（パーセント）の計算', keywords: ['パーセント', '割合', '増減率', '前年比', '何％'] },
      { path: 'tanka-hikaku/', name: '単価比較', keywords: ['お得', 'グラム単価', '1個あたり', '買い物'] },
      { path: 'warikan/', name: '割り勘の計算', keywords: ['わりかん', '飲み会', '幹事', '傾斜'] },
    ],
    since: '2026-12-01T04:36:37Z',
  },
  {
    id: 'chijimi',
    name: 'Chijimi',
    kana: 'ちぢみ',
    label: '画像の圧縮・変換',
    description: '画像の圧縮・リサイズ・JPG/PNG/WebP/HEIC 変換・EXIF 削除をブラウザだけで。画像は外部に送信しません。',
    kind: 'web',
    status: 'live',
    categories: ['gazou-pdf'],
    keywords: ['画像', '写真', '圧縮', '軽量化', '縮小', 'ファイルサイズ', '容量', 'JPEG'],
    landings: [
      { path: 'asshuku/', name: '画像圧縮', keywords: ['容量を小さく', '軽く', 'JPG', 'PNG', 'ファイルサイズ'] },
      { path: 'resize/', name: '画像リサイズ', keywords: ['サイズ変更', '縮小', '拡大', 'ピクセル', '一括'] },
      { path: 'jpg-png/', name: 'JPG・PNG 変換', keywords: ['JPEG', '拡張子', '形式変換', '透過'] },
      { path: 'webp/', name: 'WebP 変換', keywords: ['ウェッピー', '形式変換', 'サイト高速化'] },
      { path: 'heic-jpg/', name: 'HEIC を JPG に変換', keywords: ['iPhone', 'HEIF', '写真', '開けない'] },
      { path: '200kb/', name: '画像を 200KB 以下にする', keywords: ['100KB', '1MB', '容量指定', '応募', '申請'] },
      { path: 'mercari/', name: 'メルカリの画像サイズ', keywords: ['フリマ', 'ラクマ', '出品', '正方形'] },
      { path: 'shomei-shashin/', name: '証明写真のサイズ変更', keywords: ['履歴書', 'パスポート', 'マイナンバー', '3×4'] },
      { path: 'exif-sakujo/', name: 'EXIF・位置情報の削除', keywords: ['GPS', 'プライバシー', '撮影場所', 'メタデータ'] },
      { path: 'sns-size/', name: 'SNS の画像サイズ', keywords: ['Instagram', 'インスタ', 'X', 'YouTube', 'サムネイル', 'ヘッダー'] },
      { path: 'blog-gazou/', name: 'ブログ画像の軽量化', keywords: ['WordPress', 'note', 'アイキャッチ', 'OGP'] },
    ],
    since: '2026-12-01T05:06:43Z',
  },
  {
    id: 'qrin',
    name: 'Qrin',
    kana: 'きゅーりん',
    label: 'QR コードの作成・読み取り',
    description: 'URL・Wi-Fi・名刺・LINE・地図の QR コードを作成。ロゴ入り・一括作成・印刷用 PDF、画像からの読み取りにも。',
    kind: 'web',
    status: 'live',
    categories: ['gazou-pdf', 'shigoto'],
    keywords: ['QR', 'QRコード', 'キューアール', 'バーコード', '二次元コード'],
    landings: [
      { path: 'url/', name: 'URL の QR コード作成', keywords: ['ホームページ', 'リンク', 'フォーム', 'アンケート'] },
      { path: 'wifi/', name: 'Wi-Fi の QR コード作成', keywords: ['WiFi', 'ワイファイ', 'パスワード', 'ゲスト', 'SSID'] },
      { path: 'meishi/', name: '名刺の QR コード（連絡先）', keywords: ['vCard', '連絡先', '電話番号', 'メールアドレス'] },
      { path: 'line/', name: 'LINE の QR コード作成', keywords: ['ライン', '友だち追加', '公式アカウント'] },
      { path: 'sns/', name: 'SNS の QR コード作成', keywords: ['Instagram', 'インスタ', 'X', 'TikTok', 'YouTube'] },
      { path: 'yomitori/', name: 'QR コードの読み取り', keywords: ['読み込み', 'スキャン', 'スクショ', 'カメラ', 'パソコン'] },
      { path: 'logo-iri/', name: 'ロゴ入り QR コード作成', keywords: ['デザイン', '色', 'おしゃれ', '画像入り'] },
      { path: 'ikkatsu/', name: 'QR コードの一括作成', keywords: ['CSV', 'Excel', 'まとめて', '大量'] },
      { path: 'insatsu/', name: '印刷用 QR コード作成', keywords: ['チラシ', 'ポスター', 'PDF', 'A4', 'dpi'] },
      { path: 'event/', name: 'イベント・予定の QR コード', keywords: ['カレンダー', 'セミナー', '日時'] },
      { path: 'chizu/', name: '地図・場所の QR コード', keywords: ['Google マップ', '住所', '案内'] },
    ],
    since: '2026-12-01T05:20:11Z',
  },
  {
    id: 'tojiru',
    name: 'Tojiru',
    kana: 'とじる',
    label: 'PDF の結合・分割',
    description: 'PDF の結合・分割・ページ削除・回転・並べ替え、画像⇔PDF の変換、ページ番号や透かしもブラウザだけで。ファイルは外部に送信しません。',
    kind: 'web',
    status: 'live',
    categories: ['gazou-pdf', 'shigoto'],
    keywords: ['PDF', 'ピーディーエフ', '結合', '分割', 'まとめる', 'ページ', '抽出', '編集'],
    landings: [
      { path: 'ketsugou/', name: 'PDF 結合', keywords: ['まとめる', '1つにする', '合体', 'マージ'] },
      { path: 'bunkatsu/', name: 'PDF 分割', keywords: ['分ける', 'バラす', '切り出し'] },
      { path: 'page-sakujo/', name: 'PDF ページ削除', keywords: ['消す', '不要なページ'] },
      { path: 'kaiten/', name: 'PDF 回転', keywords: ['向き', '横向き', '縦向き'] },
      { path: 'narabekae/', name: 'PDF 並べ替え', keywords: ['順番', 'ページの順序', '入れ替え'] },
      { path: 'chuushutsu/', name: 'PDF ページ抽出', keywords: ['取り出す', '一部だけ'] },
      { path: 'gazou-pdf/', name: '画像を PDF に変換', keywords: ['JPG', 'PNG', '写真', 'スキャン'] },
      { path: 'pdf-gazou/', name: 'PDF を画像に変換', keywords: ['JPG', 'PNG', '画像化'] },
      { path: 'page-bangou/', name: 'PDF ページ番号', keywords: ['ノンブル', '番号を振る'] },
      { path: 'sukashi/', name: 'PDF 透かし', keywords: ['ウォーターマーク', '社外秘', 'コピー禁止'] },
      { path: 'keiryouka/', name: 'PDF 軽量化', keywords: ['圧縮', '容量を小さく', 'ファイルサイズ'] },
    ],
    since: '2026-12-01T05:44:07Z',
  },
  {
    id: 'freelance-docs',
    name: 'フリーランス取引書類キット',
    kana: 'ふりーらんすとりひきしょるいきっと',
    label: '請求書・見積書の作成',
    description: '見積書・請求書（インボイス対応）・領収書・納品書・契約書を無料で作成して PDF に。源泉徴収も自動計算。',
    kind: 'web',
    status: 'live',
    categories: ['shigoto', 'okane'],
    keywords: ['請求書', '見積書', '領収書', 'テンプレート', 'PDF', 'フリーランス', '個人事業主', 'インボイス'],
    landings: [
      { path: 'mitsumorisho/', name: '見積書の作成', keywords: ['見積もり', 'テンプレート', 'PDF'] },
      { path: 'seikyusho/', name: '請求書の作成', keywords: ['請求', 'テンプレート', 'PDF', '支払期日'] },
      { path: 'invoice-seikyusho/', name: '適格請求書（インボイス）の作成', keywords: ['インボイス', '登録番号', '消費税'] },
      { path: 'ryoshusho/', name: '領収書の作成', keywords: ['レシート', '収入印紙', 'PDF'] },
      { path: 'nohinsho/', name: '納品書の作成', keywords: ['納品', 'PDF'] },
      { path: 'hacchusho/', name: '発注書の作成', keywords: ['注文書', '発注', 'PDF'] },
      { path: 'gyomu-itaku-keiyakusho/', name: '業務委託契約書のひな形', keywords: ['契約書', 'テンプレート', '雛形'] },
      { path: 'torihiki-joken-meijisho/', name: '取引条件明示書（フリーランス法）', keywords: ['フリーランス新法', '明示事項'] },
      { path: 'gensen-keisan/', name: '源泉徴収税額の計算', keywords: ['源泉', '10.21%', '報酬', '手取り', '原稿料'] },
    ],
    since: '2026-12-01T02:07:43Z',
  },
  {
    id: 'inbound-signs',
    name: '多言語掲示物メーカー',
    kana: 'たげんごけいじぶつめーかー',
    label: '多言語の貼り紙・アレルギー表示',
    description: '「土足厳禁」「現金のみ」などの貼り紙と、アレルゲン表示付きメニューを 7 言語で作成。飲食店・宿・小売店向け。',
    kind: 'web',
    status: 'live',
    categories: ['shigoto', 'bunsho'],
    keywords: ['多言語', '英語', '中国語', '韓国語', 'インバウンド', '貼り紙', '張り紙', 'ポスター', 'アレルギー', 'メニュー', '翻訳', '外国人'],
    landings: [],
    since: '2026-12-01T02:07:43Z',
  },
  {
    id: 'hakaru',
    name: 'Hakaru',
    kana: 'はかる',
    label: '単位・サイズの換算',
    description: '坪・畳・平米、インチ・cm、ポンド・kg、華氏・摂氏、大さじ・カップのグラム、靴・服・指輪のサイズを双方向に換算。',
    kind: 'web',
    status: 'live',
    categories: ['keisan', 'kurashi'],
    keywords: ['単位', '換算', '変換', '坪', '平米', '畳', 'インチ', 'センチ', 'フィート', 'ポンド', 'キロ', '華氏', '摂氏', '大さじ', 'カップ', 'グラム', '靴', 'サイズ', '指輪'],
    landings: [
      { path: 'tsubo-heibei/', name: '坪と平米の換算', keywords: [] },
      { path: 'jo-heibei/', name: '畳と平米の換算', keywords: [] },
      { path: 'tsubo-tanka/', name: '坪単価と平米単価の換算', keywords: [] },
      { path: 'inch-cm/', name: 'インチと cm の換算', keywords: [] },
      { path: 'feet-cm/', name: 'フィートと cm の換算', keywords: [] },
      { path: 'mile-km/', name: 'マイルと km の換算', keywords: [] },
      { path: 'pound-kg/', name: 'ポンドと kg の換算', keywords: [] },
      { path: 'ounce-gram/', name: 'オンスとグラムの換算', keywords: [] },
      { path: 'kashi-sesshi/', name: '華氏と摂氏の換算', keywords: [] },
      { path: 'oosaji-gram/', name: '大さじ・小さじの重さ（グラム）', keywords: [] },
      { path: 'cup-ml/', name: 'カップと mL の換算', keywords: [] },
      { path: 'kutsu-size/', name: '靴のサイズ換算', keywords: [] },
      { path: 'fuku-size/', name: '服のサイズ換算（海外）', keywords: [] },
      { path: 'ring-size/', name: '指輪のサイズ換算', keywords: [] },
      { path: 'gb-mb/', name: 'GB・MB・KB の換算', keywords: [] },
      { path: 'nenpi/', name: '燃費の換算（km/L ⇔ mpg）', keywords: [] },
    ],
    since: '2026-12-01T12:50:00Z',
  },
  {
    id: 'kujibiki',
    name: 'Kujibiki',
    kana: 'くじびき',
    label: '抽選・ルーレット・チーム分け',
    description: 'ルーレット・抽選・チーム分け・あみだくじ・順番決め・席替え・ビンゴを無料で。公平な乱数と抽選の記録つき。',
    kind: 'web',
    status: 'live',
    categories: ['kurashi', 'shigoto'],
    keywords: ['抽選', 'ルーレット', 'くじ引き', 'くじびき', 'チーム分け', 'グループ分け', 'あみだくじ', '順番', '席替え', 'ビンゴ', 'サイコロ', 'ランダム'],
    landings: [
      { path: 'roulette/', name: 'ルーレット作成', keywords: [] },
      { path: 'chusen/', name: '抽選ツール', keywords: [] },
      { path: 'team-wake/', name: 'チーム分けツール', keywords: [] },
      { path: 'amidakuji/', name: 'あみだくじ作成', keywords: [] },
      { path: 'junban/', name: '順番決め', keywords: [] },
      { path: 'sekigae/', name: '席替えツール', keywords: [] },
      { path: 'bingo-ni-tsukau/', name: 'ビンゴに使う', keywords: [] },
      { path: 'saikoro/', name: 'サイコロ・コイン・乱数', keywords: [] },
      { path: 'keihin-chusen/', name: '忘年会・景品の抽選会', keywords: [] },
      { path: 'gakko/', name: '授業・学校で使う', keywords: [] },
      { path: 'haishin/', name: '配信・イベントで使う', keywords: [] },
    ],
    since: '2026-12-01T12:30:00Z',
  },
  {
    id: 'hiroba',
    name: 'Hiroba',
    kana: 'ひろば',
    label: '日程調整と出欠',
    description: '登録なしの日程調整と出欠確認。候補日を選んで URL を送るだけで、○△× を集計しておすすめ順に。飲み会・会議・PTA の幹事向け。',
    kind: 'web',
    status: 'live',
    categories: ['kurashi', 'shigoto'],
    keywords: ['日程調整', '出欠', '出欠確認', '候補日', '飲み会', '幹事', '忘年会', '新年会', '会議', 'PTA', 'オフ会', 'アンケート'],
    landings: [
      { path: 'nittei-chousei/', name: '日程調整ツール', keywords: [] },
      { path: 'nomikai/', name: '飲み会の日程調整・出欠', keywords: [] },
      { path: 'bounenkai/', name: '忘年会・新年会の日程調整', keywords: [] },
      { path: 'shukketsu/', name: '出欠確認ツール', keywords: [] },
      { path: 'kouhobi/', name: '候補日アンケート', keywords: [] },
      { path: 'pta/', name: 'PTA・保護者会の日程調整', keywords: [] },
      { path: 'kaigi/', name: '会議・打ち合わせの日程調整', keywords: [] },
      { path: 'offkai/', name: 'オフ会・イベントの日程調整', keywords: [] },
      { path: 'kanji-tool/', name: '幹事の便利ツール', keywords: [] },
      { path: 'tsukaikata/', name: '使い方（回答の集め方）', keywords: [] },
    ],
    since: '2026-12-01T09:30:00Z',
  },
  {
    id: 'tatekae',
    name: 'Tatekae',
    kana: 'たてかえ',
    label: '割り勘・立替の精算',
    description: '旅行・飲み会・同居の「誰がいくら立て替えたか」を記録し、誰が誰にいくら払えば終わるかを最少の送金回数で。',
    kind: 'web',
    status: 'live',
    categories: ['okane', 'kurashi'],
    keywords: ['立替', '立て替え', '精算', '清算', '割り勘', 'わりかん', '旅行', '飲み会', 'シェアハウス', '送金'],
    landings: [],
    since: '2026-12-01T03:09:35Z',
  },
  {
    id: 'shindan',
    name: '推し活いきもの診断',
    kana: 'おしかついきものしんだん',
    label: '推し活タイプ診断',
    description: '「あなたの推し方、いきものに例えると？」12 問・約 1 分で全 12 タイプから判定。相性診断も。',
    kind: 'web',
    status: 'live',
    categories: ['kurashi'],
    keywords: ['診断', '性格診断', '推し', 'オタク', 'ファン', '心理テスト', 'タイプ'],
    landings: [
      { path: 'types/', name: '全 12 タイプの図鑑', keywords: ['タイプ一覧', '図鑑'] },
      { path: 'en/', name: 'Fandom Critter Quiz（英語版）', keywords: ['English', '英語'] },
    ],
    since: '2026-12-01T02:07:43Z',
  },
  {
    id: 'hikidashi',
    name: 'Hikidashi',
    kana: 'ひきだし',
    label: 'クリップボード履歴と定型文',
    description: 'Ctrl+Shift+V で、過去にコピーした文字・画像や変数入りの定型文を呼び出して、そのまま貼り付け。',
    kind: 'desktop',
    status: 'live',
    categories: ['desktop', 'bunsho'],
    keywords: ['クリップボード', 'コピー履歴', 'コピペ', '定型文', 'スニペット', '辞書', '貼り付け'],
    landings: [],
    since: '2026-12-01T02:20:32Z',
    desktop: {
      tag: 'hikidashi',
      file: 'Hikidashi',
      version: '0.2.1',
      features: ['コピーした文字・画像の履歴を検索して貼り付け', '{日付} {連番} などの変数入り定型文', '全角半角・大文字小文字の変換'],
    },
  },
  {
    id: 'shotdana',
    name: 'Shotdana',
    kana: 'すくしょだな',
    label: 'スクリーンショットの自動整理',
    description: '新しいスクショの文字を読み取って「2026-12-01_請求書の件.png」のような名前とタグを付け、年/月のフォルダへ。',
    kind: 'desktop',
    status: 'live',
    categories: ['desktop', 'gazou-pdf'],
    keywords: ['スクショ', 'スクリーンショット', '画面キャプチャ', 'OCR', '文字認識', '整理', 'ファイル名', 'リネーム'],
    landings: [],
    since: '2026-12-01T03:05:44Z',
    desktop: {
      tag: 'shotdana',
      file: 'Shotdana',
      version: '0.2.1',
      features: ['OCR でわかりやすいファイル名とタグを自動で付ける', '年/月のフォルダに自動で移動', 'どの操作も履歴から元に戻せる'],
    },
  },
  {
    id: 'komado',
    name: 'Komado',
    kana: 'こまど',
    label: '集中タイマーと作業記録',
    description: '画面の隅の小さな丸い窓でポモドーロタイマー。何に・どれだけ時間を使ったかを自動で記録します。',
    kind: 'desktop',
    status: 'live',
    categories: ['desktop', 'shigoto'],
    keywords: ['タイマー', 'ポモドーロ', '集中', '作業時間', 'タイムトラッキング', '勉強', '時間管理', '稼働時間'],
    landings: [],
    since: '2026-12-01T04:44:45Z',
    desktop: {
      tag: 'komado',
      file: 'Komado',
      version: '0.1.1',
      features: ['いつも手前に出せる小窓のタイマー', 'ポモドーロ・自由な時間・カウントアップ', 'プロジェクトごとの作業時間を集計'],
    },
  },
  {
    id: 'tedori',
    name: 'Tedori',
    kana: 'てどり',
    label: 'フリマの手取り・利益計算（Chrome 拡張）',
    description: 'メルカリ・ラクマ・Yahoo!フリマの手数料と送料を引いた手取り・利益・利益率を、ツールバーから 1 クリックで。',
    kind: 'extension',
    status: 'soon',
    categories: ['okane'],
    keywords: ['フリマ', 'メルカリ', 'ラクマ', '手数料', '利益', '販売手数料', 'Chrome', '拡張機能', 'せどり'],
    landings: [],
    since: '2026-12-02T00:00:00Z',
  },
];

export const liveTools = () => TOOLS.filter((t) => t.status === 'live');
export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
