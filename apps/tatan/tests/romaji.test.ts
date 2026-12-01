import { describe, expect, it } from 'vitest';
import { Matcher, romanize, tokenize, toHiragana } from '../src/lib/romaji.ts';
import { BUSINESS, DAILY, EN_SENTENCES, KEIGO, KIGOU, KODOMO, KOTOWAZA, SHUKATSU, TENKEY } from '../src/data/phrases.ts';

/** 文字列をすべて打って、最後まで打ち終えたか（途中でミスがあれば false） */
function typeAll(reading: string, keys: string, opt: ConstructorParameters<typeof Matcher>[1] = {}): boolean {
  const m = new Matcher(reading, opt);
  for (const k of keys) {
    const r = m.input(k);
    if (r === 'miss') return false;
  }
  return m.done;
}

const accepts = (reading: string, ...ways: string[]) => {
  for (const w of ways) expect(typeAll(reading, w), `${reading} = ${w}`).toBe(true);
};
const rejects = (reading: string, ...ways: string[]) => {
  for (const w of ways) expect(typeAll(reading, w), `${reading} ≠ ${w}`).toBe(false);
};

describe('ローマ字: 基本の打ち方', () => {
  it('五十音（あ〜ん）をすべて打てる', () => {
    accepts('あいうえお', 'aiueo');
    accepts('かきくけこ', 'kakikukeko', 'cakicukeco');
    accepts('さしすせそ', 'sasisuseso', 'sashisuseso', 'sacisuceso');
    accepts('たちつてと', 'tatituteto', 'tachitsuteto');
    accepts('なにぬねの', 'naninuneno');
    accepts('はひふへほ', 'hahihuheho', 'hahifuheho');
    accepts('まみむめも', 'mamimumemo');
    accepts('やゆよ', 'yayuyo');
    accepts('らりるれろ', 'rarirurero');
    accepts('わを', 'wawo');
  });

  it('し = si / shi / ci、ち = ti / chi、つ = tu / tsu、ふ = hu / fu、じ = zi / ji', () => {
    accepts('し', 'si', 'shi', 'ci');
    accepts('ち', 'ti', 'chi');
    accepts('つ', 'tu', 'tsu');
    accepts('ふ', 'hu', 'fu');
    accepts('じ', 'zi', 'ji');
    accepts('か', 'ka', 'ca');
    accepts('く', 'ku', 'cu', 'qu');
    accepts('せ', 'se', 'ce');
    rejects('し', 'xi', 'sy');
  });

  it('濁音・半濁音', () => {
    accepts('がぎぐげご', 'gagigugego');
    accepts('ざじずぜぞ', 'zazizuzezo', 'zajizuzezo');
    accepts('だぢづでど', 'dadidudedo');
    accepts('ばびぶべぼ', 'babibubebo');
    accepts('ぱぴぷぺぽ', 'papipupepo');
    accepts('ゔ', 'vu');
  });

  it('小さい文字は x と l のどちらでも', () => {
    accepts('ぁぃぅぇぉ', 'xaxixuxexo', 'lalilulelo');
    accepts('ゃゅょ', 'xyaxyuxyo', 'lyalyulyo');
    accepts('ゎ', 'xwa', 'lwa');
  });

  it('カタカナはひらがなと同じに打つ。ー は -', () => {
    expect(toHiragana('カタカナ')).toBe('かたかな');
    accepts('コーヒー', 'ko-hi-');
    accepts('ヴァイオリン', 'vaiorinn', 'vuxaiorinn');
  });
});

