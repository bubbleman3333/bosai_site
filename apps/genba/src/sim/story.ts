/** 1 年間のストーリー。選ぶ → すぐ結果 → 次の場面。会社・人物・金額はすべて架空の例 */
import { rng } from './engine.ts';

export type NoteId = 'mori' | 'shozoku' | 'hitori' | 'gisou' | 'gacha' | 'minashi' | 'shoryu' | 'tanka' | 'kisha' | 'ai' | 'enjou' | 'kyuuka' | 'uwasa' | 'taiki' | 'kirare' | 'odoshi' | 'meibo';
export type Note = { title: string; what: string; guard: string };
/** 業界の裏側ノート。法律の説明は一般的な目安 */
export const NOTES: Record<NoteId, Note> = {
  mori: { title: '経歴書の水増し', what: '未経験の人を「経験 2 年」として客先に出す。会社は高い単価を得て、現場で困るのは本人。', guard: '経歴書は客先に出る前に自分で読み、事実と違う所は文章で直しを頼む。頼んだ記録を残す。' },
  shozoku: { title: '所属を偽らせる', what: '間に入る会社の社員のふりをさせる。だれが雇い主で、だれに責任があるのかが見えなくなる。', guard: '自分の雇い主と契約の相手を確かめる。うその所属を名乗るよう言われたら、理由を文章でもらう。' },
  hitori: { title: '新人の一人現場', what: '「先輩がいるから安心」と言われて行くと、自社の人はだれもいない。教育の費用が、本人の不安に置きかわる。', guard: '配属の前に「同じ会社の人は何人いるか」「だれに相談するか」を聞く。' },
  gisou: { title: '偽装請負', what: '契約は準委任や請負なのに、客先が直接、始業時刻や残業を指示する。働く人を守る派遣のルールが抜け落ちる。', guard: '準委任や請負では、指示を出すのは自社。時間の指示は自社の責任者に渡す。相談先は労働局。' },
  gacha: { title: '案件ガチャ', what: 'どの現場になるかで、身につく力が決まる。本人は選べず、単純作業だけで何年も過ぎることがある。', guard: 'やりたい分野と断る条件を、面談の記録に残す。選べる件数と断ったときの扱いを、入社前に聞く。' },
  minashi: { title: '固定残業代のあいまいな説明', what: '「月給 24.3 万」の中に 20 時間ぶんの残業代が入っている。基本給は思ったより低い。', guard: '固定残業代は、金額と時間を分けて示すのが基本。決めた時間を超えたぶんは、別に払う必要がある。' },
  shoryu: { title: '多重下請け（深い商流）', what: '客先と自分の間に何社も入り、そのたびに手数料が引かれる。問題が起きても、話が伝わらない。', guard: '「間に何社入りますか」と聞く。浅い会社ほど、単価も情報も届きやすい。' },
  tanka: { title: '見えない単価', what: '客先がいくら払っているかを、本人に知らせない。だから給料が安いかどうかも判断できない。', guard: '単価を公開しているか、給与とどう連動するかを聞く。答えない理由も、会社を見る材料になる。' },
  kisha: { title: 'ただ働きの帰社日', what: '現場が終わったあと、本社で会議や発表会。参加は必須なのに、勤務時間に入らない。', guard: '参加が義務なら、労働時間にあたるのが原則。「時間はどう付けますか」と先に聞く。' },
  ai: { title: 'AI を理由にした人減らし', what: '「AI があるから半分の人数で」と言われ、確かめる仕事と責任だけが残る。', guard: '書く時間と、確かめる時間を分けて記録する。AI の答えは、実際の動きと見くらべてから出す。' },
  enjou: { title: '炎上案件への追加投入', what: '遅れた現場に、事情を知らない人を次々に送る。説明の時間が増え、もっと遅れる。', guard: '入る前に、期間・時間の上限・役割を決める。体の限界は、早く口に出す。' },
  kyuuka: { title: '休めない', what: '「現場に迷惑がかかる」「代わりは自分で探して」と、有給休暇や病気の休みを止める。', guard: '有給休暇は働く人の権利で、理由は要らない。会社ができるのは、事業の正常な運営を妨げるときに日をずらすことまで。' },
  uwasa: { title: '人が消える現場', what: '昨日までいた人が、急に来なくなる。理由は語られず、翌週には別の会社の人が座っている。', guard: '入れ替わりの多さは、大事な警告。自分の番になる前に、記録と相談先を用意する。' },
  taiki: { title: '待機と給料の引き下げ', what: '次の現場がないのは会社の都合なのに、給料を大きく下げられたり、有給を使わされたりする。', guard: '会社の都合で休ませる場合は、平均賃金の 6 割以上の休業手当が必要。同意なしの引き下げは、原則できない。' },
  kirare: { title: '急な契約終了', what: '客先は景気や予算で、真っ先に外の人を減らす。本人が知るのは、いつも最後。', guard: '更新の時期と、何日前に知らされるかを確かめておく。仕事の記録は、次の面談の材料になる。' },
  odoshi: { title: '辞めさせない脅し', what: '「辞めるなら損害賠償」「業界で働けなくなる」と引き止める。', guard: '期間の定めがない契約なら、法律上は申し出から 2 週間で辞められるのが原則。違約金を先に決めておくことは禁じられている。困ったら総合労働相談コーナーへ。' },
  meibo: { title: '被害が、加害に変わる', what: '自分がされて苦しかったことを、後輩にする側に回る。「みんな通った道だから」。', guard: '次の人には、本当のことを先に伝える。それだけで、連鎖は 1 つ切れる。' },
};
export const NOTE_IDS = Object.keys(NOTES) as NoteId[];

