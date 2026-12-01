/** 履歴書・職務経歴書のデータの形。保存（localStorage）・バックアップ（JSON）もこの形 */
import type { Adjust } from './gakureki.ts';
import type { EraMode } from './wareki.ts';

/** 履歴書の様式。jis: JIS 規格の様式例をもとにした従来型 / mhlw: 厚生労働省の履歴書様式例（性別は任意） */
export type Format = 'jis' | 'mhlw';
export type Paper = 'A4' | 'B5';
export type FontKind = 'mincho' | 'gothic';

/** 学歴・職歴・免許の 1 行。y は西暦（0 は空）、m は月（0 は空） */
export type Row = { y: number; m: number; text: string };

export type CvStyle = 'reverse' | 'chrono' | 'career';

export type CvJob = {
  id: string;
  company: string;
  /** YYYY-MM */
  from: string;
  /** YYYY-MM。空なら「現在」 */
  to: string;
  business: string;
  employees: string;
  capital: string;
  /** 雇用形態（正社員・契約社員・派遣社員・アルバイト など） */
  form: string;
  dept: string;
  /** キャリア式でまとめる分野（例: 法人営業、経理） */
  field: string;
  duties: string;
  achievements: string;
};

export type Cv = {
  style: CvStyle;
  summary: string;
  jobs: CvJob[];
  skills: string;
  licenses: string;
  pr: string;
};

export type Resume = {
  id: string;
  /** 下書きの名前（画面だけ。印刷には出ない） */
  title: string;
  updatedAt: number;
  format: Format;
  paper: Paper;
  era: EraMode;
  font: FontKind;
  /** 記入日（YYYY-MM-DD） */
  date: string;
  name: string;
  kana: string;
  /** YYYY-MM-DD */
  birth: string;
  gender: string;
  /** 写真（data:image/jpeg、3:4 に切り抜いたもの）。空なら枠だけ */
  photo: string;
  zip: string;
  address: string;
  addressKana: string;
  phone: string;
  email: string;
  cZip: string;
  cAddress: string;
  cAddressKana: string;
  cPhone: string;
  cEmail: string;
  edu: Row[];
  work: Row[];
  licenses: Row[];
  /** 志望の動機・特技・好きな学科・アピールポイントなど */
  motivation: string;
  wish: string;
  /** JIS の様式だけにある欄 */
  commute: string;
  dependents: string;
  spouse: '' | '有' | '無';
  spouseSupport: '' | '有' | '無';
  /** 早見表の条件（学歴の自動計算） */
  adjust: Adjust;
  cv: Cv;
};

export type Theme = 'auto' | 'light' | 'dark';

export type Settings = { theme: Theme };

export type Store = { version: 1; current: string; drafts: Resume[]; settings: Settings };
