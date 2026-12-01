// かな（ひらがな・カタカナ）→ ヘボン式ローマ字の補助変換。
// メニュー表記向けの簡略形: 長音記号「ー」と、オ段＋「う」の「う」は省く（らーめん→ramen、しょうゆ→shoyu）。
// 漢字・英数字などかな以外が混じる場合は null を返す（中途半端に変換しない）。

const BASE: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa', ゔ: 'vu',
};

const YOON_HEAD: Record<string, string> = {
  き: 'ky', ぎ: 'gy', し: 'sh', じ: 'j', ち: 'ch', ぢ: 'j', に: 'ny', ひ: 'hy',
  び: 'by', ぴ: 'py', み: 'my', り: 'ry',
};
const YOON_TAIL: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };

// 外来語でよく使う小書き母音の組み合わせ（ティ、ファ など）
const EXTENDED: Record<string, string> = {
  てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  しぇ: 'she', じぇ: 'je', ちぇ: 'che',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
};

function toHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function kanaToRomaji(input: string): string | null {
  const src = toHiragana(input.trim().normalize('NFC'));
  if (src === '') return '';
  if (!/^[ぁ-ゖー\s　・]+$/.test(src)) return null;

  const sylls: string[] = [];
  let sokuon = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const next = src[i + 1];
    if (c === 'ー') continue; // 長音は省く
    if (c === ' ' || c === '　' || c === '・') {
      sylls.push(' ');
      continue;
    }
    if (c === 'っ') {
      sokuon = true;
      continue;
    }
    let r: string;
    if (next && EXTENDED[c + next]) {
      r = EXTENDED[c + next];
      i++;
    } else if (next && YOON_HEAD[c] && YOON_TAIL[next]) {
      r = YOON_HEAD[c] + YOON_TAIL[next];
      i++;
    } else {
      r = BASE[c];
      if (r === undefined) return null;
    }
    // オ段の後の「う」は省く（しょう→sho、とう→to）
    if (c === 'う' && sylls.length > 0 && sylls[sylls.length - 1].endsWith('o') && !sokuon) continue;
    if (sokuon) {
      sokuon = false;
      if (r.startsWith('ch')) r = 't' + r;
      else if (/^[bcdfghjklmpqrstvwxyz]/.test(r)) r = r[0] + r;
    }
    sylls.push(r);
  }
  // 「ん」は b/m/p の前で m
  for (let i = 0; i < sylls.length - 1; i++) {
    if (sylls[i] === 'n' && /^[bmp]/.test(sylls[i + 1])) sylls[i] = 'm';
  }
  return sylls.join('').replace(/\s+/g, ' ').trim();
}
