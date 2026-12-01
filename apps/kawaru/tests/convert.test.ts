import { describe, expect, it } from 'vitest';
import { changeCase, identCase } from '../src/lib/case.ts';
import { hiraToKata, kataToHira, swapKana } from '../src/lib/kana.ts';
import { arabicToKansuji, kansujiToArabic, parseKansuji, toKansujiUnit } from '../src/lib/kansuji.ts';
import { KYUJI_PAIRS, VARIANT_PAIRS, toKyujitai, toShinjitai } from '../src/lib/kyuji.ts';
import { kanaToRomaji, romajiToKana, type RomajiOpts } from '../src/lib/romaji.ts';
import { toHankaku, toZenkaku, WIDTH_ALL } from '../src/lib/width.ts';

describe('全角⇔半角', () => {
  it('英数字・記号・スペース・カナを往復できる', () => {
    const half = 'ABC xyz 0123 !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~ ｱｲｳｶﾞﾊﾟｳﾞｧｯｰ｡｢｣､･';
    const full = toZenkaku(half);
    expect(full).toBe('ＡＢＣ\u3000ｘｙｚ\u3000０１２３\u3000！＂＃＄％＆＇（）＊＋，－．／：；＜＝＞？＠［＼］＾＿｀｛｜｝～\u3000アイウガパヴァッー。「」、・');
    expect(toHankaku(full)).toBe(half);
  });

  it('種類ごとに選べる（英数字だけ・記号だけ・カナだけ・スペースだけ）', () => {
    const s = 'ＡＢ１\u3000（ｶﾞ）カ';
    expect(toHankaku(s, { ...WIDTH_ALL, symbol: false, kana: false, space: false })).toBe('AB1\u3000（ｶﾞ）カ');
    expect(toHankaku(s, { alnum: false, symbol: true, kana: false, space: false })).toBe('ＡＢ１\u3000(ｶﾞ)カ');
    expect(toHankaku(s, { alnum: false, symbol: false, kana: true, space: false })).toBe('ＡＢ１\u3000（ｶﾞ）ｶ');
    expect(toHankaku(s, { alnum: false, symbol: false, kana: false, space: true })).toBe('ＡＢ１ （ｶﾞ）カ');
    expect(toZenkaku('ｶﾞ', { alnum: true, symbol: true, kana: false, space: true })).toBe('ｶﾞ');
  });

  it('濁点・半濁点: 半角の濁点は 1 文字にまとめ、全角は 2 文字に分ける。結合用の濁点も扱う', () => {
    expect(toZenkaku('ﾊﾞﾋﾟﾌﾞﾍﾟﾎﾞ ｳﾞ ﾜﾞ')).toBe('バピブペボ\u3000ヴ\u3000ヷ');
    expect(toHankaku('ヴヷヺ')).toBe('ｳﾞﾜﾞｦﾞ');
    // カ + 結合用の濁点（U+3099）
    expect(toHankaku('カ\u3099')).toBe('ｶﾞ');
    expect(toZenkaku('ｶ\u3099')).toBe('ガ');
    // 濁点の付かない文字の後ろの濁点はそのまま
    expect(toZenkaku('ｱﾞ')).toBe('ア゛');
  });

  it('サロゲートペア・絵文字・漢字・ひらがなはそのまま', () => {
    const s = '𠮷野家 🍣 ｱ 👨‍👩‍👧 か';
    expect(toHankaku(toZenkaku(s))).toBe(s);
    expect(toZenkaku('𠮷A')).toBe('𠮷Ａ');
  });

  it('空文字', () => {
    expect(toZenkaku('')).toBe('');
    expect(toHankaku('')).toBe('');
  });
});

describe('ひらがな⇔カタカナ', () => {
  it('往復できる（ゔ・ゝゞ・小さい文字も）', () => {
    const h = 'あいうえお がぎぐ ぱぴぷ ぁぃぅぇぉっゃゅょゎ ゔ ゝゞ ゕゖ';
    const k = hiraToKata(h);
    expect(k).toBe('アイウエオ ガギグ パピプ ァィゥェォッャュョヮ ヴ ヽヾ ヵヶ');
    expect(kataToHira(k)).toBe(h);
  });

  it('長音・中黒・カタカナだけの文字（ヷ）・漢字はそのまま', () => {
    expect(kataToHira('コーヒー・ヷ・東京')).toBe('こーひー・ヷ・東京');
  });

  it('半角カナもひらがなにできる（選ばなければそのまま）', () => {
    expect(kataToHira('ﾃﾞｰﾀ')).toBe('でーた');
    expect(kataToHira('ﾃﾞｰﾀ', { halfKana: false })).toBe('ﾃﾞｰﾀ');
  });

  it('結合用の濁点は崩れない', () => {
    expect(hiraToKata('か\u3099')).toBe('カ\u3099');
    expect(swapKana('あア')).toBe('アあ');
  });
});