describe('ローマ字: 拗音', () => {
  it('しゃ = sya / sha / sixya / shilya など', () => {
    accepts('しゃ', 'sya', 'sha', 'sixya', 'shilya', 'cixya');
    accepts('しゅ', 'syu', 'shu');
    accepts('しょ', 'syo', 'sho');
    accepts('しぇ', 'sye', 'she');
  });
  it('ちゃ = tya / cha / cya', () => {
    accepts('ちゃ', 'tya', 'cha', 'cya', 'tixya', 'chixya');
    accepts('ちょ', 'tyo', 'cho', 'cyo');
  });
  it('じゃ = zya / ja / jya', () => {
    accepts('じゃ', 'zya', 'ja', 'jya', 'jixya');
    accepts('じょ', 'zyo', 'jo', 'jyo');
  });
  it('きゃ・にゃ・ひゃ・みゃ・りゃ・ぎゃ・びゃ・ぴゃ', () => {
    accepts('きゃきゅきょ', 'kyakyukyo');
    accepts('にゃにゅにょ', 'nyanyunyo');
    accepts('ひゃみゃりゃ', 'hyamyarya');
    accepts('ぎゃびゃぴゃ', 'gyabyapya');
  });
  it('外来語の音', () => {
    accepts('ふぁ', 'fa', 'fwa', 'huxa', 'fuxa');
    accepts('てぃ', 'thi', 'texi');
    accepts('でぃ', 'dhi');
    accepts('うぃ', 'wi', 'whi', 'uxi');
    accepts('うぇ', 'we', 'whe');
    accepts('うぉ', 'who');
    accepts('とぅ', 'twu');
    accepts('くぁ', 'qa', 'kwa');
    accepts('つぁ', 'tsa');
    accepts('いぇ', 'ye');
  });
});

describe('ローマ字: ん', () => {
  it('nn・xn・n\' はいつでも', () => {
    accepts('ん', 'nn', 'xn', "n'");
    accepts('ほん', 'honn', 'hoxn');
  });
  it('文の最後の ん は n 1 つでは終わらない', () => {
    const m = new Matcher('ほん');
    for (const k of 'hon') m.input(k);
    expect(m.done).toBe(false);
  });
  it('次が子音なら n 1 つでよい（かんじ = kanji）', () => {
    accepts('かんじ', 'kanji', 'kannji', 'kanzi');
    accepts('さんぽ', 'sanpo');
    accepts('しんかんせん', 'sinkansenn', 'shinkansenn');
  });
  it('次が母音・や行・な行なら nn が必要', () => {
    accepts('きんえん', 'kinnenn');
    rejects('きんえん', 'kinenn');
    accepts('こんにちは', 'konnnitiha', 'konnnichiha');
    rejects('こんにちは', 'konnitiha');
    accepts('こんや', 'konnya');
    rejects('こんや', 'konya');
    accepts('ほんの', 'honnno');
  });
  it('n\' で区切れば次が母音でもよい', () => {
    accepts('きんえん', "kin'enn");
  });
  it('ん、 のように記号が続くときは n 1 つでよい', () => {
    accepts('ほん、', 'hon,', 'honn,');
  });
});

describe('ローマ字: っ', () => {
  it('子音を重ねる（きって = kitte）', () => {
    accepts('きって', 'kitte', 'kixtute', 'kiltsute');
    accepts('がっこう', 'gakkou');
    accepts('いっしょ', 'issyo', 'issho');
    accepts('まっちゃ', 'mattya', 'maccha', 'maxtucha');
    accepts('ざっし', 'zassi', 'zasshi');
  });
  it('重ねる子音は、選んだ打ち方の先頭（っち = cchi / tti）', () => {
    accepts('っち', 'tti', 'cchi');
    accepts('っか', 'kka', 'cca');
    rejects('っか', 'kca');
  });
  it('母音の前や文末の っ は xtu / ltu', () => {
    accepts('あっ', 'axtu', 'altu', 'axtsu');
    accepts('っあ', 'xtua');
    rejects('っあ', 'aa');
  });
  it('n は重ねられない（っな = xtuna）', () => {
    accepts('っな', 'xtuna');
    rejects('っな', 'nna');
  });
});