export type Who = 'boss' | 'sales' | 'leader' | 'member' | 'kouhai' | 'friend' | 'none';
export const NAME: Record<Who, string> = { boss: '大槻（自社の上司）', sales: '桐谷（自社の営業）', leader: '黒田（客先リーダー）', member: '江口（別会社のメンバー）', kouhai: '森（新入社員）', friend: '早瀬（別の会社の採用担当）', none: '' };
export type Shot = 'hq' | 'hqroom' | 'lobby' | 'enter' | 'meeting' | 'desk' | 'visit' | 'lounge' | 'loungeSales' | 'home' | 'train' | 'night';
export type Eff = { hp?: number; sk?: number; cl?: number; yen?: number; pay?: number; over?: number; note?: NoteId; flag?: string; next?: string };
export type Pick = Eff & { label: string; out: string };
export type Beat = {
  id: string; shot: Shot; who: Who; text: string[]; picks: Pick[];
  /** 秒。時間切れは「言えなかった」 */
  rush?: number; mute?: Eff & { out: string };
  /** 仕事: 行を 1 つ選ぶ */
  job?: { title: string; lines: string[]; answer: number; ok: string; ng: string };
};
export type EndId = 'down' | 'kangen' | 'jisha' | 'loop' | 'koe' | 'stay';
export type Story = {
  v: 1; seed: number; m: number; ids: string[]; at: number; phase: 'beat' | 'out' | 'slip' | 'end';
  hp: number; sk: number; cl: number; save: number; pay: number; over: number;
  paid: number; got: number; hours: number; flags: Record<string, true>; notes: NoteId[]; out: string; diff: [string, number][]; fresh: NoteId | null; end: EndId | null; log: { m: number; label: string }[];
};

/** お金の流れの例（1 か月・万円）。会社によって大きく違う */
export const FLOW = [
  { name: '客先が払う', yen: 800000 },
  { name: '元請けの取り分', yen: 160000 },
  { name: '二次請けの取り分', yen: 70000 },
  { name: '三次請けの取り分', yen: 50000 },
  { name: '自社に入る単価', yen: 520000 },
] as const;

const J = (id: string, title: string, ask: string, lines: string[], answer: number, ok: string, ng: string, shot: Shot = 'desk'): Beat => ({ id, shot, who: 'none', text: [ask], picks: [], rush: 30, job: { title, lines, answer, ok, ng } });

