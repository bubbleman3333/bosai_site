import type { AxisId, CompanyId, Grade, PersonId, ProjectId, SkillId, Skills, Who } from './types.ts';

export const SKILLS: Record<SkillId, { name: string; desc: string }> = {
  chousa: { name: '調べる力', desc: 'ログやデータから原因を絞りこむ' },
  jissou: { name: 'コードを読む力', desc: 'コードや手順書の間違いに気づく' },
  test: { name: '確かめる力', desc: '仕様どおりか、境目まで試す' },
  sekkei: { name: '見積もる力', desc: '影響範囲と日数を読む' },
  kaiwa: { name: '伝える力', desc: '報告・相談・調整' },
  ai: { name: 'AI を使う力', desc: '任せる範囲を決め、答えを検算する' },
};
export const SKILL_ORDER = Object.keys(SKILLS) as SkillId[];

export const AXES: Record<AxisId, { name: string; desc: string }> = {
  hou: { name: '報連相', desc: '悪い知らせほど早く、相手が動ける形で伝える' },
  mamoru: { name: '守る', desc: '情報・契約・ルールの線を越えない' },
  jisou: { name: '自走', desc: '自分で確かめ、次の一手を出す' },
  mitate: { name: '見立て', desc: '優先順位と現実的な見通しを示す' },
  taichou: { name: '体調管理', desc: '続けて働ける状態を保つ' },
};
export const AXIS_ORDER = Object.keys(AXES) as AxisId[];

export type Person = { id: PersonId; name: string; age: number; years: string; desc: string; lv: number; skills: Skills; tanka: number; salary: number; living: number };
/** 金額はすべてゲーム内の架空の設定（円／月） */
export const PEOPLE: Record<PersonId, Person> = {
  newbie: {
    id: 'newbie', name: '1 年目', age: 23, years: '研修明け・未経験入社', lv: 1,
    desc: '3 か月の研修を終えて、初めての現場へ。わからないことだらけだが、聞ける先輩がいる。',
    skills: { chousa: 20, jissou: 20, test: 32, sekkei: 10, kaiwa: 35, ai: 32 }, tanka: 420000, salary: 215000, living: 148000,
  },
  mid: {
    id: 'mid', name: '4 年目', age: 27, years: '現場 3 か所を経験', lv: 10,
    desc: 'ひと通りの作業は一人でできる。現場に自社の先輩はいない。後輩の給料が自分とほぼ同じと知ったばかり。',
    skills: { chousa: 50, jissou: 52, test: 58, sekkei: 40, kaiwa: 50, ai: 48 }, tanka: 600000, salary: 262000, living: 172000,
  },
  vet: {
    id: 'vet', name: '10 年目', age: 34, years: 'チームリーダー経験あり', lv: 20,
    desc: '判断をまかされる側。レビュー・見積もり・後輩のフォローに加え、「AI で半分にできるよね」に答える役目も。',
    skills: { chousa: 78, jissou: 76, test: 72, sekkei: 74, kaiwa: 70, ai: 46 }, tanka: 780000, salary: 338000, living: 215000,
  },
};
export const PERSON_ORDER: PersonId[] = ['newbie', 'mid', 'vet'];

