/** 月をまたぐ成長と、お金の話。1 プレイ = その月の山場の 1 日。金額はすべてゲーム内の架空の設定 */
import { startDay } from './engine.ts';
import { AXIS_ORDER, COMPANIES, PEOPLE, PROJECTS, SKILL_ORDER, gradeOf, lvOf } from './people.ts';
import type { AxisId, CompanyId, Day, PersonId, ProjectId, Sheet, Skills } from './types.ts';

export type MonthLog = { month: number; project: ProjectId; score: number; title: string; salary: number; tanka: number; savings: number };
export type Career = {
  v: 1;
  person: PersonId;
  company: CompanyId;
  project: ProjectId;
  /** これから遊ぶ月（1 から） */
  month: number;
  xp: number;
  skills: Skills;
  tanka: number;
  salary: number;
  savings: number;
  trust: Record<ProjectId, number>;
  home: number;
  axes: Record<AxisId, [number, number]>;
  /** 自分の単価を知っているか */
  knowsTanka: boolean;
  knownRules: ProjectId[];
  mori: boolean;
  /** 前に昇給を相談した月 */
  askedAt: number;
  incidents: number;
  history: MonthLog[];
};

export function newCareer(person: PersonId, project: ProjectId): Career {
  const p = PEOPLE[person];
  return {
    v: 1, person, company: 'table', project, month: 1, xp: 0, skills: { ...p.skills }, tanka: p.tanka, salary: p.salary, savings: person === 'newbie' ? 120000 : person === 'mid' ? 480000 : 1100000,
    trust: { bank: 55, maker: 55, web: 55 }, home: 55, axes: Object.fromEntries(AXIS_ORDER.map((a) => [a, [0, 0]])) as Career['axes'], knowsTanka: false, knownRules: [], mori: false, askedAt: -9, incidents: 0, history: [],
  };
}
export const careerLv = (c: Career) => lvOf(PEOPLE[c.person].lv, c.xp);
export const careerGrade = (c: Career) => gradeOf(careerLv(c));

export function dayOf(c: Career, seed: number): Day {
  return startDay({ seed, month: c.month, grade: careerGrade(c), project: c.project, company: c.company, skills: c.skills, client: c.trust[c.project] - (c.mori ? 10 : 0), home: c.home, knowsRule: c.knownRules.includes(c.project) });
}

export const hhmm = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/** 正しい勤怠: 客先向けは 15 分単位（開始は切り上げ・終了は切り捨て）、自社は 1 分単位 */
export const rightSheet = (d: Day) => ({ cStart: hhmm(Math.ceil(d.clockIn / 15) * 15), cEnd: hhmm(Math.floor(d.clockOut / 15) * 15), hStart: hhmm(d.clockIn), hEnd: hhmm(d.clockOut), brk: d.flags.nolunch ? '0' : '60' });
export const REPORTS = [
  { label: '「A は完了。B は途中で、残りは確認待ち。明日 11 時までに返事がなければ相談します」', good: 2, why: '終わったこと・残り・次の動きがそろった日報です。' },
  { label: '「特になし」', good: 0, why: '現場にいるあいだ、自社に見えるのは日報だけ。何もなかった日にも、ひとこと残しましょう。' },
  { label: '「本日も一日、皆さまのおかげで大変多くの学びを得ることができました（以下 800 字）」', good: 1, why: '気持ちは伝わりますが、読む人が知りたいのは状況と次の動きです。' },
] as const;
export function sheetScore(d: Day, s: Sheet): { ok: number; wrong: string[] } {
  const r = rightSheet(d);
  const wrong: string[] = [];
  const names = { cStart: '客先向けの開始', cEnd: '客先向けの終了', hStart: '自社の開始', hEnd: '自社の終了', brk: '休憩' } as const;
  for (const k of Object.keys(names) as (keyof typeof names)[]) if (s[k] !== r[k]) wrong.push(`${names[k]}は ${r[k]}${k === 'brk' ? ' 分' : ''} でした`);
  return { ok: 5 - wrong.length, wrong };
}

export type Payslip = { base: number; over: number; overNote: string; deduct: number; living: number; take: number; saved: number; tanka: number; gap: number };
export type Result = {
  score: number; tasks: number; behave: number; body: number; sheet: number; sheetWrong: string[]; title: string; comment: string; xp: number; lvFrom: number; lvTo: number;
  slip: Payslip; news: string[]; year: boolean;
};