describe('大文字⇔小文字', () => {
  it('全角の英字も変わる', () => {
    expect(changeCase('Hello ｗｏｒｌｄ', 'upper')).toBe('HELLO ＷＯＲＬＤ');
    expect(changeCase('HELLO ＷＯＲＬＤ', 'lower')).toBe('hello ｗｏｒｌｄ');
  });
  it('単語の先頭・文の先頭・入れかえ', () => {
    expect(changeCase("hello WORLD it's me", 'title')).toBe("Hello World It's Me");
    expect(changeCase('hello. WORLD! yes', 'sentence')).toBe('Hello. World! Yes');
    expect(changeCase('Hello', 'swap')).toBe('hELLO');
  });
  it('camelCase・snake_case などは、どの形からでも変換できる', () => {
    const src = 'user_name\nget-item-list\nMaxRetryCount\nHTTPServer';
    expect(identCase(src, 'camel')).toBe('userName\ngetItemList\nmaxRetryCount\nhttpServer');
    expect(identCase(src, 'snake')).toBe('user_name\nget_item_list\nmax_retry_count\nhttp_server');
    expect(identCase(src, 'constant')).toBe('USER_NAME\nGET_ITEM_LIST\nMAX_RETRY_COUNT\nHTTP_SERVER');
    expect(identCase(src, 'kebab')).toBe('user-name\nget-item-list\nmax-retry-count\nhttp-server');
    expect(identCase(src, 'pascal')).toBe('UserName\nGetItemList\nMaxRetryCount\nHttpServer');
    expect(identCase('', 'camel')).toBe('');
  });
});

describe('ローマ字', () => {
  const H: RomajiOpts = { style: 'hepburn', long: 'keep', case: 'lower' };
  it('ヘボン式: し・ち・つ・ふ・じ、拗音、促音、撥音', () => {
    expect(kanaToRomaji('しちつふじ', H)).toBe('shichitsufuji');
    expect(kanaToRomaji('きゃしゅちょじゃ', H)).toBe('kyashuchoja');
    expect(kanaToRomaji('がっこう まっちゃ', H)).toBe('gakkou matcha');
    expect(kanaToRomaji('しんいち こんや', H)).toBe("shin'ichi kon'ya");
    expect(kanaToRomaji('カタカナ', H)).toBe('katakana');
  });
  it('訓令式', () => {
    expect(kanaToRomaji('しちつふじ しゃちゃじゃ まっちゃ', { ...H, style: 'kunrei' })).toBe('sitituhuzi syatyazya mattya');
  });
  it('パスポート式: 長音を書かず、b・m・p の前の ん は m、大文字', () => {
    expect(kanaToRomaji('さとう ようこ', { ...H, style: 'passport', case: 'upper' })).toBe('SATO YOKO');
    expect(kanaToRomaji('おおの しんばし なんば', { ...H, style: 'passport', case: 'upper' })).toBe('ONO SHIMBASHI NAMBA');
    expect(kanaToRomaji('ゆうき', { ...H, style: 'passport', case: 'upper' })).toBe('YUKI');
  });
  it('マクロン・長音記号・単語の先頭を大文字', () => {
    expect(kanaToRomaji('とうきょう', { ...H, long: 'macron' })).toBe('tōkyō');
    expect(kanaToRomaji('ラーメン', H)).toBe('raamen');
    expect(kanaToRomaji('ラーメン', { ...H, long: 'macron' })).toBe('rāmen');
    expect(kanaToRomaji('やまだ たろう', { ...H, case: 'capital' })).toBe('Yamada Tarou');
  });
  it('ワープロ式（キー入力の形）', () => {
    expect(kanaToRomaji('こんにちは をかし ぢ', { ...H, style: 'wapuro' })).toBe('konnnichiha wokashi di');
    expect(kanaToRomaji('あっ', { ...H, style: 'wapuro' })).toBe('axtu');
  });
  it('かな以外（漢字・英数字・記号・絵文字）はそのまま', () => {
    expect(kanaToRomaji('東京タワー 333m 🗼', H)).toBe('東京tawaa 333m 🗼');
  });
  it('ローマ字 → かな: どの書き方でも読める', () => {
    expect(romajiToKana('konnichiha')).toBe('こんにちは');
    expect(romajiToKana('shinbun shimbun sinbun')).toBe('しんぶん しんぶん しんぶん');
    expect(romajiToKana('gakkou matcha mattya')).toBe('がっこう まっちゃ まっちゃ');
    expect(romajiToKana("kon'ya konnyaku")).toBe('こんや こんにゃく');
    expect(romajiToKana('konna')).toBe('こんな');
    expect(romajiToKana('ra-men', 'kata')).toBe('ラーメン');
    expect(romajiToKana('Tōkyō')).toBe('とうきょう');
    expect(romajiToKana('TOKYO')).toBe('ときょ');
    expect(romajiToKana('fairu tyotto')).toBe('ふぁいる ちょっと');
  });
  it('往復（ヘボン式 → かな）', () => {
    for (const s of ['さくら', 'きょうと', 'ほっかいどう', 'しんじゅく', 'ちゃんぽん', 'ふじさん', 'じゅんいち']) {
      expect(romajiToKana(kanaToRomaji(s, H))).toBe(s);
      expect(romajiToKana(kanaToRomaji(s, { ...H, style: 'kunrei' }))).toBe(s);
      // ワープロ式の nn + 母音（junnichi）は、ヘボン式の書き方（minna = みんな）と区別できないので除く
      if (s !== 'じゅんいち') expect(romajiToKana(kanaToRomaji(s, { ...H, style: 'wapuro' }))).toBe(s);
    }
  });
});

