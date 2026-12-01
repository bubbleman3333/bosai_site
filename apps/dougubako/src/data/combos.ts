/** よく使われる組み合わせ（場面ごとに、順番に使うと便利なツール）。tool は tools.ts の id、path は用途別ページ */
export type ComboStep = { tool: string; path?: string; note: string };
export type Combo = { id: string; title: string; scene: string; steps: ComboStep[] };

export const COMBOS: Combo[] = [
  {
    id: 'seikyu',
    title: '請求書を出す',
    scene: 'フリーランス・個人事業の月末に',
    steps: [
      { tool: 'komado', note: '案件ごとの作業時間を記録しておく' },
      { tool: 'freelance-docs', path: 'seikyusho/', note: 'インボイス対応の請求書を作って PDF に' },
      { tool: 'freelance-docs', path: 'gensen-keisan/', note: '源泉徴収の額と手取りを確認' },
      { tool: 'hizuke', path: 'kigen/', note: '「翌月末払い」の支払期日を確認' },
      { tool: 'tojiru', path: 'ketsugou/', note: '請求書と納品書を 1 つの PDF にまとめて送る' },
    ],
  },
  {
    id: 'shukatsu',
    title: 'ES・応募書類を出す',
    scene: '就活・転職・各種の申し込みに',
    steps: [
      { tool: 'mojikazoe', path: 'es-moji-count/', note: '指定字数の 9 割以上・上限以内かを確認' },
      { tool: 'mojikazoe', path: 'bunsho-check/', note: 'ら抜き言葉や文体の混在を直す' },
      { tool: 'chijimi', path: 'shomei-shashin/', note: '証明写真を指定のサイズに' },
      { tool: 'chijimi', path: '200kb/', note: '「○KB 以下」の容量指定に合わせる' },
      { tool: 'tojiru', path: 'gazou-pdf/', note: '書類の写真を 1 つの PDF にして提出' },
    ],
  },
  {
    id: 'furima',
    title: 'フリマに出品する',
    scene: 'メルカリ・ラクマで売る前に',
    steps: [
      { tool: 'chijimi', path: 'mercari/', note: '写真を正方形にそろえる' },
      { tool: 'chijimi', path: 'exif-sakujo/', note: '写真の位置情報を消す' },
      { tool: 'tedori', path: 'hikaku/', note: '手数料と送料を引いた手取りを 3 サービスで比べる' },
      { tool: 'tedori', path: 'nesage/', note: 'いくらまで値下げしても黒字かを確認' },
    ],
  },
  {
    id: 'mise',
    title: 'お店の掲示を整える',
    scene: '飲食店・宿・小売店の店頭に',
    steps: [
      { tool: 'inbound-signs', note: '「現金のみ」などの貼り紙を 7 言語で' },
      { tool: 'qrin', path: 'wifi/', note: 'お客様用 Wi-Fi の QR コード' },
      { tool: 'qrin', path: 'insatsu/', note: '印刷用のサイズで A4 に並べる' },
      { tool: 'hizuke', path: 'shukujitsu/', note: '祝日と連休の営業日を確認' },
    ],
  },
  {
    id: 'ryoko',
    title: 'みんなで旅行する',
    scene: '旅行・合宿・飲み会の幹事に',
    steps: [
      { tool: 'hizuke', path: 'shukujitsu/', note: '連休から日程を決める' },
      { tool: 'tatekae', note: '誰がいくら立て替えたかを記録して精算' },
      { tool: 'sanyo', path: 'warikan/', note: 'その場の割り勘は 100 円単位で' },
      { tool: 'chijimi', path: 'resize/', note: '共有する写真をまとめて軽く' },
    ],
  },
  {
    id: 'blog',
    title: 'ブログ・SNS に投稿する',
    scene: '記事やお知らせを出す前に',
    steps: [
      { tool: 'mojikazoe', path: 'meta-description/', note: 'タイトルと説明文の長さを確認' },
      { tool: 'chijimi', path: 'blog-gazou/', note: 'アイキャッチを 1200×630 で軽量化' },
      { tool: 'mojikazoe', path: 'x-moji-count/', note: '告知ポストの残り文字数を確認' },
      { tool: 'qrin', path: 'url/', note: '記事の QR コードをチラシに' },
    ],
  },
];