const round = (n: number, u = 1000) => Math.round(n / u) * u;

function titleOf(d: Day, score: number, tasks: number): [string, string] {
  const over = d.clockOut - 1080;
  if (d.flags.incident) return ['始末書を書いた日', '仕事の出来とは別に、情報の扱いが問われました。急いでいるときの近道ほど、高くつきます。'];
  if (d.down) return ['早退した日', '体は正直です。倒れる前に帰れたのは、悪い判断ではありません。明日は、1 時間に 1 回は席を立ちましょう。'];
  if (d.flags.marunomi) return ['丸のみ承認の日', '読まずに承認した PR から、夜に問い合わせが 3 件。明日の朝会は、その話から始まります。'];
  if (score >= 88 && over <= 15) return ['定時で帰る達人の日', '仕事も連絡も、きれいに片づきました。こういう日は目立ちません。でも、いちばん難しい日です。'];
  if (over >= 120) return ['終電が見えた日', '最後まで残って片づけました。ただ、同じことを来月も続けるのは難しそうです。'];
  if (d.flags.gomakashi) return ['「おおむね順調」の日', '言えなかったひとことが、午後まで重く残りました。明日の朝は、最初に言ってみましょう。'];
  if (tasks < 45) return ['割り込みに流された日', '忙しかったのに、進んだものを聞かれると言葉に詰まる。そんな日もあります。朝に 3 つだけ決めてみましょう。'];
  if (score >= 72) return ['頼りにされた日', '「聞いてよかった」と思われる動きができました。'];
  return ['なんとか終えた日', 'つまずきはありましたが、1 日を最後までやりきりました。'];
}

