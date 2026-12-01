/** 画面の設定と既定値、端末への保存（localStorage）。外部には送らない */
import { LABEL_PRESETS, type EnvelopeId, type SheetLayout } from './layout.ts';
import type { KanjiStyle, NumMode } from './vertical.ts';
import { contactsFromJson } from './contacts.ts';
import { emptySender, type Contact, type Sender } from './types.ts';

export type Tab = 'list' | 'label' | 'envelope' | 'card' | 'sender';
export const TABS: { id: Tab; label: string }[] = [
  { id: 'list', label: '住所録' },
  { id: 'label', label: '宛名ラベル' },
  { id: 'envelope', label: '封筒・はがき' },
  { id: 'card', label: '名刺' },
  { id: 'sender', label: '差出人' },
];

export type FontId = 'mincho' | 'gothic';
export const FONT_STACK: Record<FontId, string> = {
  mincho: '"Yu Mincho","YuMincho","Hiragino Mincho ProN","Hiragino Mincho Pro","Noto Serif JP","Noto Serif CJK JP","IPAMincho","IPAexMincho","MS PMincho","MS Mincho","Noto Sans JP","Noto Sans CJK JP","IPAGothic",serif',
  gothic: '"Yu Gothic","YuGothic","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","IPAGothic","Meiryo",sans-serif',
};

export type LabelSettings = {
  preset: string;
  layout: SheetLayout;
  start: number;
  vertical: boolean;
  maxPt: number;
  font: FontId;
  numMode: NumMode;
  kanjiStyle: KanjiStyle;
  chome: boolean;
  /** 宛先か差出人か */
  content: 'to' | 'from';
  /** 差出人ラベルの枚数 */
  senderCount: number;
  /** 1 人あたりの枚数 */
  copies: number;
  zipMark: boolean;
  /** 面の内側の余白 */
  padding: number;
  dx: number;
  dy: number;
  /** 面の枠線（位置合わせの確認用。既定は印刷しない） */
  outline: boolean;
};

export type EnvSettings = {
  env: EnvelopeId;
  vertical: boolean;
  font: FontId;
  numMode: NumMode;
  kanjiStyle: KanjiStyle;
  chome: boolean;
  maxPt: number;
  /** 郵便番号枠も印刷する（枠の無い封筒用） */
  drawZipBoxes: boolean;
  /** はがきの表に差出人も入れる */
  senderOnFront: boolean;
  /** 封筒の裏（差出人）も印刷する */
  back: boolean;
  dx: number;
  dy: number;
  zipDx: number;
  zipDy: number;
};

export type CardTemplate = 'basic' | 'center' | 'band' | 'line' | 'tate';
export const CARD_TEMPLATES: { id: CardTemplate; name: string }[] = [
  { id: 'basic', name: 'スタンダード（左寄せ・ロゴは右上）' },
  { id: 'band', name: '帯（左に色の帯）' },
  { id: 'line', name: 'ライン（名前の下に細い線）' },
  { id: 'center', name: 'センター（中央そろえ）' },
  { id: 'tate', name: '縦書き' },
];
export type CardBack = 'none' | 'en' | 'qr' | 'message';

export type CardData = {
  template: CardTemplate;
  name: string;
  kana: string;
  company: string;
  dept: string;
  title: string;
  zip: string;
  addr: string;
  tel: string;
  mobile: string;
  email: string;
  url: string;
  extra: string;
  accent: string;
  font: FontId;
  qr: 'none' | 'vcard' | 'url';
  logo: string;
  back: CardBack;
  enName: string;
  enTitle: string;
  enCompany: string;
  enAddr: string;
  backText: string;
  start: number;
  count: number;
  flip: 'long' | 'short';
  dx: number;
  dy: number;
  /** 裏面のずれ（表とは別に合わせる） */
  bdx: number;
  bdy: number;
  outline: boolean;
  /** 印刷する面（両面は表と裏を交互に） */
  printSide: 'both' | 'front' | 'back';
};

export type Settings = { theme: 'auto' | 'light' | 'dark'; zoom: number; sort: 'none' | 'kana'; tab: Tab };

export const defaultLabel = (): LabelSettings => ({
  preset: '12',
  layout: { ...LABEL_PRESETS.find((p) => p.id === '12')!.layout },
  start: 1,
  vertical: false,
  maxPt: 12,
  font: 'mincho',
  numMode: 'kanji',
  kanjiStyle: 'digit',
  chome: false,
  content: 'to',
  senderCount: 12,
  copies: 1,
  zipMark: true,
  padding: 4,
  dx: 0,
  dy: 0,
  outline: false,
});

export const defaultEnv = (): EnvSettings => ({
  env: 'naga3',
  vertical: true,
  font: 'mincho',
  numMode: 'kanji',
  kanjiStyle: 'digit',
  chome: false,
  maxPt: 26,
  drawZipBoxes: false,
  senderOnFront: true,
  back: false,
  dx: 0,
  dy: 0,
  zipDx: 0,
  zipDy: 0,
});

export const defaultCard = (): CardData => ({
  template: 'basic',
  name: '',
  kana: '',
  company: '',
  dept: '',
  title: '',
  zip: '',
  addr: '',
  tel: '',
  mobile: '',
  email: '',
  url: '',
  extra: '',
  accent: '#b4361f',
  font: 'gothic',
  qr: 'none',
  logo: '',
  back: 'none',
  enName: '',
  enTitle: '',
  enCompany: '',
  enAddr: '',
  backText: '',
  start: 1,
  count: 10,
  flip: 'long',
  dx: 0,
  dy: 0,
  bdx: 0,
  bdy: 0,
  outline: false,
  printSide: 'both',
});

export const defaultSettings = (): Settings => ({ theme: 'auto', zoom: 1, sort: 'none', tab: 'list' });

const P = 'atena:v1:';
export const KEYS = { contacts: `${P}contacts`, sender: `${P}sender`, label: `${P}label`, env: `${P}env`, card: `${P}card`, settings: `${P}settings` };

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** 保存できたか（容量不足・プライベートモードでは false） */
export function save(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** 保存した値を既定値に重ねて読む（版が変わって増えた項目は既定値になる） */
const merge = <T extends object>(def: T, v: unknown): T => (v && typeof v === 'object' && !Array.isArray(v) ? { ...def, ...(v as Partial<T>) } : def);

export function loadAll() {
  let contacts: Contact[] = [];
  try {
    const raw = read<unknown>(KEYS.contacts);
    if (raw) contacts = contactsFromJson(raw).map((c, i) => ({ ...c, id: (raw as { id?: string }[])[i]?.id || c.id }));
  } catch {
    contacts = [];
  }
  const label = merge(defaultLabel(), read(KEYS.label));
  label.layout = merge(defaultLabel().layout, label.layout);
  return {
    contacts,
    sender: merge(emptySender(), read<Sender>(KEYS.sender)),
    label,
    env: merge(defaultEnv(), read(KEYS.env)),
    card: merge(defaultCard(), read(KEYS.card)),
    settings: merge(defaultSettings(), read(KEYS.settings)),
  };
}
