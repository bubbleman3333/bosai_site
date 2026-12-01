/** 干支（十干十二支）。DOM に触れない純粋な関数だけ */
export const JIKKAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const JIKKAN_YOMI = ['きのえ', 'きのと', 'ひのえ', 'ひのと', 'つちのえ', 'つちのと', 'かのえ', 'かのと', 'みずのえ', 'みずのと'];
export const JUNISHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const JUNISHI_YOMI = ['ね', 'うし', 'とら', 'う', 'たつ', 'み', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'い'];
export const ANIMAL = ['ねずみ', 'うし', 'とら', 'うさぎ', 'たつ（竜）', 'へび', 'うま', 'ひつじ', 'さる', 'にわとり', 'いぬ', 'いのしし'];

export type Eto = { year: number; kan: string; shi: string; kanshi: string; yomi: string; shiYomi: string; animal: string; index: number };

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** 西暦の年の干支（1984 = 甲子 を基準。年の区切りは 1 月 1 日として扱う） */
export function etoOf(year: number): Eto {
  const k = mod(year - 4, 10);
  const s = mod(year - 4, 12);
  return {
    year,
    kan: JIKKAN[k],
    shi: JUNISHI[s],
    kanshi: JIKKAN[k] + JUNISHI[s],
    yomi: `${JIKKAN_YOMI[k]}${JUNISHI_YOMI[s]}`,
    shiYomi: JUNISHI_YOMI[s],
    animal: ANIMAL[s],
    index: s,
  };
}

/**
 * 満年齢から生まれ年を出す。基準日にその年の誕生日を迎えていれば 基準年 − 年齢、まだなら 1 年前。
 * 1 月 1 日〜誕生日前の人は、早生まれかどうかに関係なく「生まれた年（1 月 1 日区切り）」で干支を決める。
 */
export function birthYearFromAge(age: number, ref: Date, hadBirthday: boolean): number {
  return ref.getFullYear() - age - (hadBirthday ? 0 : 1);
}

/** その年の年男・年女（数え年でなく、その年に迎える満年齢）。若い順 */
export function toshiotoko(year: number, maxAge = 120): { birthYear: number; age: number }[] {
  const out: { birthYear: number; age: number }[] = [];
  for (let age = 12; age <= maxAge; age += 12) out.push({ birthYear: year - age, age });
  return out;
}
