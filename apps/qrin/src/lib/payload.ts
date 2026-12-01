/**
 * QR コードに入れる文字列（ペイロード）を作る。DOM に触れない純粋な関数だけ。
 * 各形式は、iPhone の標準カメラ・Android（Google レンズ）・ZXing 系の読み取りアプリが解釈できる書き方にそろえている。
 */

export type Kind = 'url' | 'text' | 'wifi' | 'vcard' | 'email' | 'tel' | 'sms' | 'geo' | 'event' | 'sns';

export const KINDS: { id: Kind; label: string; short: string }[] = [
  { id: 'url', label: 'URL（Web サイト）', short: 'URL' },
  { id: 'text', label: 'テキスト', short: 'テキスト' },
  { id: 'wifi', label: 'Wi-Fi', short: 'Wi-Fi' },
  { id: 'vcard', label: '連絡先（名刺）', short: '連絡先' },
  { id: 'sns', label: 'SNS・LINE', short: 'SNS' },
  { id: 'email', label: 'メール', short: 'メール' },
  { id: 'tel', label: '電話', short: '電話' },
  { id: 'sms', label: 'SMS', short: 'SMS' },
  { id: 'geo', label: '地図・場所', short: '地図' },
  { id: 'event', label: '予定（カレンダー）', short: '予定' },
];

export type UrlForm = { url: string };
export type TextForm = { text: string };
export type WifiAuth = 'WPA' | 'WEP' | 'nopass';
export type WifiForm = { ssid: string; auth: WifiAuth; password: string; hidden: boolean };
export type VcardForm = {
  format: 'vcard' | 'mecard';
  lastName: string;
  firstName: string;
  lastKana: string;
  firstKana: string;
  org: string;
  dept: string;
  title: string;
  mobile: string;
  phone: string;
  fax: string;
  email: string;
  url: string;
  postal: string;
  address: string;
  note: string;
};
export type EmailForm = { to: string; subject: string; body: string };
export type TelForm = { tel: string };
export type SmsForm = { tel: string; body: string };
export type GeoForm = { mode: 'latlng' | 'address'; lat: string; lng: string; address: string; format: 'google' | 'geo' };
export type EventForm = { title: string; allDay: boolean; start: string; end: string; location: string; description: string };
export type SnsService = 'line-official' | 'line-id' | 'line-url' | 'x' | 'instagram' | 'facebook' | 'youtube' | 'tiktok' | 'threads';
export type SnsForm = { service: SnsService; id: string };

export type Forms = {
  url: UrlForm;
  text: TextForm;
  wifi: WifiForm;
  vcard: VcardForm;
  email: EmailForm;
  tel: TelForm;
  sms: SmsForm;
  geo: GeoForm;
  event: EventForm;
  sns: SnsForm;
};

export const EMPTY_FORMS: Forms = {
  url: { url: '' },
  text: { text: '' },
  wifi: { ssid: '', auth: 'WPA', password: '', hidden: false },
  vcard: { format: 'vcard', lastName: '', firstName: '', lastKana: '', firstKana: '', org: '', dept: '', title: '', mobile: '', phone: '', fax: '', email: '', url: '', postal: '', address: '', note: '' },
  email: { to: '', subject: '', body: '' },
  tel: { tel: '' },
  sms: { tel: '', body: '' },
  geo: { mode: 'address', lat: '', lng: '', address: '', format: 'google' },
  event: { title: '', allDay: false, start: '', end: '', location: '', description: '' },
  sns: { service: 'line-official', id: '' },
};

// ---------- URL ----------

/** スキームが無ければ https:// を補う。前後の空白は落とす */
export function normalizeUrl(input: string): string {
  const s = input.trim();
  if (!s) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  return `https://${s}`;
}

// ---------- Wi-Fi ----------

