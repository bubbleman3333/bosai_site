/**
 * よくある間違いのチェック。入力を見て、直したほうがよい点を返す（自動では書き換えない）。
 * level: error（このままだと不備）/ warn（直したほうがよい）/ info（確認しておくとよい）
 */
import { BOX, HIST_CAP, estimateLines, historyLines, isIjou, motivationBox, textWidth } from './layout.ts';
import type { Resume, Row } from './types.ts';
import { ageAt, parseYmd } from './wareki.ts';

export type Level = 'error' | 'warn' | 'info';
/** field は画面で該当の欄へ移動するための印（data-field の値） */
export type Issue = { id: string; level: Level; msg: string; field: string };

const DITTO = /[〃″]|同\s*上|ゝ|ヽ/;
const SEIREKI = /(?:^|[^\d])(19|20)\d{2}\s*年/;
const WAREKI = /(令和|平成|昭和)\s*(元|\d{1,2})\s*年|(?:^|[^A-Za-z])[RHS]\s?\d{1,2}(?:年|\.)/;
const HANKANA = /[｡-ﾟ]/;

type TextField = { field: string; label: string; text: string };

function texts(r: Resume): TextField[] {
  const rowTexts = (rows: Row[], key: string, label: string) => rows.map((x, i) => ({ field: `${key}.${i}`, label: `${label} ${i + 1} 行目`, text: x.text }));
  return [
    { field: 'name', label: '氏名', text: r.name },
    { field: 'kana', label: 'ふりがな', text: r.kana },
    { field: 'address', label: '現住所', text: r.address },
    ...rowTexts(r.edu, 'edu', '学歴'),
    ...rowTexts(r.work, 'work', '職歴'),
    ...rowTexts(r.licenses, 'licenses', '免許・資格'),
    { field: 'motivation', label: '志望の動機など', text: r.motivation },
    { field: 'wish', label: '本人希望記入欄', text: r.wish },
  ];
}

const ym = (x: Row) => x.y * 100 + x.m;