export const BEATS: Beat[] = [
  // ── 1 か月目: 売られる ──
  { id: 'start', shot: 'hqroom', who: 'boss', text: ['「研修は 3 か月の予定だったけど、3 日で切り上げよう。来週から現場ね」', '求人票には「未経験歓迎・充実の研修」と書いてあった。'], picks: [
    { label: '「どんな現場ですか？ 教えてくれる人はいますか？」', sk: 1, out: '「大丈夫、先輩がいるから」。大槻さんは、先輩の名前を言わなかった。', flag: 'asked' },
    { label: '「はい、がんばります！」', hp: -3, out: '「いいね、その元気！」。どこへ行くのかは、だれも教えてくれなかった。' },
  ] },
  { id: 'keireki', shot: 'loungeSales', who: 'sales', rush: 20, text: ['「経歴書、作っておきました。開発経験 2 年です」', '入社して、まだ 1 週間だ。'], picks: [
    { label: '「事実と違います。直してください」', hp: -4, cl: 3, note: 'mori', flag: 'honest', out: '「……決まりにくくなるよ？」。桐谷さんは渋々「研修修了」に直した。胸を張れる紙になった。' },
    { label: '「わかりました……」', hp: -8, note: 'mori', flag: 'mori', out: '「みんなやってるから」。2 年ぶんのうそを、これから 1 人で背負う。' },
    { label: '「メールで送ってもらえますか？ 確認します」', hp: -2, note: 'mori', flag: 'kiroku', out: '急に「あ、じゃあ少し直しておくね」。記録に残る話になると、うそは小さくなる。' },
  ], mute: { hp: -8, note: 'mori', flag: 'mori', out: '何も言えないうちに「じゃ、これで出しますね」。2 年ぶんのうそが決まった。' } },
  { id: 'shozoku', shot: 'lobby', who: 'sales', text: ['客先のビルの前。知らない会社の名刺を渡された。', '「今日だけ、この会社の社員ってことで。間に何社か入ってるから」'], picks: [
    { label: '「自分の会社の名前で名乗ります」', hp: -3, note: 'shozoku', flag: 'nanoru', out: '桐谷さんの笑顔が消えた。「じゃあ、所属は聞かれるまで言わないで」' },
    { label: '名刺を受け取る', hp: -5, note: 'shozoku', flag: 'fake', out: '自分の名前の上に、知らない会社の名前。どこの人間なのか、自分でもわからなくなる。' },
  ] },
  { id: 'mendan', shot: 'meeting', who: 'leader', rush: 20, text: ['「経験について聞かせてください。1 人で開発したことはありますか？」', '横で、桐谷さんがじっとこちらを見ている。'], picks: [
    { label: '「実務は初めてです。そのぶん、調べて聞くのは速いです」', cl: 8, flag: 'honest', out: '黒田さんは少し驚いて、うなずいた。「正直でいいですね。では、テストから始めましょう」' },
    { label: '「はい、2 年ほど」', cl: 4, hp: -8, flag: 'mori', out: '「頼もしいですね」。帰り道、桐谷さんは上機嫌だった。「決まったよ、来週から！」' },
  ], mute: { cl: -4, hp: -5, flag: 'mori', out: '黙っていると、桐谷さんが答えた。「もちろんです、2 年やってます！」' } },
  // ── 2 か月目: 一人現場 ──
  { id: 'hitori', shot: 'enter', who: 'none', text: ['現場の初日。名札には「協力会社」とだけある。', '「先輩がいる」と聞いていた席は、空いていた。自社の人間は、自分だけだ。'], picks: [
    { label: '自社に電話して、相談できる人を決めてもらう', hp: -2, note: 'hitori', flag: 'soudan', out: '「あれ、先輩いなかった？」。話は雑だったが、週に 1 回の相談の時間だけは取れた。' },
    { label: 'となりの席の、別会社の人に聞く', hp: 2, sk: 3, cl: 2, note: 'hitori', out: '江口さんは手を止めて教えてくれた。会社は違うのに、いちばん頼れる先輩になった。' },
    { label: 'わからないことは、わからないまま進める', hp: -9, sk: -1, note: 'hitori', out: '3 日かけた作業を、最初からやり直すことになった。だれも、間違いに気づいてくれない。' },
  ] },
  J('job-log', '夜間処理が止まった原因は？', '黒田さん「昨日の夜、処理が止まりました。どこからおかしいか、わかりますか？」', ['23:00 処理を開始', '23:02 1,200 件を読みこみ', '23:03 警告: ディスクの空き 1%', '23:04 エラー: 一時ファイルに書けない', '23:04 処理を中止'], 2, '最初の異変を見つけた。「早いですね！」。止まった行ではなく、その前を見る。', 'それは結果のほうだった。最初の異変は「空き 1%」。次は、エラーの前を読もう。'),
  { id: 'shiji', shot: 'visit', who: 'leader', rush: 20, text: ['「明日から 8 時に来て、21 時までお願いできる？ みんなそうしてるから」', '契約では、働く時間の指示は自社が出すはずだ。'], picks: [
    { label: '「時間のことは、自社の責任者を通してください」', cl: -2, hp: 3, note: 'gisou', flag: 'mamoru', out: '「あ、そうか。すみません」。黒田さんも、だれに言うべきか知らなかっただけだった。' },
    { label: '「わかりました」', cl: 4, hp: -12, over: 40, note: 'gisou', out: '翌日から 13 時間。自社はそれを知らない。勤怠には「9:00〜18:00」と書くよう言われた。' },
  ], mute: { cl: 2, hp: -10, over: 30, note: 'gisou', out: '返事をしないうちに「じゃ、よろしく」。断らなかったことが、引き受けたことになった。' } },
  // ── 3 か月目: 育たない ──
  { id: 'gacha', shot: 'desk', who: 'none', text: ['今月の仕事は、画面の写真を撮って表計算に貼るだけ。500 枚。', '「開発ができる」と聞いて入った会社だ。'], picks: [
    { label: '貼る作業を自動にして、空いた時間で中身を学ぶ', sk: 8, hp: -4, cl: 4, note: 'gacha', out: '3 日の作業が 2 時間になった。黒田さんが「それ、チームで使っていい？」と聞いてきた。' },
    { label: '言われたとおり、500 枚貼る', hp: -6, sk: 1, note: 'gacha', out: '「丁寧ですね」とほめられた。来月も 500 枚が来た。' },
    { label: '営業に「開発の作業に変えてほしい」と伝える', hp: -2, sk: 2, note: 'gacha', flag: 'kibou', out: '「単価が合えばね」。期待はできないが、希望は記録に残った。' },
  ] },
  { id: 'minashi', shot: 'home', who: 'none', text: ['初めてゆっくり給与明細を見た。基本給 210,000 円、固定残業代 33,000 円。', '「月給 24.3 万」は、20 時間の残業こみの金額だった。'], picks: [
    { label: '会社に「超えたぶんは別に出ますよね？」と聞く', yen: 28000, note: 'minashi', flag: 'mamoru', out: '「……計算が漏れてたみたい」。聞いた人にだけ、28,000 円が振りこまれた。' },
    { label: 'こういうものだと思って閉じる', hp: -5, note: 'minashi', out: '超えた残業は、だれにも知られずに消えた。' },
  ] },
  J('job-code', '間違っている行は？', '仕様は「1 万円以上で送料無料」。お客さまから「1 万円なのに送料がかかった」と連絡が来た。', ['const total = sum(items);', 'let fee = 500;', 'if (total > 10000) {', '  fee = 0;', '}'], 2, '正解。「>」では、ちょうど 1 万円がもれる。1 文字を直して、確認のテストも足した。', '原因は「>」の行。ちょうど 1 万円がもれていた。境目の数字を、いつも疑おう。'),
  // ── 4 か月目: 見えてしまう ──
  { id: 'shoryu', shot: 'lounge', who: 'member', text: ['「うち、客先から数えて 5 社目なんですよ。あなたのところは 4 社目かな」', '同じ机で同じ仕事をしている。間の会社の人とは、一度も会ったことがない。'], picks: [
    { label: '「間の会社は、何をしているんですか？」', note: 'shoryu', sk: 1, out: '「請求書を、次の会社に回すのが仕事ですね」。江口さんは笑ったが、目は笑っていなかった。' },
    { label: '聞かなかったことにする', hp: -3, note: 'shoryu', out: '数字だけが頭に残る。客先が払ったお金は、4 回もだれかの手を通ってくる。' },
  ] },
  { id: 'mitsumori', shot: 'desk', who: 'none', text: ['共有フォルダに、だれかが置き忘れた見積書。', '自分の名前の横に「月 800,000 円」。先月の手取りは、194,400 円だった。'], picks: [
    { label: 'ファイルの場所を黒田さんに知らせて、会社には正面から聞く', cl: 4, note: 'tanka', next: 'tanka', out: '黒田さんは青ざめて、すぐに消した。頭から消えないのは、数字のほうだった。' },
    { label: 'だまって閉じる', hp: -8, note: 'tanka', out: '80 万と 19 万。計算しないようにしても、電車の中で何度も割り算をしていた。' },
  ] },
  { id: 'tanka', shot: 'hqroom', who: 'boss', rush: 20, text: ['「単価を知りたい？ ……それは社員には教えない決まりなんだ」', '「会社にもいろいろ費用があるからね」'], picks: [
    { label: '「金額が無理なら、給料が決まる基準を文章でください」', hp: 2, flag: 'kijun', out: '「……用意するよ」。1 枚の紙が出てくるまで 3 週間。でも、交渉の足場ができた。' },
    { label: '「変なことを聞いて、すみませんでした」', hp: -6, out: '聞いた側が謝っていた。大槻さんは、ほっとした顔で席を立った。' },
    { label: '「80 万円の見積書を見ました」', hp: -3, flag: 'shitteru', out: '長い沈黙。「うちに入るのは 52 万だよ」。残りの 28 万は、間の会社で消えていた。' },
  ], mute: { hp: -5, out: '「ま、そういうことだから」。質問は、なかったことになった。' } },
  // ── 5 か月目: ただ働き ──
  { id: 'kisha', shot: 'hq', who: 'boss', text: ['現場を終えて 19 時、本社に集合。「会社をもっと良くする案」を 1 人 3 分で発表する。', '参加は必須。勤務時間には、ならない。'], picks: [
    { label: '「必須なら、勤務時間として付けてよいですか？」', yen: 6000, note: 'kisha', flag: 'mamoru', out: '部屋が静まりかえった。翌月から、帰社日は 17 時開始になった。小さな声が、みんなの夜を変えた。' },
    { label: '「単価の公開」を案として発表する', hp: 2, note: 'kisha', flag: 'koe', out: '拍手は、後ろの席の 3 人だけ。でも帰りぎわ、知らない先輩が「ありがとう」と言った。' },
    { label: '「あいさつ運動」を発表して帰る', hp: -7, note: 'kisha', out: '最優秀賞に選ばれた。賞品は、社長の本だった。' },
  ] },
  { id: 'ai', shot: 'visit', who: 'leader', text: ['「上から『AI で半分の人数でできるはず』と言われていて……。江口さんのぶんも、お願いできますか？」'], picks: [
    { label: '「書くのは速くなっても、確かめる時間は増えます。実績を出します」', cl: 6, sk: 3, note: 'ai', out: '1 週間ぶんの内訳を出すと、話は「1 人減」から「作業を減らす」に変わった。' },
    { label: '「AI を使えば大丈夫です」', cl: 3, hp: -13, over: 30, note: 'ai', out: '作業は 2 倍、責任も 2 倍、給料はそのまま。夜、AI の書いたコードを 1 行ずつ読んでいる。' },
  ] },
  J('job-ai', 'AI の答え、どこがおかしい？', 'AI に「今月の有効な会員を数えて」と頼んだ。自信たっぷりの答えの中に、間違いが 1 つある。', ['会員の表から数えます', '登録日が今月より前の人を対象にします', '退会した人も含めて数えます', '同じ人は 1 回だけ数えます', '結果は 4,210 人です'], 2, '「有効な会員」に、退会した人は入らない。もっともらしい答えほど、言葉の意味を確かめる。', '間違いは「退会した人も含めて」。そのまま出した数字が会議に載り、あとで訂正することになった。'),
  // ── 6 か月目: 炎上 ──
  { id: 'enjou', shot: 'night', who: 'sales', rush: 18, text: ['「となりの現場が燃えてて。明日から土日も入れます？ 断ると、次の案件が……ね？」'], picks: [
    { label: '「期間と時間の上限を、文章で決めてからなら」', hp: -5, cl: 3, yen: 20000, note: 'enjou', flag: 'mamoru', out: '「2 週間・夜は 20 時まで」。約束を紙にした人だけが、定時の少しあとに帰れた。' },
    { label: '「入ります」', hp: -22, yen: 32000, over: 80, sk: 3, note: 'enjou', out: '終電、始発、終電。何を直しているのか、もうだれも説明できない。' },
    { label: '「お断りします」', hp: 4, note: 'enjou', flag: 'kotowaru', out: '「……評価には響くからね」。その夜は、半年ぶりに友だちとごはんを食べた。' },
  ], mute: { hp: -18, yen: 24000, over: 70, note: 'enjou', out: '黙っていると「ありがとう！助かる！」。返事は、していない。' } },
  { id: 'shougai', shot: 'night', who: 'leader', rush: 15, text: ['【21:40】「本番が止まった！ すぐ直せる？ 前の状態に戻していいから！」', '手順書はない。戻し方を知っている人は、もう帰った。'], picks: [
    { label: '「先に影響の範囲を見ます。10 分後に報告します」', cl: 9, sk: 4, hp: -6, out: '止まっていたのは 1 つの画面だけ。落ち着いて直せた。黒田さんが、深く頭を下げた。' },
    { label: 'すぐに前の状態へ戻す', cl: -10, hp: -10, out: '今日の注文 300 件も、いっしょに戻った。朝まで、手で入れ直した。' },
  ], mute: { cl: -5, hp: -6, out: '画面の前で固まっているうちに、別の人が対応した。だれも責めなかったのが、つらかった。' } },
  { id: 'kieru', shot: 'desk', who: 'none', text: ['月曜の朝。江口さんの席が空いている。チャットの名前には「退出しました」。', '昼には別の人が座って、江口さんのマグカップを片づけていた。'], picks: [
    { label: '江口さんに「大丈夫ですか」と個人的に連絡する', hp: 3, note: 'uwasa', flag: 'eguchi', out: '3 日後に返事。「眠れなくなって。あなたは、早めに逃げて」' },
    { label: '黒田さんに、理由を聞く', cl: 1, note: 'uwasa', out: '「会社間の話なので……」。黒田さんも、本当に知らないようだった。' },
    { label: '自分の仕事に戻る', hp: -6, note: 'uwasa', out: '次は自分かもしれない。そう思いながら、キーボードを打った。' },
  ] },
  // ── 7 か月目: ばれる・評価 ──
  { id: 'bareru', shot: 'meeting', who: 'leader', rush: 18, text: ['「経歴書には開発 2 年とありますが……正直に教えてください。本当ですか？」', '机の上に、あの紙がある。'], picks: [
    { label: '「入社して半年です。会社が書いたものを、訂正できませんでした」', cl: -8, hp: 6, flag: 'honest', out: '長い沈黙のあと、「言ってくれてよかった。あなたの半年は、見てきましたから」。契約は続いた。' },
    { label: '「本当です」', cl: -30, hp: -14, next: 'taijou', out: '「では、これを説明してもらえますか」。渡されたコードの前で、何も言えなかった。' },
  ], mute: { cl: -22, hp: -10, next: 'taijou', out: '答えられないことが、答えになった。' } },
  { id: 'taijou', shot: 'lobby', who: 'sales', text: ['「現場、今日で終わりだって。困るんだよね、ああいうの」', '経歴書を書いたのは、桐谷さんだ。'], picks: [
    { label: '「書いたのは会社です。やりとりは残しています」', hp: 4, flag: 'mamoru', out: '桐谷さんは、急に優しくなった。「次は、ちゃんとやろう。ね？」' },
    { label: '「すみませんでした」', hp: -14, out: '謝る理由が、自分でもわからなかった。経歴書は翌日「開発 3 年」になっていた。' },
  ] },
  { id: 'hyouka', shot: 'hqroom', who: 'boss', rush: 20, text: ['「客先の評判がよくて、単価が 5 万円上がったよ！ おめでとう」', '「で、昇給は月 3,000 円ね。来年もがんばろう」'], picks: [
    { label: '「上がった 5 万円のうち、3,000 円である理由を教えてください」', pay: 15000, hp: 2, flag: 'koushou', out: '基準の紙と、半年の実績を並べた。「……月 15,000 円で、どうかな」。黙っていれば、なかった 12,000 円だ。' },
    { label: '「ありがとうございます！」', pay: 3000, hp: -4, out: '帰り道に計算した。5 万円の 6%。のこりの 94% は、だれの昇給になったのだろう。' },
    { label: '「考えさせてください」', pay: 3000, flag: 'tenshoku', out: '帰りの電車で、初めて求人サイトを開いた。同じ仕事が、年収で 80 万円違った。' },
  ], mute: { pay: 3000, hp: -4, out: '「無言は OK ってことで！」。昇給の話は、40 秒で終わった。' } },
  // ── 8 か月目: 切られる ──
  { id: 'kirare', shot: 'loungeSales', who: 'sales', text: ['「この現場、今月末で終わりです。客先の予算の都合で」', 'あと 9 日。黒田さんは、先月から知っていたらしい。'], picks: [
    { label: '仕事の記録と引きつぎをまとめ、実績として残す', sk: 4, cl: 4, hp: -3, note: 'kirare', flag: 'jisseki', out: 'やったことを数字で書いた 1 枚。次の面談で、もう経験を盛る必要はない。' },
    { label: '「どうして、私が最後に知るんですか」', hp: 1, note: 'kirare', out: '「連絡が 4 社を通るから……」。悪い知らせだけは、商流の深さのぶん遅くなる。' },
    { label: '「はい」とだけ答える', hp: -8, note: 'kirare', out: '最終日、花束は社員の送別会のものだった。入館証を返して、裏口から出た。' },
  ] },
  { id: 'taiki', shot: 'home', who: 'boss', rush: 20, text: ['電話。「次が決まるまで自宅待機ね。その間、給料は半分。有給を使ってくれてもいいよ」', '仕事がないのは、自分のせいだろうか。'], picks: [
    { label: '「会社都合の休みですよね。規則を見せてください」', hp: 2, note: 'taiki', flag: 'mamoru', out: '「……満額で出すよ」。規則には、はじめからそう書いてあった。' },
    { label: '「わかりました、有給を使います」', hp: -7, note: 'taiki', out: '休みたい日のための 10 日が、会社の都合で消えた。' },
    { label: '「半分で大丈夫です」', yen: -97000, hp: -8, note: 'taiki', out: '家賃と食費を払うと、貯金が減りはじめた。求人票には「待機中も安心」と書いてあった。' },
  ], mute: { yen: -97000, hp: -8, note: 'taiki', out: '「じゃ、そういうことで」。電話は切れた。給料は、半分になった。' } },
  // ── 9 か月目: 選べない選択 ──
  { id: 'erabu', shot: 'loungeSales', who: 'sales', rush: 25, text: ['「案件、3 つあるよ。今日中に決めて。断ったら待機ね」'], picks: [
    { label: '開発の補助。通勤 2 時間、手当なし', sk: 10, hp: -10, out: '片道 2 時間の電車で本を読んだ。つらいが、初めて自分の書いたコードが動いた。' },
    { label: '夜勤の監視。月 2 万円の手当つき', yen: 40000, hp: -14, sk: -1, out: '鳴らない電話を、朝まで待つ仕事。3 か月後、経歴書に書けることが何もない。' },
    { label: '「作業内容と時間を書いた条件を、くらべさせてください」', sk: 5, hp: -2, flag: 'mamoru', out: '急に「実はもう 1 つあって」。4 つ目は、在宅可の開発だった。聞いた人にだけ出てくる案件がある。' },
  ], mute: { yen: 20000, hp: -14, out: '迷っている間に「夜勤で出しといたよ」。人生は、営業の締め切りで決まった。' } },
  J('job-leak', '送ってはいけない行は？', '新しい現場では AI を使える。エラーの相談文を送る前に、消すべき行が 1 つある。', ['エラー: 予約の保存に失敗', '発生: 14 時ごろから 3 回', '予約者: 田中 光 090-0000-0000', '画面: 予約の確認', '直前の変更: 日付の形式'], 2, '個人情報を消してから送った。便利な道具ほど、渡すものを選ぶ。', '名前と電話番号が、そのまま送られた。翌朝、セキュリティ窓口に呼ばれた。'),
  // ── 10 か月目: 休めない・誘い ──
  { id: 'netsu', shot: 'home', who: 'sales', rush: 18, text: ['熱が 38.6 度。休むと電話した。', '「えー、今日？ 代わりの人、自分で探せる？ 客先に迷惑かかるんだけど」'], picks: [
    { label: '「休みます。客先への連絡は、会社からお願いします」', hp: 10, note: 'kyuuka', flag: 'mamoru', out: '電話を切って、眠った。現場は、何ごともなく回っていた。' },
    { label: '薬を飲んで出社する', hp: -20, cl: 1, note: 'kyuuka', out: '昼に倒れて、早退。翌週、となりの席の 2 人が休んだ。' },
  ], mute: { hp: -16, note: 'kyuuka', out: '答えられずにいると「じゃ、午後からでいいから！」。電話は切れた。' } },
  { id: 'sasoi', shot: 'lounge', who: 'friend', text: ['「単価を全員に公開している会社です。いまの仕事なら、給料はこの額になります」', '見せられた紙には、月 330,000 円とあった。いまの手取りの話が、急に小さく見える。'], picks: [
    { label: '話を進める。待機中の給料と、下がる条件も聞く', hp: 5, flag: 'offer', out: '「単価が下がれば、給料も下がります」。悪いことも先に言う会社だった。' },
    { label: '自社のサービスを作る会社も受けてみる', sk: 2, hp: -4, flag: 'jisha', out: '面接で聞かれたのは年数ではなく、「何を直しましたか」。盛らない実績だけが、役に立った。' },
    { label: '「今の会社に恩があるので」と断る', hp: -3, out: '「恩って、何をしてもらいました？」。すぐには、思いつかなかった。' },
  ] },
  // ── 11 か月目: 辞める・残る ──
  { id: 'yameru', shot: 'hqroom', who: 'boss', rush: 20, text: ['退職を伝えた。「いま辞めたら損害賠償だよ。この業界、狭いからね」', '机の下で、手がふるえている。'], picks: [
    { label: '「法律と就業規則どおりに進めます。退職届です」', hp: 6, note: 'odoshi', flag: 'yameta', out: '「……わかった」。賠償の話は、二度と出なかった。はじめから、なかったのだ。' },
    { label: '労働局の相談窓口に電話してから、もう一度話す', hp: 8, note: 'odoshi', flag: 'yameta', out: '「まず記録を残してください」。無料の 30 分の電話で、手のふるえが止まった。退職日が決まった。' },
    { label: '「……もう少し、続けます」', hp: -14, note: 'odoshi', out: '「そう言ってくれると思った！」。来月から、この人の下で「リーダー」になる。' },
  ], mute: { hp: -12, note: 'odoshi', out: '言葉が出ない。「じゃ、残るってことで」。退職届は、かばんの中だ。' } },
  { id: 'leader', shot: 'hqroom', who: 'boss', text: ['「来月からリーダーね！ 手当は月 5,000 円。残業代は、立場上つかなくなるけど」'], picks: [
    { label: '「役割と時間が変わらないなら、残業代は必要ですよね」', pay: 5000, hp: 1, flag: 'koe', out: '名前だけの管理職では、残業代はなくせない。「……じゃあ、残業代もつける」' },
    { label: '「がんばります！」', pay: 5000, yen: -40000, hp: -10, over: 40, out: '手当 5,000 円、消えた残業代 45,000 円。昇進して、手取りが減った。' },
  ] },
  J('job-est', '見積もりで抜けている作業は？', '「3 日でできる？」と聞かれた。作業の一覧を見直すと、必要なのに時間が 0 の行が 1 つある。', ['画面を直す … 1 日', '保存の処理を直す … 1 日', '動作の確認 … 0 日', '手順書を直す … 0.5 日', '色の変更（今回は対象外）… 0 日'], 2, '「確認の 1 日を入れて 3.5 日です」。断らず、根拠を出して守った。', '確認が 0 日のまま引き受けた。最後の夜、だれも試していない画面が本番に出た。'),
  // ── 12 か月目: 鏡 ──
  { id: 'mori', shot: 'hq', who: 'kouhai', text: ['新人の森さんが、紙を持ってきた。「この経歴書、開発経験 2 年って……これで合ってますか？」', '桐谷さんが、後ろで片目をつぶった。1 年前の自分が、そこに立っている。'], picks: [
    { label: '「合ってない。いっしょに直そう」', hp: 6, note: 'meibo', flag: 'tomeru', out: '「よかった……」。森さんの肩から力が抜けた。1 年前、自分がほしかった一言だった。' },
    { label: '「みんな通った道だから」', hp: -10, note: 'meibo', flag: 'loop', out: '森さんは小さくうなずいた。その言い方が、桐谷さんにそっくりだった。' },
    { label: '見なかったことにする', hp: -6, note: 'meibo', flag: 'miru', out: '「……ですよね、すみません」。森さんは、来週から一人で現場に立つ。' },
  ] },
  // ── 毎回かわる小さなできごと ──
  { id: 'x-kintai', shot: 'night', who: 'sales', text: ['「勤怠、18 時退勤で出し直してもらえる？ 契約の上限を超えると、客先がいやがるから」'], picks: [
    { label: '「実際の時間で出します」', hp: 1, yen: 9000, flag: 'mamoru', out: '「……まいったな」。数字が残ったから、残業代も残った。' },
    { label: '言われたとおりに直す', hp: -6, over: 12, out: '働いた 12 時間が、消しゴムのように消えた。' },
  ] },
  { id: 'x-shokudou', shot: 'lounge', who: 'none', text: ['社員食堂のレジ。「協力会社の方は、100 円高くなります」', 'うしろの列が、少し静かになった気がした。'], picks: [
    { label: '気にせず、いちばん好きなものを食べる', hp: 5, yen: -900, out: 'カツカレー、850 円。味は、社員と同じだった。' },
    { label: '明日から、机でパンを食べる', hp: -5, yen: 3000, out: '節約にはなった。でも昼の雑談から、仕事の話が入ってこなくなった。' },
  ] },
  { id: 'x-shikaku', shot: 'hq', who: 'boss', text: ['「来月、全員で資格を受けよう！ 受験料 15,000 円は、合格したら半分出すよ」'], picks: [
    { label: '現場で使う分野なら受ける', sk: 6, yen: -7500, hp: -4, out: '合格。会社のサイトに「有資格者 38 名」と載った。昇給は、なかった。' },
    { label: '「会社の指示なら、費用も会社でお願いします」', hp: 1, flag: 'koe', out: '「じゃあ、任意で……」。だれも受けなかった。' },
  ] },
  { id: 'x-pc', shot: 'visit', who: 'leader', text: ['「貸し出しの PC、来週まで届かなくて。今週は、自分の PC でやれない？」'], picks: [
    { label: '「情報が外に出るので、届くまで資料を読みます」', cl: 3, sk: 2, out: '「たしかに、そうですね」。急いでいる人ほど、線を引いてもらうと助かる。' },
    { label: '自分の PC でやる', cl: -7, hp: -4, out: '監査で見つかった。「だれが許可した？」。黒田さんは、目をそらした。' },
  ] },
  { id: 'x-kyujin', shot: 'train', who: 'none', text: ['帰りの電車。スマホに、自社の求人が流れてきた。「平均年収 520 万円！ 残業ほぼなし！ アットホームな職場です！」', '写真の真ん中で笑っているのは、先月辞めた先輩だった。'], picks: [
    { label: '実際の年収と休みを、自分の記録にまとめておく', sk: 1, hp: 1, flag: 'kiroku', out: '書き出すと、会社の言葉と自分の 1 年の差が、はっきり見えた。' },
    { label: 'そっと閉じる', hp: -3, out: '応募者 214 人。教えてあげたくても、方法がない。' },
  ] },
  { id: 'x-yuukyuu', shot: 'visit', who: 'leader', text: ['「有給？ うちはかまいませんが、そちらの会社が『客先の許可を取れ』と言ってましたよ」'], picks: [
    { label: '「理由は書かずに申請します。日程だけ相談させてください」', hp: 9, note: 'kyuuka', out: '休みは取れた。海は、平日でも青かった。' },
    { label: '申請を取り下げる', hp: -7, note: 'kyuuka', out: '残りの有給 10 日。使った人を、見たことがない。' },
  ] },
];
export const beatOf = (id: string) => BEATS.find((b) => b.id === id)!;
const EXTRA = BEATS.filter((b) => b.id.startsWith('x-')).map((b) => b.id);

