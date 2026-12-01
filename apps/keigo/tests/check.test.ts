import { describe, expect, it } from 'vitest';
import { RULES, SAMPLE_TEXT, applyAll, applyFix, checkText, countText, segments } from '../src/lib/check.ts';

const found = (t: string) => checkText(t).map((f) => f.rule);
const fix1 = (t: string) => checkText(t)[0]?.fixes[0];

describe('文章チェック: 見つけるもの', () => {
  it.each([
    ['社長がおっしゃられました。', 'ossharareru', 'おっしゃいました'],
    ['資料をご覧になられましたか。', 'o-ninarareru', 'ご覧になりました'],
    ['お客様がお見えになられた。', 'o-ninarareru', 'お見えになった'],
    ['どうぞお召し上がりになられてください。', 'o-ninarareru', 'お召し上がりになって'],
    ['もう召し上がられましたか。', 'meshiagarareru', '召し上がりました'],
    ['企画書を拝見させていただきました。', 'hai-sasete', '拝見しました'],
    ['明日お伺いさせていただきます。', 'oukagai-sasete', '伺います'],
    ['社長様によろしく。', 'yakushoku-sama', '社長'],
    ['関係者各位様', 'kakui-sama', '各位'],
    ['株式会社サンプル 御中 田中様', 'onchu-sama', '田中様'],
    ['先ほど部長が申されたとおり', 'mousareru', 'おっしゃった'],
    ['皆様が参られました。', 'mairareru', 'いらっしゃいました'],
    ['資料を拝見してください。', 'haiken-kudasai', 'ご覧ください'],
    ['受付で伺ってください。', 'ukagatte-kudasai', 'お尋ねください'],
    ['内容をご確認してください。', 'go-shite-kudasai', 'ご確認ください'],
    ['こちらでお待ちしてください。', 'o-shite-kudasai', 'お待ちください'],
    ['どなたでもご利用できます。', 'go-dekiru', 'ご利用になれます'],
    ['お求めやすい価格です。', 'omotomeyasui', 'お求めになりやすい'],
    ['田中様はおりますか。', 'sama-orimasuka', '様はいらっしゃいますか'],
    ['弊社の田中さんが伺います。', 'miuchi-keishou', '弊社の田中'],
    ['以上でよろしかったでしょうか。', 'yoroshikatta', 'よろしいでしょうか'],
    ['一万円からお預かりします。', 'enkara', '円お預かり'],
    ['こちらが資料になります。', 'ninarimasu', 'こちらが資料でございます'],
    ['資料のほうをお送りします。', 'nohou', '資料を'],
    ['この日程で大丈夫でしょうか。', 'daijoubu', 'よろしいでしょうか'],
    ['来週という形でお願いします。', 'katachi', 'で'],
    ['お名前様をご記入ください。', 'onamaesama', 'お名前'],
    ['了解っす。', 'ssu', 'です'],
    ['明日は来れますか。', 'ranuki', '来られます'],
    ['どこで見れますか。', 'ranuki', '見られます'],
    ['会議には出れません。', 'ranuki', '出られません'],
    ['今週中に決めれる？', 'ranuki', '決められる'],
    ['昼は食べれた？', 'ranuki', '食べられた'],
    ['役不足ですが頑張ります。', 'yakubusoku', '力不足ですが'],
    ['汚名挽回したい。', 'omei-bankai', '汚名返上'],
    ['的を得た意見。', 'mato-eru', '的を射た'],
    ['取り付く暇もない。', 'toritsuku', '取り付く島'],
    ['押しも押されぬ存在。', 'oshimo', '押しも押されもせぬ'],
    ['お体ご自愛ください。', 'karada-jiai', 'ご自愛'],
    ['まず最初にご報告します。', 'kasane', '最初に'],
    ['了解しました。', 'ryoukai', '承知しました'],
    ['ご苦労様です。', 'gokurou', 'お疲れ様'],
    ['なるほどですね。', 'naruhodo', 'おっしゃるとおりです'],
    ['参考になりました。', 'sankou', '大変勉強になりました'],
    ['すいません。', 'sumimasen', '申し訳ございません'],
    ['お世話様です。', 'osewasama', 'お世話になっております'],
    ['わかりました。', 'wakarimashita', '承知しました'],
    ['それはできません。', 'dekimasen', 'いたしかねます'],
    ['これでいいですか。', 'iidesuka', 'よろしいでしょうか'],
    ['この案はどうですか。', 'doudesuka', 'いかがでしょうか'],
    ['本日はお休みをいただいております。', 'oyasumi-itadaku', '休暇を取って'],
    ['ちょっと待ってください。', 'chotto', '少々'],
    ['あとで送ります。', 'atode', '後ほど'],
    ['さっき届きました。', 'sakki', '先ほど'],
    ['こっちに来てください。', 'kocchi', 'こちら'],
    ['あしたは休みです。', 'hiduke', '明日（みょうにち）'],
    ['とりあえず送ります。', 'slang', 'まずは'],
    ['いいじゃないですか。', 'ja', 'ではないですか'],
    ['資料を作ってます。', 'inuki', 'っています'],
  ])('%s → %s', (text, rule, fix) => {
    const fs = checkText(text);
    const f = fs.find((x) => x.rule === rule);
    expect(f, JSON.stringify(fs.map((x) => x.rule))).toBeTruthy();
    expect(f!.fixes.join('／')).toContain(fix);
  });

  it('「させていただく」は 3 回目から多用として知らせる', () => {
    expect(found('説明させていただきます。確認させていただきます。')).not.toContain('sasete-tayou');
    const fs = checkText('説明させていただきます。確認させていただきます。報告させていただきます。');
    expect(fs.filter((f) => f.rule === 'sasete-tayou')).toHaveLength(1);
  });
});

