/**
 * 画面文言の辞書。{name} のような差しこみは t()（src/lib/i18n.ts）で埋める。
 * 日本語と英語で同じキーを持つ（tests/i18n.test.ts で確認）。
 */
export interface UiStrings {
  htmlLang: string;
  langName: string;
  /** 日付の表示 */
  formatDate: (d: Date) => string;

  // ヘッダー・フッター
  footerDisclaimer: string;
  footerPrivacy: string;
  footerCredit: string;
  footerAbout: string;
  footerTerms: string;
  footerPrivacyPolicy: string;
  /** 法務ページが日本語のみのとき、リンクの後ろに付ける注記（日本語では空） */
  legalLangNote: string;

  // トップ
  startButton: string;
  elementsTitle: string;
  elementsLeadBefore: string;
  elementsLeadBold: string;
  elementsLeadAfter: string;
  allTypesTitle: string;
  zukanLink: string;
  lastResult: string;
  viewResult: string;
  inviteBanner: string;

  // 質問
  progressAria: string;
  back: string;
  backToTop: string;

  // 結果・タイプページ
  youAre: string;
  zukanLabel: string;
  mainSub: string;
  barsTitle: string;
  barsAria: string;
  whoTitle: string;
  aruaruTitle: string;
  strength: string;
  caution: string;
  advice: string;
  matchesTitle: string;
  bestLabel: string;
  sparkLabel: string;
  otherTypesTitle: string;
  retry: string;
  ctaTop: string;
  ctaBottom: string;
  ctaButton: string;

  // あるあるチェック
  aruaruCheckLead: string;
  degree: string;
  degreeZero: string;
  shareDegree: string;

  // カード
  cardTitle: string;
  cardAria: string;
  cardNoteFeed: string;
  cardNoteStory: string;
  download: string;
  nativeShare: string;
  cardYourType: string;
  cardBest: string;
  themeLabel: string;
  themePop: string;
  themeMilky: string;
  themeSticker: string;
  sizeLabel: string;
  sizeFeed: string;
  sizeStory: string;

  // シェア
  shareTitle: string;
  shareX: string;
  shareLine: string;
  copyLink: string;
  copied: string;
  shareMe: string;
  shareVisitor: string;
  percentItem: string;
  percentJoin: string;
  /** 文中の列挙の区切り */
  listSep: string;

  // 収益化枠
  premiumBadge: string;
  premiumTitle: string;
  premiumDesc: string;
  premiumButton: string;
  premiumDone: string;
  premiumNote: string;
  affiliateTitle: string;
  affiliateAmazon: string;
  affiliateRakuten: string;
  amazonNote: string;
  adLabel: string;
  adPlaceholder: string;
  prLabel: string;

  // 図鑑・履歴
  zukanTitle: string;
  zukanLead: string;
  filterAll: string;
  filterAria: string;
  historyTitle: string;
  historyClear: string;
  historyDiff: string;
  diffItem: string;
  diffSame: string;

  // 相性
  pairInviteTitle: string;
  pairInviteLead: string;
  pairInviteText: string;
  pairPickLead: string;
  inviteX: string;
  inviteLine: string;
  inviteCopy: string;
  pairWithCard: string;
  pairHeading: string;
  pairPercentLabel: string;
  pairActivityTitle: string;
  pairTypesTitle: string;
  pairShareText: string;
  pairNote: string;
  pairCardTitle: string;
  pairCardHeading: string;
  pairOgLead: string;

  // みんなの結果
  statsTitle: string;
  statsRank: string;
  statsAsOf: string;

  // 404
  notFoundTitle: string;
  notFoundText: string;
  backToTopButton: string;

  // メタ情報
  metaTitleTop: string;
  metaDescTop: string;
  metaTitleType: string;
  metaDescType: string;
  metaTitleZukan: string;
  metaDescZukan: string;
  metaTitlePair: string;
  metaDescPair: string;
  metaTitleNotFound: string;
}