describe('旧字体⇔新字体', () => {
  it('代表的なものを変換し、往復できる', () => {
    expect(toShinjitai('舊字體の國語辭典、櫻の學校')).toBe('旧字体の国語辞典、桜の学校');
    expect(toKyujitai('旧字体の国語辞典、桜の学校')).toBe('舊字體の國語辭典、櫻の學校');
  });
  it('人名の異体字は新字体の向きだけ（富 → 冨 にはしない）', () => {
    expect(toShinjitai('髙橋 山﨑 渡邉')).toBe('高橋 山崎 渡辺');
    expect(toKyujitai('富士山')).toBe('富士山');
  });
  it('表に重複・同じ字の組がない', () => {
    const olds = KYUJI_PAIRS.map((p) => p[0]);
    expect(new Set(olds).size).toBe(olds.length);
    for (const [o, n] of [...KYUJI_PAIRS, ...VARIANT_PAIRS]) expect(o).not.toBe(n);
    expect(KYUJI_PAIRS.length).toBeGreaterThan(300);
  });
  it('サロゲートペアの漢字（𠮷）は崩れない', () => {
    expect(toShinjitai('𠮷國')).toBe('𠮷国');
  });
});

describe('漢数字⇔算用数字', () => {
  it('位取り・1 けたずつ・混在を読む', () => {
    expect(parseKansuji('二千二十六')).toBe(2026n);
    expect(parseKansuji('二〇二六')).toBe(2026n);
    expect(parseKansuji('十')).toBe(10n);
    expect(parseKansuji('百十一')).toBe(111n);
    expect(parseKansuji('一億二千三百四十五万六千七百八十九')).toBe(123456789n);
    expect(parseKansuji('3万5千')).toBe(35000n);
    expect(parseKansuji('1,000万')).toBe(10000000n);
    expect(parseKansuji('壱萬')).toBe(10000n);
    expect(parseKansuji('一兆')).toBe(10n ** 12n);
  });
  it('文中の漢数字を変換', () => {
    expect(kansujiToArabic('令和八年十二月一日')).toBe('令和8年12月1日');
    expect(kansujiToArabic('三万五千円', { comma: true })).toBe('35,000円');
    expect(kansujiToArabic('12 個')).toBe('12 個');
  });
  it('数字 → 漢数字（位取り・1 けたずつ・小数・全角）', () => {
    expect(arabicToKansuji('2026年12月1日')).toBe('二千二十六年十二月一日');
    expect(arabicToKansuji('2026年', 'digit')).toBe('二〇二六年');
    expect(arabicToKansuji('10000 と 1,234,567')).toBe('一万 と 百二十三万四千五百六十七');
    expect(arabicToKansuji('3.14')).toBe('三・一四');
    expect(arabicToKansuji('０')).toBe('〇');
  });
  it('往復（0〜大きな数）', () => {
    for (const n of [0n, 1n, 10n, 11n, 20n, 101n, 1000n, 1001n, 10000n, 10010n, 99999999n, 100000000n, 123456789012345n]) {
      expect(parseKansuji(toKansujiUnit(n))).toBe(n);
    }
  });
});
