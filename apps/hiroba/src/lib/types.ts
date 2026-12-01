/**
 * Hiroba のデータ型。
 * - EventDef: 幹事が作り、共有 URL（#e=…）に入れて参加者へ配る「イベントの中身」
 * - Answer: 参加者の回答。回答コード（HB1.…）や回答 URL（#a=…）で幹事へ返す
 * - EventRecord: 幹事の端末に保存する「イベント＋取り込んだ回答＋幹事だけのメモ」
 * - MyAnswer: 参加者の端末に残す「自分が回答したイベント」の履歴
 */

/** 日程調整（候補日に ○△×）／出欠確認（決まった日時に 参加・不参加・未定） */
export type EventKind = 'schedule' | 'attendance';

/** 候補日時。時刻は "HH:MM"（無ければ終日・時間未定） */
export type Candidate = { date: string; start?: string; end?: string };

export type EventOptions = {
  /** 日程調整で △（調整すれば行ける）を使う */
  maybe: boolean;
  /** 同伴者の人数を聞く */
  plus: boolean;
  /** アレルギー・食事の希望を聞く */
  diet: boolean;
  /** 会費（1 人あたり・円。0 は無し） */
  fee: number;
};

export type EventDef = {
  /** 8 文字のランダム ID。回答コードとの突き合わせに使う */
  id: string;
  kind: EventKind;
  title: string;
  /** 幹事の名前（任意） */
  host: string;
  place: string;
  memo: string;
  /** 回答の締め切り（YYYY-MM-DD。任意） */
  deadline: string;
  candidates: Candidate[];
  options: EventOptions;
  /** 作成時刻（ミリ秒） */
  createdAt: number;
};

/** ○=2 △=1 ×=0 未回答=-1 */
export type Mark = 0 | 1 | 2 | -1;
export type Status = 'yes' | 'no' | 'maybe';

export type Answer = {
  /** どのイベントへの回答か */
  eventId: string;
  /** 回答者 ID（端末ごとにランダム。同じ人の回答し直しで上書きするため） */
  rid: string;
  name: string;
  /** 日程調整: 候補ごとの ○△×（候補の並び順） */
  marks: Mark[];
  /** 出欠確認: 参加・不参加・未定 */
  status: Status | null;
  /** 本人以外の同伴人数 */
  plus: number;
  diet: string;
  comment: string;
  /** 回答した時刻（秒）。新しいほうを残す */
  t: number;
  /** 回答したときの候補日の版（candidatesVersion）。幹事が候補を編集したあとでも対応づけるため */
  cv: string;
};

export type EventRecord = {
  def: EventDef;
  answers: Answer[];
  /** 参加予定者（未回答の差分を出すため。幹事の端末だけ） */
  invitees: string[];
  /** 決定した候補（candidates の番号） */
  decided: number | null;
  /** 会費の徴収済み（rid → true） */
  paid: Record<string, boolean>;
  /** 幹事の端末で最後に触った時刻 */
  updatedAt: number;
  /** 編集前の候補日（版 → 候補のキー）。古い URL からの回答を新しい候補に対応づける */
  versions?: Record<string, string[]>;
};

export type MyAnswer = { def: EventDef; answer: Answer; savedAt: number };
