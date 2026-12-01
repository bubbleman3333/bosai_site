/** LINE などに送る文面（案内・回答・リマインド・決定のお知らせ） */
import { daysUntil, longJa, shortJa, timeRange } from './date.ts';
import { attendanceOf, attendanceSummary, ranking, type SortMode } from './tally.ts';
import type { Answer, Candidate, EventDef, EventRecord } from './types.ts';

export const MARK_LABEL: readonly string[] = ['×', '△', '○'];
export const STATUS_LABEL = { yes: '参加', no: '不参加', maybe: '未定' } as const;

export function candidateLabel(c: Candidate, long = false): string {
  const t = timeRange(c.start, c.end);
  return `${long ? longJa(c.date) : shortJa(c.date)}${t ? ` ${t}` : ''}`;
}

export function lineShareUrl(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}

function deadlineLine(def: EventDef): string {
  return def.deadline ? `\n回答の締め切り: ${shortJa(def.deadline)}` : '';
}

/** 参加者に送る案内 */
export function inviteText(def: EventDef, url: string): string {
  const head = def.kind === 'schedule' ? `【日程調整】${def.title}` : `【出欠確認】${def.title}`;
  const body =
    def.kind === 'schedule'
      ? `候補日（${def.candidates.length} 件）に ○${def.options.maybe ? '△' : ''}× で回答してください。`
      : `日時: ${candidateLabel(def.candidates[0], true)}\n参加・不参加を教えてください。`;
  const place = def.place ? `\n場所: ${def.place}` : '';
  const fee = def.options.fee ? `\n会費: ${def.options.fee.toLocaleString('ja-JP')}円` : '';
  return `${head}\n${body}${place}${fee}${deadlineLine(def)}\n\n▼ここから回答（登録不要）\n${url}\n\n回答したら、表示される「回答コード」をこのトークに送ってください。`;
}

/** 参加者が幹事に返す文面 */
export function answerReplyText(def: EventDef, a: Answer, code: string, url: string): string {
  let summary = '';
  if (def.kind === 'schedule') {
    summary = def.candidates
      .map((c, i) => {
        const m = a.marks[i] ?? -1;
        return `${m < 0 ? '－' : MARK_LABEL[m]} ${candidateLabel(c)}`;
      })
      .join('\n');
  } else if (a.status) summary = STATUS_LABEL[a.status] + (a.plus ? `（ほか ${a.plus} 名）` : '');
  return `【回答】${def.title}\n${a.name}\n${summary}${a.comment ? `\n「${a.comment}」` : ''}\n\n回答コード（幹事さんが取り込みます）:\n${code}\n${url}`;
}

/** リマインド（未回答の人へ） */
export function reminderText(rec: EventRecord, url: string, unanswered: string[], now = Date.now()): string {
  const d = rec.def;
  let when = '';
  if (d.deadline) {
    const n = daysUntil(d.deadline, now);
    when = n > 1 ? `締め切りは ${shortJa(d.deadline)}（あと ${n} 日）です。` : n === 1 ? `締め切りは明日 ${shortJa(d.deadline)} です。` : n === 0 ? '締め切りは今日です！' : `締め切り（${shortJa(d.deadline)}）を過ぎていますが、まだ間に合います。`;
  }
  const who = unanswered.length ? `\nまだの方: ${unanswered.map((n) => `${n}さん`).join('、')}` : '';
  return `【リマインド】${d.title}\n${d.kind === 'schedule' ? '日程調整' : '出欠'}の回答がまだの方は、お手すきのときにお願いします🙏${when ? `\n${when}` : ''}${who}\n\n▼回答はこちら\n${url}`;
}

/** 決定のお知らせ */
export function announceText(rec: EventRecord, index: number, url?: string): string {
  const d = rec.def;
  const c = d.candidates[index];
  const attendees = rec.answers.filter((a) => attendanceOf(a, { def: d, decided: index }) === 'yes');
  const heads = attendees.reduce((n, a) => n + 1 + (a.plus || 0), 0);
  const lines = [`【決定】${d.title}`, `日時: ${candidateLabel(c, true)}`];
  if (d.place) lines.push(`場所: ${d.place}`);
  if (d.options.fee) lines.push(`会費: ${d.options.fee.toLocaleString('ja-JP')}円`);
  if (attendees.length) lines.push(`参加予定: ${heads} 名（${attendees.map((a) => a.name).join('、')}）`);
  lines.push('', 'ご協力ありがとうございました。当日よろしくお願いします！');
  if (url) lines.push('', `▼カレンダー登録・出欠の変更はこちら`, url);
  return lines.join('\n');
}

/** 集計結果のテキスト（貼り付け用） */
export function summaryText(rec: EventRecord, mode: SortMode = 'yes'): string {
  const d = rec.def;
  if (d.kind === 'attendance') {
    const s = attendanceSummary(rec);
    return `【出欠の集計】${d.title}\n参加 ${s.yes} 名（同伴込み ${s.heads} 名）／未定 ${s.maybe} 名／不参加 ${s.no} 名\n回答 ${rec.answers.length} 名`;
  }
  const rows = ranking(d, rec.answers, mode)
    .slice(0, 5)
    .map((s, i) => `${i + 1}. ${candidateLabel(d.candidates[s.index])} ○${s.yes} △${s.maybe} ×${s.no}`);
  return `【日程調整の集計】${d.title}（回答 ${rec.answers.length} 名）\n${rows.join('\n')}`;
}
