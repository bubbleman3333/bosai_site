/**
 * 予定のテンプレート。入れたあとで曜日・日付を自分の地域・学校に合わせて直す前提の「ひな形」。
 * 収集日や学校の行事は自治体・学校ごとに違うので、実際の日程は各自治体・学校のお知らせで確かめる。
 */
import type { Rule } from '../lib/events.ts';

export type TemplateItem = { title: string; rule: Rule; memberName: string; skipHolidays?: boolean };
export type Template = { id: string; name: string; desc: string; items: (year: number) => TemplateItem[] };

export const TEMPLATES: Template[] = [
  {
    id: 'gomi',
    name: 'ゴミ出しカレンダー',
    desc: '燃えるごみ（毎週 月・木）、資源ごみ（第 2・第 4 水）、不燃ごみ（第 1 金）など。曜日はお住まいの地域に合わせて直してください。',
    items: () => [
      { title: '燃えるごみ', rule: { kind: 'weekly', weekdays: [1, 4] }, memberName: 'ゴミ' },
      { title: 'プラ', rule: { kind: 'weekly', weekdays: [2] }, memberName: 'ゴミ' },
      { title: '資源ごみ', rule: { kind: 'nth', nths: [2, 4], weekday: 3 }, memberName: 'ゴミ' },
      { title: '不燃ごみ', rule: { kind: 'nth', nths: [1], weekday: 5 }, memberName: 'ゴミ', skipHolidays: true },
      { title: 'びん・缶', rule: { kind: 'nth', nths: [1, 3], weekday: 3 }, memberName: 'ゴミ' },
    ],
  },
  {
    id: 'school',
    name: '学校の予定',
    desc: '始業式・終業式・長期休み・参観日などのひな形（日付は目安）。学校のお便りに合わせて直してください。',
    items: (y) => [
      { title: '始業式', rule: { kind: 'once', date: `${y}-04-07` }, memberName: '学校' },
      { title: '入学式', rule: { kind: 'once', date: `${y}-04-08` }, memberName: '学校' },
      { title: '授業参観', rule: { kind: 'once', date: `${y}-05-22` }, memberName: '学校' },
      { title: '終業式', rule: { kind: 'once', date: `${y}-07-20` }, memberName: '学校' },
      { title: '夏休み', rule: { kind: 'once', date: `${y}-07-21` }, memberName: '学校' },
      { title: '始業式', rule: { kind: 'once', date: `${y}-09-01` }, memberName: '学校' },
      { title: '運動会', rule: { kind: 'once', date: `${y}-10-10` }, memberName: '学校' },
      { title: '終業式', rule: { kind: 'once', date: `${y}-12-24` }, memberName: '学校' },
      { title: '給食費', rule: { kind: 'monthly', day: 10 }, memberName: '家族' },
    ],
  },
  {
    id: 'kinenbi',
    name: '記念日・毎月の用事',
    desc: '誕生日・結婚記念日（毎年）、給料日・支払い（毎月）、月末の締め、などのひな形。',
    items: () => [
      { title: '誕生日', rule: { kind: 'yearly', month: 6, day: 15 }, memberName: 'わたし' },
      { title: '結婚記念日', rule: { kind: 'yearly', month: 11, day: 22 }, memberName: '家族' },
      { title: '給料日', rule: { kind: 'monthly', day: 25 }, memberName: '家族' },
      { title: '月末の締め', rule: { kind: 'monthEnd' }, memberName: 'わたし' },
    ],
  },
];