export function checkResume(r: Resume, today: string): Issue[] {
  const out: Issue[] = [];
  const add = (id: string, level: Level, msg: string, field: string) => out.push({ id, level, msg, field });

  // 1. 空欄
  if (!r.name.trim()) add('empty-name', 'error', '氏名が空欄です。', 'name');
  if (!r.kana.trim()) add('empty-kana', 'warn', 'ふりがなが空欄です。様式が「ふりがな」ならひらがな、「フリガナ」ならカタカナで書きます。', 'kana');
  if (!r.birth) add('empty-birth', 'error', '生年月日が空欄です。', 'birth');
  if (!r.address.trim()) add('empty-address', 'error', '現住所が空欄です。都道府県から、番地・建物名・部屋番号まで省略せずに書きます。', 'address');
  if (!r.phone.trim() && !r.email.trim()) add('empty-contact', 'error', '電話番号かメールアドレスのどちらかは書きましょう。', 'phone');
  if (!r.date) add('empty-date', 'error', '記入日（「○年○月○日現在」）が空欄です。', 'date');
  if (!r.edu.some((x) => x.text.trim())) add('empty-edu', 'error', '学歴が空欄です。「学歴の早見表」から年を入れられます。', 'edu');
  if (!r.photo) add('empty-photo', 'info', '写真が入っていません。印刷してから貼る場合はこのままで大丈夫です（縦 4cm × 横 3cm）。', 'photo');
  if (!r.motivation.trim()) add('empty-motivation', 'warn', '志望の動機などの欄が空欄です。空欄は意欲が低いと受け取られやすいので、短くても書きましょう（「文例」も参考に）。', 'motivation');
  if (!r.wish.trim()) add('empty-wish', 'info', '本人希望記入欄が空欄です。特に希望がなければ「貴社の規定に従います。」と書くのが一般的です。', 'wish');
  if (!r.licenses.some((x) => x.text.trim())) add('empty-licenses', 'info', '免許・資格がなければ「特になし」と書きます（空欄のままにしない）。', 'licenses');

  // 2. 「〃」「同上」
  const rowSets: [Row[], string, string][] = [
    [r.edu, 'edu', '学歴'],
    [r.work, 'work', '職歴'],
    [r.licenses, 'licenses', '免許・資格'],
  ];
  for (const [rows, key, label] of rowSets) {
    rows.forEach((x, i) => {
      if (DITTO.test(x.text)) add(`ditto-${key}-${i}`, 'error', `${label} ${i + 1} 行目に「〃」や「同上」があります。学校名・会社名は毎回正式な名前で書きます。`, `${key}.${i}`);
    });
  }

  // 3. 西暦と和暦の混在（文の中）・表示の設定との食い違い
  const all = texts(r);
  const hasSei = all.filter((t) => SEIREKI.test(t.text));
  const hasWa = all.filter((t) => WAREKI.test(t.text));
  if (hasSei.length && hasWa.length) {
    add('era-mix', 'warn', `西暦（${hasSei[0].label}）と和暦（${hasWa[0].label}）が混ざっています。どちらかにそろえます。`, hasWa[0].field);
  } else if (r.era === 'wareki' && hasSei.length) {
    add('era-mix', 'warn', `年の表記は和暦ですが、${hasSei[0].label}に西暦の年があります。和暦にそろえます。`, hasSei[0].field);
  } else if (r.era === 'seireki' && hasWa.length) {
    add('era-mix', 'warn', `年の表記は西暦ですが、${hasWa[0].label}に和暦の年があります。西暦にそろえます。`, hasWa[0].field);
  }

  // 4. 年月の抜け・順番
  for (const [rows, key, label] of rowSets) {
    rows.forEach((x, i) => {
      if (x.text.trim() && !isIjou(x.text) && !/^\s*現在に至る\s*$/.test(x.text) && (!x.y || !x.m)) add(`nodate-${key}-${i}`, key === 'licenses' ? 'warn' : 'error', `${label} ${i + 1} 行目の年か月が空欄です。`, `${key}.${i}`);
    });
    if (key === 'licenses') continue;
    const dated = rows.map((x, i) => ({ x, i })).filter(({ x }) => x.y && x.m);
    for (let j = 1; j < dated.length; j++) {
      if (ym(dated[j].x) < ym(dated[j - 1].x)) {
        add(`order-${key}`, 'warn', `${label}の年月が古い順になっていません（${dated[j].i + 1} 行目）。古い順に書きます。`, `${key}.${dated[j].i}`);
        break;
      }
    }
  }
  const lastEdu = [...r.edu].reverse().find((x) => x.y && x.m);
  const firstWork = r.work.find((x) => x.y && x.m && !isIjou(x.text));
  if (lastEdu && firstWork && ym(firstWork) < ym(lastEdu) && /卒業|修了/.test(lastEdu.text)) {
    add('order-edu-work', 'info', '最初の職歴が最終学歴の卒業より前になっています。在学中のアルバイトは、ふつう職歴には書きません（応募先に聞かれた場合を除く）。', 'work.0');
  }

  // 5. 生年月日・記入日
  const age = ageAt(r.birth, today);
  if (r.birth && age !== null && (age < 13 || age > 100)) add('birth-range', 'error', `生年月日から計算した年齢が ${age} 歳です。生年月日を確かめてください。`, 'birth');
  if (r.date && r.date > today) add('date-future', 'warn', '記入日が未来の日付です。提出する日（郵送なら投函日、持参なら持参日）にします。', 'date');
  const dp = parseYmd(r.date);
  const tp = parseYmd(today);
  if (dp && tp && r.date < today) {
    const diff = (Date.UTC(tp[0], tp[1] - 1, tp[2]) - Date.UTC(dp[0], dp[1] - 1, dp[2])) / 86400000;
    if (diff > 30) add('date-old', 'warn', `記入日が ${Math.floor(diff)} 日前です。提出する日に合わせて直します。`, 'date');
  }
  if (r.birth && age !== null) {
    const born = +r.birth.slice(0, 4);
    for (const [rows, key, label] of rowSets) {
      if (key === 'licenses') continue;
      const i = rows.findIndex((x) => x.y && x.y < born + 6);
      if (i >= 0) add(`before-school-${key}`, 'warn', `${label} ${i + 1} 行目の年が、6 歳になる前です。年を確かめてください。`, `${key}.${i}`);
    }
  }

  // 6. 「以上」の位置
  r.work.forEach((x, i) => {
    if (isIjou(x.text) && i !== r.work.length - 1) add('ijou-middle', 'warn', '「以上」が職歴の途中にあります。「以上」は最後の行に 1 つだけ（この画面では自動で入ります）。', `work.${i}`);
  });

  // 7. 省略・半角カナ
  for (const t of all) {
    if (/[㈱㈲㈹]|[（(]\s*[株有]\s*[)）]/.test(t.text)) {
      add(`abbr-${t.field}`, 'warn', `${t.label}に「(株)」などの省略があります。「株式会社」と正式に書きます。`, t.field);
    }
    if (HANKANA.test(t.text)) add(`hankana-${t.field}`, 'warn', `${t.label}に半角カタカナがあります。全角にします。`, t.field);
  }

  // 8. 収まり
  const lines = historyLines(r);
  if (lines.length > HIST_CAP) add('hist-overflow', 'error', `学歴・職歴が ${lines.length} 行あり、用紙の ${HIST_CAP} 行に収まりません。古い学歴（小学校など）を省くか、職歴をまとめ、詳しくは職務経歴書に書きます。`, 'work');
  const licCount = r.licenses.filter((x) => x.text.trim()).length;
  if (licCount > 6) add('lic-overflow', 'error', `免許・資格が ${licCount} 行あり、用紙の 6 行に収まりません。応募先の仕事に関係の深いものを選びます。`, 'licenses');
  for (const [rows, key, label] of rowSets) {
    rows.forEach((x, i) => {
      if (textWidth(x.text) > BOX.row) add(`long-${key}-${i}`, 'warn', `${label} ${i + 1} 行目が長く、1 行に収まらない可能性があります（全角 ${BOX.row} 字まで）。`, `${key}.${i}`);
    });
  }
  const mb = motivationBox(r.format);
  const ml = estimateLines(r.motivation, mb.per);
  if (ml > mb.lines) add('motivation-overflow', 'error', `志望の動機などの欄に収まりません（約 ${ml} 行 / ${mb.lines} 行）。要点をしぼるか、詳しくは職務経歴書や面接で伝えます。`, 'motivation');
  const wl = estimateLines(r.wish, BOX.wish.per);
  if (wl > BOX.wish.lines) add('wish-overflow', 'error', `本人希望記入欄に収まりません（約 ${wl} 行 / ${BOX.wish.lines} 行）。`, 'wish');

  // 9. 連絡先の形
  if (r.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim())) add('email-format', 'warn', 'メールアドレスの形が正しくないようです。', 'email');
  if (r.phone.trim() && !/^[0-9０-９+＋()（）\-－ー\s]{10,}$/.test(r.phone.trim())) add('phone-format', 'warn', '電話番号の桁数が足りないか、数字以外の文字があります。', 'phone');
  if (r.zip.trim() && !/^\d{3}-?\d{4}$/.test(r.zip.trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[－ー]/g, '-'))) add('zip-format', 'warn', '郵便番号は「123-4567」の形で書きます。', 'zip');

  // 10. 文例の【　】が残っている
  for (const t of all) {
    if (/【[^】]*】/.test(t.text)) add(`placeholder-${t.field}`, 'error', `${t.label}に文例の【　】が残っています。自分の言葉・事実に置き換えます。`, t.field);
  }

  // 11. 本人希望欄に条件だけを並べている
  if (/給与|給料|月給|年収|時給/.test(r.wish) && !/規定|相談/.test(r.wish)) add('wish-money', 'info', '本人希望記入欄に給与の希望があります。給与は面接で相談するのが一般的です（必要な場合だけ、理由と合わせて簡潔に）。', 'wish');

  return out;
}

export const countByLevel = (list: Issue[]) => ({
  error: list.filter((x) => x.level === 'error').length,
  warn: list.filter((x) => x.level === 'warn').length,
  info: list.filter((x) => x.level === 'info').length,
});