export const UI_JA: UiStrings = {
  htmlLang: 'ja',
  langName: '日本語',
  formatDate: (d) => `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,

  footerDisclaimer: '娯楽目的のコンテンツです。性格や適性を判定するものではありません。',
  footerPrivacy: '回答は端末の中だけに保存され、外部には送信されません。',
  footerCredit: 'いきものイラスト:',
  footerAbout: '運営者情報',
  footerTerms: '利用規約',
  footerPrivacyPolicy: 'プライバシーポリシー',
  legalLangNote: '',

  startButton: '診断スタート',
  elementsTitle: '推し活の 4 成分',
  elementsLeadBefore: '性格ではなく、あなたの推し活の',
  elementsLeadBold: '行動の配合',
  elementsLeadAfter: 'を出します。いちばん多い成分（メイン）と、2 番目の成分（サブ）の組み合わせで、12 種のいきものに。',
  allTypesTitle: '全 12 タイプ',
  zukanLink: 'いきもの図鑑を見る',
  lastResult: '前回の結果',
  viewResult: '結果を見る',
  inviteBanner: '【{name}】さんから相性診断のおさそいが届いています',

  progressAria: '{total} 問中 {n} 問目',
  back: '← 1 つ戻る',
  backToTop: '← トップへ戻る',

  youAre: 'あなたの推し活タイプは…',
  zukanLabel: '推し活いきもの図鑑',
  mainSub: 'メイン「{main}」× サブ「{sub}」',
  barsTitle: 'あなたの推し活成分',
  barsAria: '推し活の成分',
  whoTitle: 'どんな人？',
  aruaruTitle: 'あるある',
  strength: '強み',
  caution: '気をつけたいこと',
  advice: 'アドバイス',
  matchesTitle: '相性のいいタイプ',
  bestLabel: '最高の相棒',
  sparkLabel: '刺激をくれる',
  otherTypesTitle: 'ほかのいきものを見る',
  retry: 'もう一度診断する',
  ctaTop: 'あなたの推し方は、どのいきもの？ 12 問・約 1 分',
  ctaBottom: 'あなたはどのいきもの？',
  ctaButton: 'あなたも診断する',

  aruaruCheckLead: '当てはまるものにチェックしてみて。',
  degree: '{name}度 {pct}%',
  degreeZero: 'まだ伸びしろしかない',
  shareDegree: ' {name}度{pct}%',

  cardTitle: '結果カード',
  cardAria: '{name}の結果カード',
  cardNoteFeed: 'プロフや固定ポストに貼れる縦長カード（1080×1350）',
  cardNoteStory: 'ストーリーズや動画の背景に使える縦長カード（1080×1920）',
  download: '画像をダウンロード',
  nativeShare: '画像つきで共有',
  cardYourType: 'わたしの推し活タイプは',
  cardBest: '最高の相棒は {name}',
  themeLabel: 'デザイン',
  themePop: 'ポップ',
  themeMilky: 'ミルキー',
  themeSticker: 'ステッカー',
  sizeLabel: 'サイズ',
  sizeFeed: '投稿用 4:5',
  sizeStory: 'ストーリーズ 9:16',

  shareTitle: 'シェアする',
  shareX: 'X で共有',
  shareLine: 'LINE',
  copyLink: 'リンクをコピー',
  copied: 'コピー済 ✓',
  shareMe: 'わたしの推し活タイプは【{name}】でした！ {percents}',
  shareVisitor: '【{name}】ってこんな人。あなたはどのいきもの？',
  percentItem: '{name}{pct}%',
  percentJoin: '・',
  listSep: '、',

  premiumBadge: '準備中',
  premiumTitle: '推し活トリセツ完全版（準備中）',
  premiumDesc: '12 タイプ全相性表・お金の使い方のクセ・推し友との 2 人診断',
  premiumButton: '公開されたら知りたい',
  premiumDone: '登録しました ✓',
  premiumNote: '決済やメールアドレスの入力はありません。この端末に記録するだけです。',
  affiliateTitle: 'このタイプにおすすめ',
  affiliateAmazon: 'Amazon',
  affiliateRakuten: '楽天',
  amazonNote: 'Amazon のアソシエイトとして、当サイトは適格販売により収入を得ています。',
  adLabel: '広告',
  adPlaceholder: '広告枠（300×250）',
  prLabel: 'PR',

  zukanTitle: 'いきもの図鑑',
  zukanLead: '推し活の 12 種のいきもの。メイン成分で絞りこめます。',
  filterAll: 'すべて',
  filterAria: 'メイン成分で絞りこむ',
  historyTitle: 'これまでの結果',
  historyClear: '履歴を消す',
  historyDiff: '前回とのちがい',
  diffItem: '{name} {sign}{n} ポイント',
  diffSame: '前回と同じ配合でした',

  pairInviteTitle: '友だちとの相性を見る',
  pairInviteLead: 'おさそいリンクを送って、友だちにも診断してもらおう。',
  pairInviteText: 'わたしは【{name}】でした。あなたは何のいきもの？ 相性みてみよ！',
  pairPickLead: '友だちのタイプがわかっているなら、ここから選んでね。',
  inviteX: 'X でさそう',
  inviteLine: 'LINE でさそう',
  inviteCopy: 'さそうリンクをコピー',
  pairWithCard: '{name}さんとの相性を見る →',
  pairHeading: '{a} × {b}の相性',
  pairPercentLabel: '相性',
  pairActivityTitle: '2 人におすすめの推し活',
  pairTypesTitle: 'それぞれのいきもの',
  pairShareText: '【{a}】×【{b}】の相性は {pct}%「{label}」',
  pairNote: '相性は娯楽としての目安です',
  pairCardTitle: '相性カード',
  pairCardHeading: '推し友相性',
  pairOgLead: 'ふたりの推し方、相性は何%？',

  statsTitle: 'みんなの結果',
  statsRank: '全体の {pct}%・12 タイプ中 {rank} 番目に多い',
  statsAsOf: '{date}時点・{total}人の結果',

  notFoundTitle: 'ページが見つかりません',
  notFoundText: 'URL が変わったか、存在しないページです。',
  backToTopButton: 'トップへ戻る',

  metaTitleTop: '{site}｜{tagline}',
  metaDescTop: '通う・叫ぶ・掘る・積む。あなたの推し活の成分を 12 問で診断して、全 12 種のいきものに例えます。約 1 分。',
  metaTitleType: '{name}の特徴とあるある｜{site}',
  metaDescType: '{catch}。メイン「{main}」× サブ「{sub}」のタイプの特徴・あるある・強み・相性のいいタイプを紹介。{site}は {meta}の無料診断です。',
  metaTitleZukan: 'いきもの図鑑（全タイプの特徴と相性）｜{site}',
  metaDescZukan: '通う・叫ぶ・掘る・積むの配合で決まる、推し活の 12 種のいきもの。それぞれの特徴とあるある、相性をまとめました。',
  metaTitlePair: '{a} × {b}の相性｜{site}',
  metaDescPair: '{a}と{b}の相性は {pct}%「{label}」。2 人におすすめの推し活も。',
  metaTitleNotFound: 'ページが見つかりません｜{site}',
};

export const UI_EN: UiStrings = {
  htmlLang: 'en',
  langName: 'English',
  formatDate: (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),

  footerDisclaimer: 'Just for fun. This is not a personality or aptitude test.',
  footerPrivacy: 'Your answers stay on your device and are never sent anywhere.',
  footerCredit: 'Critter illustrations:',
  footerAbout: 'About',
  footerTerms: 'Terms',
  footerPrivacyPolicy: 'Privacy Policy',
  legalLangNote: '(Japanese)',

  startButton: 'Start the quiz',
  elementsTitle: 'The 4 fan elements',
  elementsLeadBefore: "This isn't about your personality. It's about the ",
  elementsLeadBold: 'mix of things you do',
  elementsLeadAfter: ' as a fan. Your top element (main) and your second (sub) combine into one of 12 critters.',
  allTypesTitle: 'All 12 types',
  zukanLink: 'See the critter guide',
  lastResult: 'Last result',
  viewResult: 'View result',
  inviteBanner: 'A {name} invited you to check your fan buddy match!',

  progressAria: 'Question {n} of {total}',
  back: '← Back one',
  backToTop: '← Back to top',

  youAre: 'Your fan type is...',
  zukanLabel: 'Fandom Critter Guide',
  mainSub: 'Main: {main} × Sub: {sub}',
  barsTitle: 'Your fan elements',
  barsAria: 'Fan elements',
  whoTitle: 'What are they like?',
  aruaruTitle: 'So relatable',
  strength: 'Strength',
  caution: 'Watch out for',
  advice: 'Advice',
  matchesTitle: 'Good matches',
  bestLabel: 'Best partner',
  sparkLabel: 'Sparks your ideas',
  otherTypesTitle: 'Meet other critters',
  retry: 'Take the quiz again',
  ctaTop: 'Which critter is your fan style? 12 questions, about 1 minute',
  ctaBottom: 'Which critter are you?',
  ctaButton: 'Take the quiz',

  aruaruCheckLead: 'Check the ones that sound like you.',
  degree: '{name} level: {pct}%',
  degreeZero: 'Nothing but room to grow',
  shareDegree: ' {name} level {pct}%',

  cardTitle: 'Result card',
  cardAria: 'Result card for {name}',
  cardNoteFeed: 'A tall card for your profile or pinned post (1080×1350)',
  cardNoteStory: 'A tall card for Stories and video backgrounds (1080×1920)',
  download: 'Download image',
  nativeShare: 'Share with image',
  cardYourType: 'My fan type is',
  cardBest: 'Best partner: {name}',
  themeLabel: 'Design',
  themePop: 'Pop',
  themeMilky: 'Milky',
  themeSticker: 'Sticker',
  sizeLabel: 'Size',
  sizeFeed: 'Post 4:5',
  sizeStory: 'Stories 9:16',

  shareTitle: 'Share',
  shareX: 'Share on X',
  shareLine: 'LINE',
  copyLink: 'Copy link',
  copied: 'Copied ✓',
  shareMe: 'My fan type is {name}! {percents}',
  shareVisitor: 'This is what a {name} is like. Which critter are you?',
  percentItem: '{name} {pct}%',
  percentJoin: ' · ',
  listSep: ', ',

  premiumBadge: 'Coming soon',
  premiumTitle: 'The Complete Fan Field Guide (coming soon)',
  premiumDesc: 'Full 12-type match chart, your spending habits, and a two-person quiz for fan buddies',
  premiumButton: 'Let me know when it launches',
  premiumDone: 'Saved ✓',
  premiumNote: 'No payment and no email address. This is only saved on your device.',
  affiliateTitle: 'Picks for this type',
  affiliateAmazon: 'Amazon',
  affiliateRakuten: 'Rakuten',
  amazonNote: 'As an Amazon Associate, this site earns from qualifying purchases.',
  adLabel: 'Ad',
  adPlaceholder: 'Ad space (300×250)',
  prLabel: 'PR',

  zukanTitle: 'Critter Guide',
  zukanLead: 'All 12 fandom critters. Filter by main element.',
  filterAll: 'All',
  filterAria: 'Filter by main element',
  historyTitle: 'Your past results',
  historyClear: 'Clear history',
  historyDiff: 'Since last time',
  diffItem: '{name} {sign}{n} pts',
  diffSame: 'Same mix as last time',

  pairInviteTitle: 'Check your match with a friend',
  pairInviteLead: 'Send an invite link and get your friend to take the quiz too.',
  pairInviteText: "I'm a {name}. Which critter are you? Let's see our match!",
  pairPickLead: 'Already know your friend’s type? Pick it here.',
  inviteX: 'Invite on X',
  inviteLine: 'Invite on LINE',
  inviteCopy: 'Copy invite link',
  pairWithCard: 'See your match with the {name} →',
  pairHeading: '{a} × {b}',
  pairPercentLabel: 'Match',
  pairActivityTitle: 'Try this together',
  pairTypesTitle: 'The two critters',
  pairShareText: '{a} × {b}: {pct}% match, "{label}"',
  pairNote: 'Match scores are just for fun',
  pairCardTitle: 'Match card',
  pairCardHeading: 'Fan Buddy Match',
  pairOgLead: 'How well do your fan styles match?',

  statsTitle: 'Everyone’s results',
  statsRank: '{pct}% of all results, #{rank} of 12',
  statsAsOf: 'As of {date}, {total} results',

  notFoundTitle: 'Page not found',
  notFoundText: 'The URL may have changed, or the page does not exist.',
  backToTopButton: 'Back to top',

  metaTitleTop: '{site} | {tagline}',
  metaDescTop: 'Go, Shout, Dig, Collect. Answer 12 questions to find the mix in your fan life and see which of 12 critters you are. About 1 minute.',
  metaTitleType: '{name}: Traits and Relatable Moments | {site}',
  metaDescType: '{catch}. Main: {main} × Sub: {sub}. Traits, relatable moments, strengths and best matches for this type. {site} is a free quiz ({meta}).',
  metaTitleZukan: 'Critter Guide | {site}',
  metaDescZukan: 'The 12 fandom critters, decided by your mix of Go, Shout, Dig and Collect. Traits, relatable moments and matches for each.',
  metaTitlePair: '{a} × {b} | {site}',
  metaDescPair: '{a} and {b}: {pct}% match, "{label}". Plus something to try together.',
  metaTitleNotFound: 'Page not found | {site}',
};
