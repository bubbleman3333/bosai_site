/** Sekiji のデータの形。すべて端末内（localStorage）にだけ保存する */

export type Side = 'groom' | 'bride' | 'none';
export type Rsvp = 'yes' | 'no' | 'pending';
export type Age = 'adult' | 'child' | 'infant';
export type EventKind = 'wedding' | 'party' | 'meeting';
export type Shape = 'round' | 'long' | 'kushi' | 'ko' | 'classroom' | 'meeting';

export type Guest = {
  id: string;
  /** 氏名（姓と名のあいだは全角または半角スペース） */
  name: string;
  /** よみ（ひらがな。受付名簿の五十音順に使う） */
  yomi: string;
  side: Side;
  /** グループ（親族・職場・友人など。自由入力） */
  group: string;
  /** 肩書き（席次表に名前の上に小さく出す） */
  title: string;
  /** 敬称（様・さん・くん・ちゃん・なし） */
  honor: string;
  rsvp: Rsvp;
  /** 格（1 がいちばん上座。自動配置で上座から順に座る） */
  rank: number;
  age: Age;
  /** アレルギー・食事の配慮 */
  allergy: string;
  /** 引出物の区分（A・B・C など） */
  gift: string;
  note: string;
  /** 一緒の卓にしない相手の id */
  avoid: string[];
  /** 固定（自動配置で動かさない） */
  pinned?: boolean;
};

export type Venue = {
  shape: Shape;
  /** テーブルの数（会議室・コの字は 1） */
  tables: number;
  /** 1 卓の人数 */
  perTable: number;
  /** 1 列に並べるテーブルの数（0 は自動） */
  cols: number;
  /** 高砂（メインテーブル）を置く */
  takasago: boolean;
  /** 卓名の付け方 */
  naming: 'alpha' | 'number' | 'flower' | 'custom';
  /** naming = custom のときの卓名（足りない分は番号） */
  customNames: string[];
};

/** 席の割り当て。seats[テーブルの番号][席の番号] = 招待客の id（空席は ''） */
export type Seats = string[][];

export type PaperFormat = 'A3fold' | 'A4fold' | 'A3' | 'A4';
export type CardKind = 'flat10' | 'tent4' | 'tent6';

export type PrintOptions = {
  format: PaperFormat;
  vertical: boolean;
  cover: boolean;
  greeting: boolean;
  profile: boolean;
  showTitle: boolean;
  showHonor: boolean;
  /** 座席表（会議・宴会）の紙 */
  mapPaper: 'A4L' | 'A4P' | 'A3L';
  card: CardKind;
  cardMessage: string;
  escortKind: CardKind;
  meiboSort: 'kana' | 'table';
  /** 印刷の位置の補正（mm） */
  offsetX: number;
  offsetY: number;
};

export type Design = {
  template: string;
  /** 差し色（空ならテンプレートの色） */
  accent: string;
  /** 文字の大きさ（倍率 0.8〜1.3） */
  scale: number;
};

export type SekijiEvent = {
  id: string;
  /** 一覧に出す名前 */
  label: string;
  kind: EventKind;
  /** 表紙の見出し（例: Wedding Reception / 披露宴御席表） */
  heading: string;
  /** 新郎・新婦（宴会・会議では主催・会の名前に使う） */
  groom: string;
  bride: string;
  date: string;
  place: string;
  greeting: string;
  profileGroom: string;
  profileBride: string;
  guests: Guest[];
  venue: Venue;
  seats: Seats;
  /** 自動配置のシード */
  seed: number;
  design: Design;
  print: PrintOptions;
  updatedAt: number;
};

export const SIDE_LABEL: Record<Side, string> = { groom: '新郎側', bride: '新婦側', none: '共通' };
export const RSVP_LABEL: Record<Rsvp, string> = { yes: '出席', no: '欠席', pending: '未定' };
export const AGE_LABEL: Record<Age, string> = { adult: '大人', child: '子ども', infant: '幼児' };
export const SHAPE_LABEL: Record<Shape, string> = {
  round: '円卓',
  long: '長テーブル',
  kushi: 'くし形',
  ko: 'コの字',
  classroom: '教室型',
  meeting: '会議室',
};
export const KIND_LABEL: Record<EventKind, string> = { wedding: '結婚式・披露宴', party: '宴会・パーティー', meeting: '会議' };
