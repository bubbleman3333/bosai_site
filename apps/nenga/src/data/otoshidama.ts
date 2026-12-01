/**
 * お年玉の金額の目安。公的な基準や統計はないため「一般的な目安」として示す（出典: 一般にいわれる金額の幅）。
 */
export type OtoshidamaRow = { id: string; label: string; min: number; max: number; ages: [number, number]; note: string };

export const OTOSHIDAMA: OtoshidamaRow[] = [
  { id: 'baby', label: '0〜2 歳', ages: [0, 2], min: 0, max: 1000, note: 'あげない家庭も多い。お菓子やおもちゃで代えることも' },
  { id: 'preschool', label: '3〜5 歳（未就学）', ages: [3, 5], min: 500, max: 1000, note: '硬貨より、ポチ袋に入れたお札のほうがわかりやすいことも' },
  { id: 'elem-low', label: '小学 1〜3 年生', ages: [6, 8], min: 1000, max: 3000, note: '' },
  { id: 'elem-high', label: '小学 4〜6 年生', ages: [9, 11], min: 3000, max: 5000, note: '' },
  { id: 'junior', label: '中学生', ages: [12, 14], min: 5000, max: 5000, note: '5,000 円がよくいわれる目安' },
  { id: 'high', label: '高校生', ages: [15, 17], min: 5000, max: 10000, note: '' },
  { id: 'univ', label: '大学生・専門学校生', ages: [18, 22], min: 10000, max: 10000, note: '社会人になったらあげない家庭が多い' },
];

export function otoshidamaFor(age: number): OtoshidamaRow | null {
  return OTOSHIDAMA.find((r) => age >= r.ages[0] && age <= r.ages[1]) ?? null;
}

export const OTOSHIDAMA_TIPS: string[] = [
  '金額は親族の間で事前にそろえておくと、気まずくなりにくいです。きょうだいの年齢に応じて差をつけるのが一般的です。',
  '「4」「9」のつく金額（4,000 円・9,000 円）は避けるのが一般的です。',
  'お札は新札を用意し、肖像が表になるように左・右・左の順で三つ折りにしてポチ袋に入れます。',
  '目上の人の子どもに渡すのは問題ありませんが、目上の人本人（親など）に渡すときは「お年玉」ではなく「お年賀」と書きます。',
  '喪中でも、お年玉は「お小遣い」「文具代」などの名目で渡すことがあります。',
];