export function settle(c0: Career, d: Day): { career: Career; result: Result } {
  const c = structuredClone(c0);
  const shown = d.tasks;
  const tasks = Math.round(shown.reduce((a, t) => a + (t.status === 'done' ? t.score : t.status === 'back' ? t.score * 0.4 : 0), 0) / shown.length);
  const pts = d.marks.reduce((a, m) => a + m.g, 0);
  const behave = d.marks.length ? Math.round((pts / (d.marks.length * 2)) * 100) : 50;
  const body = Math.round((d.hp + d.mp) / 2);
  const sh = d.sheet ? sheetScore(d, d.sheet) : { ok: 0, wrong: ['勤怠を出していません'] };
  const rep = d.sheet ? REPORTS[d.sheet.report]?.good ?? 0 : 0;
  const sheet = sh.ok * 14 + rep * 15;
  const score = Math.max(0, Math.round(tasks * 0.5 + behave * 0.3 + body * 0.1 + sheet * 0.1) - (d.flags.incident ? 20 : 0));
  const lvFrom = careerLv(c);
  const xp = Math.round(20 + score * 0.75);
  c.xp += xp;
  const lvTo = careerLv(c);
  for (const k of SKILL_ORDER) c.skills[k] = Math.min(100, c.skills[k] + (d.gain[k] ?? 0));
  for (const m of d.marks) {
    c.axes[m.axis][0] += m.g;
    c.axes[m.axis][1] += 2;
  }
  c.trust[c.project] = Math.round(50 + (d.client - 50) * 0.85);
  c.home = Math.round(50 + (d.home + (sh.ok >= 4 ? 2 : -3) + (rep === 2 ? 3 : rep === 0 ? -3 : 0) - 50) * 0.85);
  c.mori = !!d.flags.mori;
  if (!c.knownRules.includes(c.project)) c.knownRules.push(c.project);
  if (d.flags.tankaSeen) c.knowsTanka = true;
  if (d.flags.incident) c.incidents++;

  // 給与: この日の残業が、月に 8 日あったとみなす
  const base = c.company === 'table' ? c.salary : c.company === 'kangen' ? round(c.tanka * 0.6) : round(c.tanka * 0.9);
  const overMin = Math.max(0, d.clockOut - 1080);
  const over = c.company === 'free' || d.flags.yami ? 0 : round((base / 160) * 1.25 * (overMin / 60) * 8, 100);
  const overNote = !overMin ? '' : d.flags.yami ? '申請していない残業なので 0 円' : c.company === 'free' ? '精算幅の中なので 0 円' : `残業 ${Math.round((overMin / 60) * 8)} 時間（この日のような日が月に 8 日）`;
  const deduct = round((base + over) * (c.company === 'free' ? 0.3 : 0.2), 100);
  const living = PEOPLE[c.person].living;
  const take = base + over - deduct;
  c.savings += take - living;
  const slip: Payslip = { base, over, overNote, deduct, living, take, saved: take - living, tanka: c.tanka, gap: c.tanka - base - over };

  // 3 か月ごとに契約の更新と評価
  const news: string[] = [];
  if (c.month % 3 === 0) {
    const tr = c.trust[c.project];
    if (tr >= 68) {
      const up = tr >= 80 ? 50000 : 30000;
      c.tanka += up;
      if (c.company === 'table') {
        const raise = c.home >= 68 ? 4000 : c.home >= 50 ? 2000 : 0;
        c.salary += raise;
        news.push(`契約は更新。${c.knowsTanka ? `客先の評価がよく、単価が ${up.toLocaleString('ja-JP')} 円上がりました。` : '「お客さまの評価、すごくいいですよ！」と営業の桐谷さん。いくら上がったかは、教えてもらえませんでした。'}`);
        news.push(raise ? `評価面談。「よくやってくれているね」。基本給が ${raise.toLocaleString('ja-JP')} 円上がりました。` : '評価面談。「現場の評判はいいんだけど、自社への貢献がね」。基本給は変わりません。');
      } else news.push(`契約は更新。単価が ${up.toLocaleString('ja-JP')} 円上がり、${c.company === 'kangen' ? `給与も ${round(up * 0.6).toLocaleString('ja-JP')} 円上がりました。` : 'そのぶん売上も増えます。'}`);
    } else if (tr < 38) {
      const next = (['bank', 'maker', 'web'] as ProjectId[]).find((p) => p !== c.project)!;
      news.push(`契約は終了。来月から「${PROJECTS[next].name}」の現場に移ります。`);
      if (c.company !== 'table') {
        const loss = c.company === 'kangen' ? round(base * 0.2) : round(base * 0.5);
        c.savings -= loss;
        news.push(`次が決まるまでの空きで、収入が ${loss.toLocaleString('ja-JP')} 円減りました。${c.company === 'free' ? '個人の契約に、待機中の給与はありません。' : '単価に連動する会社では、待機がそのまま給与に響きます。'}`);
      } else news.push('待機のあいだも給与は変わりません。いまの会社の、ありがたいところです。');
      c.project = next;
    } else {
      news.push('契約は同じ条件で更新されました。');
      if (c.company === 'table') {
        const raise = c.home >= 60 ? 2000 : 0;
        c.salary += raise;
        news.push(raise ? `評価面談。基本給が ${raise.toLocaleString('ja-JP')} 円上がりました。` : '評価面談。「会社全体の業績が、まだ厳しくてね」。基本給は変わりません。');
      }
    }
  }
  const [title, comment] = titleOf(d, score, tasks);
  c.history.push({ month: c.month, project: d.project, score, title, salary: base, tanka: slip.tanka, savings: c.savings });
  const year = c.month % 12 === 0;
  c.month++;
  return { career: c, result: { score, tasks, behave, body, sheet, sheetWrong: sh.wrong, title, comment, xp, lvFrom, lvTo, slip, news, year } };
}

/** 月末に 1 つだけできること */
export type MoveId = 'rest' | 'tanka' | 'raise' | `project:${ProjectId}` | `company:${CompanyId}`;
export type Move = { id: MoveId; label: string; desc: string; disabled?: string };
export function movesOf(c: Career): Move[] {
  const lv = careerLv(c);
  const out: Move[] = [{ id: 'rest', label: 'ゆっくり休む', desc: '何も動かさず、次の月へ。' }];
  if (c.company === 'table') {
    if (!c.knowsTanka) out.push({ id: 'tanka', label: '営業に、自分の単価をたずねる', desc: '客先が会社に払っている金額を聞く。自社の評価が 50 以上だと、教えてもらえる。' });
    out.push({ id: 'raise', label: '上司に昇給を相談する', desc: '単価と実績を持って話すと、通りやすい。3 か月に 1 回まで。', disabled: c.month - c.askedAt < 3 ? '前の相談から 3 か月たっていません' : undefined });
  }
  for (const p of Object.keys(PROJECTS) as ProjectId[]) if (p !== c.project) out.push({ id: `project:${p}`, label: `現場を変える: ${PROJECTS[p].name}`, desc: `${PROJECTS[p].needLabel}・${PROJECTS[p].styleLabel}・${PROJECTS[p].aiLabel}` });
  for (const k of Object.keys(COMPANIES) as CompanyId[]) if (k !== c.company) out.push({ id: `company:${k}`, label: k === 'table' ? '等級で給与が決まる会社に戻る' : k === 'free' ? '独立して個人で契約する' : '単価に連動する会社へ転職する', desc: COMPANIES[k].desc, disabled: lv < COMPANIES[k].needLv ? `Lv.${COMPANIES[k].needLv} から` : c.incidents > 1 && k !== 'table' ? '情報の扱いで注意を受けた記録があり、見送られました' : undefined });
  return out;
}

