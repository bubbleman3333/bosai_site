/** 住所録と印刷の設定の型。すべて端末のブラウザの中だけで扱う */

export const HONORIFICS = ['様', '御中', '殿', '先生', 'さん', 'くん', 'ちゃん', ''] as const;
export type Honorific = (typeof HONORIFICS)[number];

export type Joint = { name: string; honorific: Honorific };

export type Contact = {
  id: string;
  /** 氏名（姓と名のあいだは空白。例: 山田 太郎） */
  name: string;
  kana: string;
  honorific: Honorific;
  /** 連名（同じ姓なら名だけで書く。例: 花子） */
  joint: Joint[];
  company: string;
  dept: string;
  title: string;
  zip: string;
  /** 住所 1（都道府県・市区町村・番地） */
  addr1: string;
  /** 住所 2（建物名・部屋番号） */
  addr2: string;
  group: string;
  note: string;
  /** 印刷するか */
  selected: boolean;
};

export type Sender = {
  name: string;
  joint: string;
  company: string;
  zip: string;
  addr1: string;
  addr2: string;
  tel: string;
  email: string;
};

export const emptySender = (): Sender => ({ name: '', joint: '', company: '', zip: '', addr1: '', addr2: '', tel: '', email: '' });

let seq = 0;
export const newId = () => `c${Date.now().toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

export function emptyContact(p: Partial<Contact> = {}): Contact {
  return { id: newId(), name: '', kana: '', honorific: '様', joint: [], company: '', dept: '', title: '', zip: '', addr1: '', addr2: '', group: '', note: '', selected: true, ...p };
}

/** 住所録の項目（CSV の列の対応づけ・書き出しで使う） */
export const FIELDS = [
  { key: 'name', label: '氏名' },
  { key: 'sei', label: '姓' },
  { key: 'mei', label: '名' },
  { key: 'kana', label: 'ふりがな' },
  { key: 'honorific', label: '敬称' },
  { key: 'joint', label: '連名' },
  { key: 'company', label: '会社名' },
  { key: 'dept', label: '部署' },
  { key: 'title', label: '役職' },
  { key: 'zip', label: '郵便番号' },
  { key: 'pref', label: '都道府県' },
  { key: 'city', label: '市区町村' },
  { key: 'addr1', label: '住所1' },
  { key: 'addr2', label: '住所2（建物）' },
  { key: 'group', label: 'グループ' },
  { key: 'note', label: 'メモ' },
] as const;
export type FieldKey = (typeof FIELDS)[number]['key'];