/** Wi-Fi 形式の特殊文字（\ ; , : "）をバックスラッシュでエスケープする */
export function escapeWifi(s: string): string {
  return s.replace(/([\\;,:"])/g, '\\$1');
}

/** 16 進数だけの SSID・パスワードは、読み取り側が 16 進として解釈しないようにダブルクォートで囲む */
function wifiValue(s: string): string {
  const e = escapeWifi(s);
  return /^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0 ? `"${e}"` : e;
}

export function wifiPayload(f: WifiForm): string {
  if (!f.ssid) return '';
  const parts = [`T:${f.auth}`, `S:${wifiValue(f.ssid)}`];
  if (f.auth !== 'nopass') parts.push(`P:${wifiValue(f.password)}`);
  if (f.hidden) parts.push('H:true');
  return `WIFI:${parts.join(';')};;`;
}

// ---------- 連絡先 ----------

/** vCard 3.0 のテキスト値のエスケープ（\ , ; と改行） */
export function escapeVcard(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r\n|\r|\n/g, '\\n');
}

/** MECARD のエスケープ（\ ; , 。: は URL を壊す読み取りアプリがあるのでエスケープしない。改行は空白に） */
export function escapeMecard(s: string): string {
  return s.replace(/([\\;,])/g, '\\$1').replace(/\r\n|\r|\n/g, ' ');
}

/** 電話番号の表記ゆれ（全角数字・ハイフン・空白・括弧）を取り除く。+ は残す */
export function normalizeTel(s: string): string {
  const half = s.replace(/[０-９＋]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  return half.replace(/[^\d+*#,;]/g, '');
}

const join2 = (a: string, b: string, sep = ' ') => [a.trim(), b.trim()].filter(Boolean).join(sep);

export function vcardPayload(f: VcardForm): string {
  const last = f.lastName.trim();
  const first = f.firstName.trim();
  const fn = join2(last, first);
  const hasAny = fn || f.org.trim() || f.mobile.trim() || f.phone.trim() || f.email.trim();
  if (!hasAny) return '';
  if (f.format === 'mecard') return mecardPayload(f);
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${escapeVcard(last)};${escapeVcard(first)};;;`);
  lines.push(`FN:${escapeVcard(fn || f.org.trim())}`);
  if (f.lastKana.trim()) lines.push(`X-PHONETIC-LAST-NAME:${escapeVcard(f.lastKana.trim())}`);
  if (f.firstKana.trim()) lines.push(`X-PHONETIC-FIRST-NAME:${escapeVcard(f.firstKana.trim())}`);
  const kana = join2(f.lastKana, f.firstKana);
  if (kana) lines.push(`SORT-STRING:${escapeVcard(kana)}`);
  if (f.org.trim() || f.dept.trim()) lines.push(`ORG:${escapeVcard(f.org.trim())}${f.dept.trim() ? `;${escapeVcard(f.dept.trim())}` : ''}`);
  if (f.title.trim()) lines.push(`TITLE:${escapeVcard(f.title.trim())}`);
  if (f.mobile.trim()) lines.push(`TEL;TYPE=CELL:${normalizeTel(f.mobile)}`);
  if (f.phone.trim()) lines.push(`TEL;TYPE=WORK,VOICE:${normalizeTel(f.phone)}`);
  if (f.fax.trim()) lines.push(`TEL;TYPE=WORK,FAX:${normalizeTel(f.fax)}`);
  if (f.email.trim()) lines.push(`EMAIL;TYPE=INTERNET:${f.email.trim()}`);
  if (f.url.trim()) lines.push(`URL:${normalizeUrl(f.url)}`);
  if (f.postal.trim() || f.address.trim()) {
    // ADR: 私書箱;拡張住所;番地;市区町村;都道府県;郵便番号;国 — 日本の住所は 1 行で番地欄に入れる
    lines.push(`ADR;TYPE=WORK:;;${escapeVcard(f.address.trim())};;;${escapeVcard(f.postal.trim())};`);
  }
  if (f.note.trim()) lines.push(`NOTE:${escapeVcard(f.note.trim())}`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

function mecardPayload(f: VcardForm): string {
  const parts: string[] = [];
  const name = [f.lastName.trim(), f.firstName.trim()].filter(Boolean).map(escapeMecard).join(',');
  parts.push(`N:${name || escapeMecard(f.org.trim())}`);
  const kana = [f.lastKana.trim(), f.firstKana.trim()].filter(Boolean).map(escapeMecard).join(',');
  if (kana) parts.push(`SOUND:${kana}`);
  if (f.mobile.trim()) parts.push(`TEL:${normalizeTel(f.mobile)}`);
  if (f.phone.trim()) parts.push(`TEL:${normalizeTel(f.phone)}`);
  if (f.email.trim()) parts.push(`EMAIL:${escapeMecard(f.email.trim())}`);
  const note = [join2(f.org, f.dept), f.title.trim(), f.note.trim()].filter(Boolean).join(' ');
  if (note) parts.push(`NOTE:${escapeMecard(note)}`);
  const adr = join2(f.postal.trim() ? `〒${f.postal.trim()}` : '', f.address);
  if (adr) parts.push(`ADR:${escapeMecard(adr)}`);
  if (f.url.trim()) parts.push(`URL:${escapeMecard(normalizeUrl(f.url))}`);
  return `MECARD:${parts.join(';')};;`;
}

// ---------- メール・電話・SMS ----------

export function emailPayload(f: EmailForm): string {
  const to = f.to.trim();
  if (!to) return '';
  const q: string[] = [];
  if (f.subject) q.push(`subject=${encodeURIComponent(f.subject)}`);
  if (f.body) q.push(`body=${encodeURIComponent(f.body.replace(/\r?\n/g, '\r\n'))}`);
  return `mailto:${to}${q.length ? `?${q.join('&')}` : ''}`;
}

export function telPayload(f: TelForm): string {
  const t = normalizeTel(f.tel);
  return t ? `tel:${t}` : '';
}

export function smsPayload(f: SmsForm): string {
  const t = normalizeTel(f.tel);
  if (!t) return '';
  return f.body ? `SMSTO:${t}:${f.body}` : `SMSTO:${t}`;
}

// ---------- 地図 ----------

/** 「35.6812, 139.7671」のような貼り付けにも対応して緯度経度を取り出す */
export function parseLatLng(lat: string, lng: string): { lat: number; lng: number } | null {
  const toHalf = (s: string) => s.replace(/[０-９．－，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).trim();
  let a = toHalf(lat);
  let b = toHalf(lng);
  if (!b && /[,\s]/.test(a)) [a, b] = a.split(/[,\s]+/).filter(Boolean);
  if (!a || !b) return null;
  const x = Number(a);
  const y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 90 || Math.abs(y) > 180) return null;
  return { lat: x, lng: y };
}

export function geoPayload(f: GeoForm): string {
  if (f.mode === 'address') {
    const a = f.address.trim();
    if (!a) return '';
    return f.format === 'geo' ? `geo:0,0?q=${encodeURIComponent(a)}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`;
  }
  const p = parseLatLng(f.lat, f.lng);
  if (!p) return '';
  return f.format === 'geo' ? `geo:${p.lat},${p.lng}` : `https://www.google.com/maps/search/?api=1&query=${p.lat}%2C${p.lng}`;
}

// ---------- 予定 ----------

/** iCalendar の TEXT 値のエスケープ */
export function escapeIcal(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

/** "2026-12-01T10:00" → "20261201T100000"、"2026-12-01" → "20261201" */
export function icalDate(v: string, allDay: boolean): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v.trim());
  if (!m) return '';
  const d = `${m[1]}${m[2]}${m[3]}`;
  if (allDay) return d;
  return `${d}T${m[4] ?? '00'}${m[5] ?? '00'}00`;
}

/** 終日の予定の DTEND は「翌日」（iCalendar の決まり） */
function nextDay(yyyymmdd: string): string {
  const d = new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8) + 1));
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

export function eventPayload(f: EventForm): string {
  const start = icalDate(f.start, f.allDay);
  if (!f.title.trim() || !start) return '';
  let end = f.end ? icalDate(f.end, f.allDay) : '';
  if (end && end < start) end = '';
  const lines = ['BEGIN:VEVENT', `SUMMARY:${escapeIcal(f.title.trim())}`];
  if (f.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${start}`);
    lines.push(`DTEND;VALUE=DATE:${nextDay(end || start)}`);
  } else {
    lines.push(`DTSTART:${start}`);
    if (end) lines.push(`DTEND:${end}`);
  }
  if (f.location.trim()) lines.push(`LOCATION:${escapeIcal(f.location.trim())}`);
  if (f.description.trim()) lines.push(`DESCRIPTION:${escapeIcal(f.description.trim())}`);
  lines.push('END:VEVENT');
  return lines.join('\n');
}

// ---------- SNS ----------

export const SNS: { id: SnsService; label: string; placeholder: string; hint: string }[] = [
  { id: 'line-official', label: 'LINE 公式アカウント', placeholder: '@abc1234', hint: '「@」から始まるベーシック ID またはプレミアム ID。読み取ると友だち追加の画面が開きます。' },
  { id: 'line-id', label: 'LINE（個人の ID）', placeholder: 'yamada_taro', hint: '相手が「ID による友だち追加を許可」にしている場合に使えます。' },
  { id: 'line-url', label: 'LINE（招待 URL）', placeholder: 'https://line.me/ti/p/…', hint: 'LINE アプリの「友だち追加 → 招待」でコピーした URL を貼り付けます。' },
  { id: 'x', label: 'X（旧Twitter）', placeholder: '@username', hint: 'プロフィールを開きます。' },
  { id: 'instagram', label: 'Instagram', placeholder: 'username', hint: 'プロフィールを開きます。' },
  { id: 'facebook', label: 'Facebook', placeholder: 'ページ名またはユーザー名', hint: 'ページやプロフィールを開きます。' },
  { id: 'youtube', label: 'YouTube', placeholder: '@handle', hint: 'チャンネル（ハンドル）を開きます。' },
  { id: 'tiktok', label: 'TikTok', placeholder: '@username', hint: 'プロフィールを開きます。' },
  { id: 'threads', label: 'Threads', placeholder: '@username', hint: 'プロフィールを開きます。' },
];

export function snsPayload(f: SnsForm): string {
  const raw = f.id.trim();
  if (!raw) return '';
  // URL をそのまま貼られた場合はそれを使う
  if (/^https?:\/\//i.test(raw)) return raw;
  if (f.service === 'line-url') return normalizeUrl(raw);
  const id = raw.replace(/^@/, '');
  const enc = encodeURIComponent(id);
  switch (f.service) {
    case 'line-official':
      return `https://line.me/R/ti/p/${encodeURIComponent('@' + id)}`;
    case 'line-id':
      return `https://line.me/R/ti/p/~${enc}`;
    case 'x':
      return `https://x.com/${enc}`;
    case 'instagram':
      return `https://www.instagram.com/${enc}/`;
    case 'facebook':
      return `https://www.facebook.com/${enc}`;
    case 'youtube':
      return `https://www.youtube.com/@${enc}`;
    case 'tiktok':
      return `https://www.tiktok.com/@${enc}`;
    case 'threads':
      return `https://www.threads.net/@${enc}`;
  }
}

// ---------- まとめ ----------

export function buildPayload(kind: Kind, forms: Forms): string {
  switch (kind) {
    case 'url':
      return normalizeUrl(forms.url.url);
    case 'text':
      return forms.text.text;
    case 'wifi':
      return wifiPayload(forms.wifi);
    case 'vcard':
      return vcardPayload(forms.vcard);
    case 'email':
      return emailPayload(forms.email);
    case 'tel':
      return telPayload(forms.tel);
    case 'sms':
      return smsPayload(forms.sms);
    case 'geo':
      return geoPayload(forms.geo);
    case 'event':
      return eventPayload(forms.event);
    case 'sns':
      return snsPayload(forms.sns);
  }
}

/** 履歴などに出す短い説明 */
export function summarize(kind: Kind, forms: Forms, payload: string): string {
  switch (kind) {
    case 'wifi':
      return `Wi-Fi: ${forms.wifi.ssid}`;
    case 'vcard':
      return `連絡先: ${join2(forms.vcard.lastName, forms.vcard.firstName) || forms.vcard.org}`;
    case 'event':
      return `予定: ${forms.event.title}`;
    case 'geo':
      return `地図: ${forms.geo.mode === 'address' ? forms.geo.address : `${forms.geo.lat}, ${forms.geo.lng}`}`;
    case 'email':
      return `メール: ${forms.email.to}`;
    case 'tel':
      return `電話: ${forms.tel.tel}`;
    case 'sms':
      return `SMS: ${forms.sms.tel}`;
    default: {
      const one = payload.replace(/\s+/g, ' ');
      return one.length > 60 ? `${one.slice(0, 60)}…` : one;
    }
  }
}

/** UTF-8 のバイト数 */
export const byteLength = (s: string) => new TextEncoder().encode(s).length;