export type Project = {
  id: ProjectId; name: string; client: string; place: string; desc: string; need: Skills; needLabel: string; needLv: number;
  styles: ('office' | 'remote')[]; styleLabel: string; ai: 'ban' | 'chat' | 'agent'; aiLabel: string; aiRule: string; leader: string; member: string;
};
export const PROJECTS: Record<ProjectId, Project> = {
  bank: {
    id: 'bank', name: '振込システムの保守', client: 'みなと台信用システム（架空）', place: '客先のビル 9 階・持ち込み禁止の執務室',
    desc: '古いけれど止められないシステム。手順書と証跡の世界。変更は少なく、確認は多い。',
    need: { chousa: 42, jissou: 34, test: 45, sekkei: 38, kaiwa: 45, ai: 0 }, needLabel: '1〜3 年目から', needLv: 4,
    styles: ['office'], styleLabel: '出社のみ', ai: 'ban', aiLabel: '生成 AI は禁止',
    aiRule: '業務端末から生成 AI は使えません。私物の端末で業務の内容を入力することも禁止です。', leader: '黒田', member: '江口',
  },
  maker: {
    id: 'maker', name: '受発注システムの追加開発', client: 'ひかり野製作所 情報システム部（架空）', place: '工場のとなりの事務棟',
    desc: '現場からの「ちょっと直して」が多い社内システム。仕様を知っているのは、だいたい人の頭の中。',
    need: { chousa: 52, jissou: 50, test: 48, sekkei: 50, kaiwa: 52, ai: 35 }, needLabel: '3〜5 年目から', needLv: 10,
    styles: ['office', 'remote'], styleLabel: '週 2 日まで在宅', ai: 'chat', aiLabel: '社内 AI チャットのみ可',
    aiRule: '会社が契約した AI チャットだけ使えます。個人情報・取引先名・接続情報は伏せてから入力するきまりです。', leader: '三田村', member: '小野寺',
  },
  web: {
    id: 'web', name: '予約サービスの開発', client: 'ヨヤクル（架空）', place: 'ほぼ全員が在宅。オフィスは自由席',
    desc: 'AI エージェントが変更案（PR）を次々に出し、人は読んで判断する現場。速いぶん、確かめる量が多い。',
    need: { chousa: 62, jissou: 68, test: 60, sekkei: 60, kaiwa: 55, ai: 62 }, needLabel: '5 年目から', needLv: 18,
    styles: ['remote', 'office'], styleLabel: '在宅が基本・出社も可', ai: 'agent', aiLabel: 'AI エージェントを使う',
    aiRule: '契約済みの AI エージェントに作業を任せられます。ただし、出てきたものの責任は、承認した人が負います。', leader: '早瀬', member: '椎名',
  },
};
export const PROJECT_ORDER: ProjectId[] = ['bank', 'maker', 'web'];

export const COMPANIES: Record<CompanyId, { name: string; short: string; desc: string; needLv: number }> = {
  table: { name: '株式会社ステップリンク（いまの会社・架空）', short: '等級で給与が決まる会社', desc: '給与は社内の等級で決まる。待機中も給与は同じ。単価はふだん知らされない。', needLv: 1 },
  kangen: { name: '株式会社オープンレート（架空）', short: '単価に連動する会社', desc: '単価の 60% が給与。単価は公開。かわりに教育や先輩のフォローは少なく、待機になると下がる。', needLv: 8 },
  free: { name: 'フリーランス（個人事業主）', short: '個人で契約', desc: '単価の 90% が売上になる。かわりに保険・年金・税金・休みはすべて自分持ち。契約が切れたら収入は 0。', needLv: 16 },
};

export function whoName(w: Who | 'me', p: ProjectId): string {
  switch (w) {
    case 'leader': return `${PROJECTS[p].leader}（客先リーダー）`;
    case 'member': return `${PROJECTS[p].member}（別会社のメンバー）`;
    case 'sales': return '桐谷（自社の営業）';
    case 'boss': return '大槻（自社の上司）';
    case 'senpai': return '宇野（自社の先輩）';
    case 'kouhai': return '森（自社の後輩）';
    case 'jousys': return '情報セキュリティ窓口';
    case 'bot': return 'お知らせ';
    default: return 'あなた';
  }
}

export const LV_XP = 60;
export const lvOf = (startLv: number, xp: number) => Math.min(40, startLv + Math.floor(xp / LV_XP));
export const gradeOf = (lv: number): Grade => (lv >= 20 ? 3 : lv >= 10 ? 2 : 1);
export const GRADE_NAME: Record<Grade, string> = { 1: '新人', 2: '一人前', 3: 'リーダー' };
/** 案件が求める力との差（正 = 足りない） */
export function gapOf(s: Skills, p: ProjectId): number {
  const need = PROJECTS[p].need;
  const ds = SKILL_ORDER.filter((k) => need[k] > 0).map((k) => need[k] - s[k]);
  return Math.round(ds.reduce((a, b) => a + b, 0) / ds.length);
}
export const fitLabel = (gap: number) => (gap > 18 ? '背伸びしすぎ' : gap > 6 ? '少し背伸び' : gap >= -14 ? 'ちょうどいい' : '余裕がある');