describe('文章チェック: 誤検出しない例', () => {
  it.each([
    '来れば間に合います。',
    '書類を封筒に入れる。',
    '忘れることのないように。',
    '見れば分かるとおりです。'.replace('分かる', 'すぐ'),
    'おっしゃるとおりです。',
    'お見えになりました。',
    'ご覧ください。',
    '拝見しました。',
    '部長になられるそうです。',
    'お客様になられる方へ。',
    'お客様にお話しになりました。',
    'AよりBのほうが安いです。',
    '力不足ですが、精いっぱい務めます。',
    '的を射たご指摘です。',
    '書類を捨てます。',
    '後輩を育てています。',
    '会場までご案内できます。',
    '承知しました。',
    'かわいいですね。',
    'よろしいでしょうか。',
    '受け入れることにしました。',
    '担当者が出られない場合は代わりの者が伺います。',
    '機能を確認しました。',
    'お召し上がりください。',
    '株式会社サンプル 御中',
    '弊社のお客様にご案内します。',
    '御社のますますのご発展をお祈り申し上げます。',
  ])('%s', (text) => {
    expect(checkText(text).map((f) => `${f.rule}:${f.text}`)).toEqual([]);
  });
});

describe('文章チェック: しくみ', () => {
  it('すべての規則に id・説明・g フラグがあり、id は重複しない', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    for (const r of RULES) {
      expect(r.re.flags).toContain('g');
      expect(r.note).toMatch(/。$/);
    }
    expect(RULES.length).toBeGreaterThanOrEqual(45);
  });

  it('重なったときは誤り（warn）を優先し、見つけたものは位置の順に並ぶ', () => {
    const fs = checkText('どなたでもご利用できません。');
    expect(fs).toHaveLength(1);
    expect(fs[0].rule).toBe('go-dekiru');
    const s = checkText(SAMPLE_TEXT);
    for (let i = 1; i < s.length; i++) expect(s[i].start).toBeGreaterThanOrEqual(s[i - 1].end);
  });

  it('例文には各種の誤りが入っている（画面の「例文を入れる」用）', () => {
    const kinds = new Set(checkText(SAMPLE_TEXT).map((f) => f.kind));
    for (const k of ['nijuu', 'goyou', 'ranuki', 'imi', 'shitsurei', 'baito']) expect(kinds).toContain(k);
  });

  it('置き換え: 1 か所・まとめて（warn だけ）', () => {
    const t = '社長がおっしゃられました。了解しました。';
    const f = checkText(t)[0];
    expect(applyFix(t, f, f.fixes[0])).toBe('社長がおっしゃいました。了解しました。');
    expect(applyFix('別の文', f, 'x')).toBe('別の文');
    const all = applyAll('社長がおっしゃられました。会議に出れません。了解しました。');
    expect(all).toEqual({ text: '社長がおっしゃいました。会議に出られません。了解しました。', count: 2 });
    expect(applyAll('了解しました。', false).text).toBe('承知しました。');
  });

  it('ハイライト用の分割は元の文に戻る', () => {
    const fs = checkText(SAMPLE_TEXT);
    const seg = segments(SAMPLE_TEXT, fs);
    expect(seg.map((s) => s.text).join('')).toBe(SAMPLE_TEXT);
    expect(seg.filter((s) => s.finding)).toHaveLength(fs.length);
  });

  it('文字数（改行を除く）・空白を除いた文字数・行数', () => {
    expect(countText('あい う\nえお')).toEqual({ chars: 6, noSpace: 5, lines: 2 });
    expect(countText('')).toEqual({ chars: 0, noSpace: 0, lines: 0 });
    expect(countText('😀')).toEqual({ chars: 1, noSpace: 1, lines: 1 });
  });

  it('fix1 ヘルパーの確認', () => {
    expect(fix1('会議に来れない')).toBe('来られない');
  });
});