/** その月に起きること。前の選択で変わる */
export function planOf(s: Story, m: number): string[] {
  const f = s.flags;
  const r = rng(s.seed);
  const pool = EXTRA.map((id) => ({ id, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.id);
  switch (m) {
    case 1: return ['start', 'keireki', 'shozoku', 'mendan'];
    case 2: return ['hitori', 'job-log', 'shiji'];
    case 3: return ['gacha', 'minashi', 'job-code'];
    case 4: return ['shoryu', 'mitsumori', pool[0]];
    case 5: return ['kisha', 'ai', 'job-ai'];
    case 6: return ['enjou', 'shougai', 'kieru'];
    case 7: return [f.mori ? 'bareru' : pool[1], 'hyouka'];
    case 8: return ['kirare', 'taiki'];
    case 9: return ['erabu', 'job-leak', pool.slice(2).find((x) => x !== 'x-pc' && x !== 'x-yuukyuu')!];
    case 10: return ['netsu', 'sasoi'];
    case 11: return [f.offer || f.jisha || f.tenshoku ? 'yameru' : 'leader', 'job-est'];
    default: return ['mori'];
  }
}

export function newStory(seed: number): Story {
  const s: Story = { v: 1, seed: seed >>> 0, m: 1, ids: [], at: 0, phase: 'beat', hp: 85, sk: 8, cl: 40, save: 120000, pay: 243000, over: 0, paid: 0, got: 0, hours: 0, flags: {}, notes: [], out: '', diff: [], fresh: null, end: null, log: [] };
  s.ids = planOf(s, 1);
  return s;
}
/** 客先が払う額。7 か月目に上がり、別の現場に移ると元にもどる */
export const rateOf = (m: number) => FLOW[0].yen + (m === 7 || m === 8 ? 50000 : 0);
/** 答えるまでの秒数。文が長いほど長い */
export const limitOf = (b: Beat) => (b.rush ? Math.max(b.rush, Math.ceil([...b.text, ...b.picks.map((p) => p.label), ...(b.job?.lines ?? [])].join('').length / 7) + 6) : 0);
const clamp = (x: number) => Math.max(0, Math.min(100, x));
export const beatNow = (s: Story) => beatOf(s.ids[s.at]);
export const takeHome = (s: Story) => Math.round((s.pay * 0.8) / 100) * 100;

function apply(s: Story, e: Eff): void {
  const d: [string, number][] = [];
  const add = (k: 'hp' | 'sk' | 'cl', name: string) => {
    if (!e[k]) return;
    const v = clamp(s[k] + e[k]!);
    d.push([name, v - s[k]]);
    s[k] = v;
  };
  add('hp', '心と体');
  add('sk', '実力');
  add('cl', '現場の信頼');
  if (e.yen) (s.save += e.yen, d.push(['お金', e.yen]));
  if (e.pay) (s.pay += e.pay, d.push(['月給', e.pay]));
  if (e.over) (s.over += e.over, s.hours += e.over, d.push(['消えた残業（時間）', e.over]));
  if (e.flag) s.flags[e.flag] = true;
  // 正直に言えたら、水増しのうそは終わる
  if (e.flag === 'honest') delete s.flags.mori;
  s.fresh = e.note && !s.notes.includes(e.note) ? e.note : null;
  if (s.fresh) s.notes.push(s.fresh);
  if (e.next) s.ids.splice(s.at + 1, 0, e.next);
  s.diff = d.filter(([, v]) => v !== 0);
}

/** 選ぶ。-1 = 時間切れ */
export function choose(prev: Story, i: number): Story {
  if (prev.phase !== 'beat') return prev;
  const b = beatNow(prev);
  const s = structuredClone(prev);
  if (b.job) {
    if (i >= b.job.lines.length) return prev;
    const ok = i === b.job.answer;
    apply(s, ok ? { sk: 6, cl: 5, hp: -2 } : { sk: 2, cl: -5, hp: -6 });
    s.out = ok ? b.job.ok : (i < 0 ? '時間切れ。' : '') + b.job.ng;
    s.log.push({ m: s.m, label: `${b.job.title} ${ok ? '○' : '×'}` });
  } else {
    const e = i < 0 ? b.mute : b.picks[i];
    if (!e) return prev;
    apply(s, e);
    s.out = e.out;
    s.log.push({ m: s.m, label: i < 0 ? '（何も言えなかった）' : b.picks[i].label });
  }
  s.phase = 'out';
  return s;
}

function endOf(s: Story): EndId {
  const f = s.flags;
  if (f.yameta) return f.jisha && s.sk >= 30 ? 'jisha' : 'kangen';
  if (f.loop) return 'loop';
  if (f.koe || f.koushou || f.kijun) return 'koe';
  return 'stay';
}

export function next(prev: Story): Story {
  const s = structuredClone(prev);
  s.fresh = null;
  if (s.phase === 'out') {
    if (s.hp <= 0) return { ...s, phase: 'end', end: 'down' };
    s.at++;
    s.phase = s.at < s.ids.length ? 'beat' : 'slip';
    if (s.phase === 'slip') {
      const net = takeHome(s);
      s.paid += rateOf(s.m);
      s.got += net;
      s.save += net - 170000;
    }
    return s;
  }
  if (s.phase === 'slip') {
    if (s.m >= 12) return { ...s, phase: 'end', end: endOf(s) };
    s.m++;
    s.at = 0;
    s.ids = planOf(s, s.m);
    s.phase = 'beat';
    s.hp = clamp(s.hp + 6);
    return s;
  }
  return prev;
}

export const ENDS: Record<EndId, { title: string; text: string[] }> = {
  down: { title: '動けなくなった朝', text: ['アラームは鳴っている。体だけが、起き上がらない。', '会社からの最初の連絡は、「大丈夫？」ではなく「いつ戻れる？」だった。', '倒れる前に休むこと、断ること、相談すること。どれも、弱さではなかった。'] },
  kangen: { title: '単価が見える会社へ', text: ['新しい会社の初日。最初に渡されたのは、自分の単価が書かれた紙だった。', '楽になったわけではない。単価が下がれば、給料も下がる。でも、なぜその金額なのかを、もう想像しなくていい。'] },
  jisha: { title: '自分たちのサービスを作る側へ', text: ['名札に「協力会社」の文字はない。', '面接で効いたのは、盛った年数ではなく、この 1 年で直したものの一覧だった。', 'ある日、客先として SES の新人を迎える。「困ったら、まず私に聞いてください」と言った。'] },
  loop: { title: 'あなたが、次の桐谷さんになった', text: ['森さんは現場で 2 年ぶんのうそを背負い、3 か月後にいなくなった。', '「みんなやってるから」。だれも悪くない顔をして、しくみだけが回りつづける。', '1 年前、自分も同じ言葉を言われた側だった。'] },
  koe: { title: '残って、変える', text: ['会社は、まだ問題だらけだ。それでも、給料の基準は紙になり、聞けば答えが返ってくるようになった。', '辞めた人の数だけ、言えなかった言葉がある。今年は、そのうちのいくつかが声になった。'] },
  stay: { title: '来年も、同じ席で', text: ['何も変わらなかった。変えなくても、毎日は回った。', '経歴書は「開発 3 年」になった。4 月には、また新しい人が入ってくる。'] },
};
export const END_IDS = Object.keys(ENDS) as EndId[];

export function normalizeStory(x: unknown): Story | null {
  const s = x as Story;
  if (!s || typeof s !== 'object' || s.v !== 1 || !Array.isArray(s.ids) || !Array.isArray(s.notes) || !Array.isArray(s.log) || !Array.isArray(s.diff) || !s.flags || typeof s.flags !== 'object') return null;
  if (![s.seed, s.m, s.at, s.hp, s.sk, s.cl, s.save, s.pay, s.over, s.paid, s.got, s.hours].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  if (!['beat', 'out', 'slip', 'end'].includes(s.phase) || s.m < 1 || s.m > 12 || !s.ids.every((id) => BEATS.some((b) => b.id === id)) || !s.notes.every((n) => n in NOTES)) return null;
  if ((s.phase === 'beat' || s.phase === 'out') && !s.ids[s.at]) return null;
  if (s.phase === 'end' && !(s.end && s.end in ENDS)) return null;
  return s;
}