describe('ローマ字: 記号・数字・英字', () => {
  it('、。！？「」 は半角の , . ! ? [ ]', () => {
    accepts('はい、そう。', 'hai,sou.');
    accepts('えっ！？', 'extu!?');
    accepts('「あ」', '[a]');
  });
  it('全角数字は半角で打つ', () => {
    accepts('１２３', '123');
  });
  it('英語は大文字と小文字を区別する（設定で区別しない）', () => {
    accepts('Hello', 'Hello');
    rejects('Hello', 'hello');
    expect(typeAll('Hello', 'hello', { caseSensitive: false })).toBe(true);
  });
  it('かなは大文字で打っても通る（Caps Lock）', () => {
    accepts('かな', 'KANA');
  });
  it('漢字は打てない文字として除く', () => {
    const t = tokenize('あ漢い');
    expect(t.unsupported).toEqual(['漢']);
    expect(t.units.map((u) => u.kana).join('')).toBe('あい');
  });
});

describe('ローマ字: ガイドと次のキー', () => {
  it('ガイドは既定で短い打ち方。ヘボン式寄りにもできる', () => {
    expect(romanize('しんかんせん')).toBe('sinkansenn');
    expect(romanize('しんかんせん', 'hepburn')).toBe('shinkansenn');
    expect(romanize('ちゃっと')).toBe('tyatto');
    expect(romanize('ちゃっと', 'hepburn')).toBe('chatto');
  });
  it('打ち始めた打ち方にガイドが合わせる（shi と打てば残りは i）', () => {
    const m = new Matcher('しか');
    m.input('s');
    m.input('h');
    expect(m.guide()).toEqual({ done: 'sh', rest: 'ika' });
    expect(m.nextKey()).toBe('i');
  });
  it('自分の打ち方を覚えて、次からガイドに使う', () => {
    const m = new Matcher('しち');
    for (const k of 'shichi') m.input(k);
    const learned = m.learnedFromTyped();
    expect(learned).toEqual({ し: 'shi', ち: 'chi' });
    expect(new Matcher('ちし', { learned }).guide().rest).toBe('chishi');
  });
  it('ミスしても進まない', () => {
    const m = new Matcher('か');
    expect(m.input('x')).toBe('miss');
    expect(m.guide().done).toBe('');
    expect(m.input('k')).toBe('ok');
    expect(m.input('a')).toBe('done');
  });
  it('accepts は状態を変えない', () => {
    const m = new Matcher('かんじ');
    for (const k of 'kan') m.input(k);
    expect(m.accepts('j')).toBe(true);
    expect(m.accepts('a')).toBe(false);
    expect(m.guide().done).toBe('kan');
  });
  it('かなの色分け用に、打ち終えたよみの文字数がわかる', () => {
    const m = new Matcher('きって');
    for (const k of 'kit') m.input(k);
    expect(m.kanaDone()).toBe(1);
    m.input('t');
    expect(m.kanaDone()).toBe(1);
    m.input('e');
    expect(m.kanaDone()).toBe(3);
  });
});

describe('お題: すべてガイドどおりに最後まで打てる', () => {
  const all: [string, string, boolean][] = [
    ...[...DAILY, ...KOTOWAZA, ...BUSINESS, ...KEIGO, ...SHUKATSU, ...KODOMO].map((p) => [p.t, p.r ?? p.t, true] as [string, string, boolean]),
    ...[...KIGOU, ...TENKEY, ...EN_SENTENCES].map((s) => [s, s, false] as [string, string, boolean]),
  ];
  it.each(all)('%s', (_t, r) => {
    const m = new Matcher(r);
    expect(m.unsupported).toEqual([]);
    const g = m.guide().rest;
    expect(typeAll(r, g)).toBe(true);
    // ヘボン式でも
    expect(typeAll(r, new Matcher(r, { style: 'hepburn' }).guide().rest)).toBe(true);
  });
});
