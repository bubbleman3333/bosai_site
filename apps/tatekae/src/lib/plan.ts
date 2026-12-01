/** 無料版と Pro（準備中）の区別 */
export const FREE_GROUP_LIMIT = 3;

/** 連絡先はビルド時の環境変数 VITE_CONTACT_EMAIL から（未設定なら空） */
export const CONTACT_EMAIL: string = (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined) ?? '';

export function contactMailto(email: string, subject: string, body?: string): string {
  if (!email) return '';
  return `mailto:${email}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
}

export const CONTACT_MAILTO = contactMailto(CONTACT_EMAIL, '【お問い合わせ】Tatekae');
export const PRO_WAITLIST_MAILTO = contactMailto(CONTACT_EMAIL, '【Pro 事前登録】Tatekae', 'Tatekae Pro の提供開始のお知らせを希望します。\n（このまま送信してください）');

const PRO_KEY = 'tatekae:pro';

/** Pro は準備中。検証用に localStorage の tatekae:pro=1 で有効にできる */
export function isPro(storage: Pick<Storage, 'getItem'> | null = safeStorage()): boolean {
  try {
    return storage?.getItem(PRO_KEY) === '1';
  } catch {
    return false;
  }
}

export function canCreateGroup(count: number, pro: boolean): boolean {
  return pro || count < FREE_GROUP_LIMIT;
}

export function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