export function doMove(c0: Career, id: MoveId): { career: Career; text: string } {
  const c = structuredClone(c0);
  const mv = movesOf(c).find((m) => m.id === id);
  if (!mv || mv.disabled) return { career: c0, text: mv?.disabled ?? '' };
  const yen = (n: number) => `${n.toLocaleString('ja-JP')} 円`;
  if (id === 'rest') return { career: c, text: '洗濯をして、少し長く眠った。月曜の朝が、いつもより少しだけ軽い。' };
  if (id === 'tanka') {
    if (c.home < 50) return { career: c, text: '「あー、それは社外秘でして……」桐谷さんは、いつもの笑顔のまま話題を変えた。' };
    c.knowsTanka = true;
    return { career: c, text: `「ここだけの話ですよ」。画面に出た数字は、月 ${yen(c.tanka)}。給与の ${yen(c.salary)} が、頭の中で横に並ぶ。差額には会社負担の社会保険や待機中の備え、営業や管理の費用も入っている。そう聞いても、しばらく画面から目が離せなかった。` };
  }
  if (id === 'raise') {
    c.askedAt = c.month;
    const avg = c.history.slice(-3).reduce((a, h) => a + h.score, 0) / Math.max(1, Math.min(3, c.history.length));
    if (c.knowsTanka && c.home >= 58 && avg >= 65) {
      const up = c.home >= 72 ? 12000 : 8000;
      c.salary += up;
      return { career: c, text: `単価と、この 3 か月でやったことを紙 1 枚にまとめて話した。大槻さんは長く黙ってから「わかった、かけ合う」と言った。基本給が ${yen(up)} 上がった。` };
    }
    c.home = Math.max(0, c.home - 1);
    return { career: c, text: c.knowsTanka ? '「気持ちはわかる。でも、等級の決まりがあってね。次の評価まで待ってくれるかな」。材料が、もう少し必要だ。' : '「がんばっているのは聞いているよ。ただ、会社全体の業績がね」。自分がいくらで契約されているかも知らないまま、話は 5 分で終わった。' };
  }
  if (id.startsWith('project:')) {
    c.project = id.slice(8) as ProjectId;
    return { career: c, text: `営業の桐谷さんに相談し、面談を受けた。「できること・できないこと」を具体的に話して、来月から「${PROJECTS[c.project].name}」の現場に決まった。` };
  }
  const to = id.slice(8) as CompanyId;
  const before = c.company === 'table' ? c.salary : c.company === 'kangen' ? round(c.tanka * 0.6) : round(c.tanka * 0.9);
  c.company = to;
  c.home = 55;
  c.knowsTanka = to !== 'table';
  if (to === 'table') {
    c.salary = round(c.tanka * 0.45);
    return { career: c, text: `月給 ${yen(c.salary)}。前より下がっても、待機の月に眠れる安心には値段がある。` };
  }
  const now = to === 'kangen' ? round(c.tanka * 0.6) : round(c.tanka * 0.9);
  return { career: c, text: to === 'free' ? `開業届を出した。月の売上は ${yen(now)}（前の会社では ${yen(before)}）。ここから保険も年金も税金も、自分で払う。来月の契約があるかどうかも、自分しだいだ。` : `面談では、工夫したことと、失敗から直したことを話した。月給は ${yen(before)} から ${yen(now)} に。やっている仕事は、昨日と同じなのに。` };
}
