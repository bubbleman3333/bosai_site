/**
 * 読み取った QR コードの中身を種類ごとに解釈する（Wi-Fi・連絡先・URL など）。DOM に触れない。
 */

export type Parsed =
  | { type: 'url'; url: string; checks: UrlCheck[] }
  | { type: 'wifi'; ssid: string; auth: string; password: string; hidden: boolean }
  | { type: 'contact'; name: string; kana: string; org: string; title: string; tels: string[]; emails: string[]; urls: string[]; address: string; note: string; vcf: string }
  | { type: 'email'; to: string; subject: string; body: string }
  | { type: 'tel'; tel: string }
  | { type: 'sms'; tel: string; body: string }
  | { type: 'geo'; lat: number | null; lng: number | null; query: string; mapUrl: string }
  | { type: 'event'; title: string; start: string; end: string; location: string; description: string; ics: string }
  | { type: 'text'; text: string };

export type UrlCheck = { level: 'ok' | 'warn' | 'danger'; message: string };

/** WIFI:/MECARD: 形式の「キー:値;」を分解する（\ でエスケープされた文字に対応） */
export function splitFields(body: string): [string, string][] {
  const out: [string, string][] = [];
  let i = 0;
  while (i < body.length) {
    const colon = body.indexOf(':', i);
    if (colon < 0) break;
    const key = body.slice(i, colon).toUpperCase();
    let j = colon + 1;
    let val = '';
    let quoted = false;
    if (body[j] === '"') {
      // "..." で囲まれた値
      const close = findUnescaped(body, '"', j + 1);
      if (close > 0 && (body[close + 1] === ';' || close + 1 >= body.length)) {
        quoted = true;
        val = unescapeField(body.slice(j + 1, close));
        j = close + 1;
      }
    }
    if (!quoted) {
      while (j < body.length && body[j] !== ';') {
        if (body[j] === '\\' && j + 1 < body.length) {
          val += body[j + 1];
          j += 2;
        } else {
          val += body[j];
          j += 1;
        }
      }
    }
    if (key) out.push([key, val]);
    i = j + 1;
    while (body[i] === ';') i += 1;
  }
  return out;
}

function findUnescaped(s: string, ch: string, from: number): number {
  for (let k = from; k < s.length; k += 1) {
    if (s[k] === '\\') k += 1;
    else if (s[k] === ch) return k;
  }
  return -1;
}

const unescapeField = (s: string) => s.replace(/\\(.)/g, '$1');

/** vCard / iCalendar の折り返し行を戻し、プロパティ名（パラメータを除く）と値に分ける */
export function contentLines(text: string): { name: string; params: string; value: string }[] {
  const unfolded = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  return unfolded
    .split('\n')
    .map((l) => {
      const c = l.indexOf(':');
      if (c < 0) return null;
      const head = l.slice(0, c);
      const semi = head.indexOf(';');
      return { name: (semi < 0 ? head : head.slice(0, semi)).toUpperCase(), params: semi < 0 ? '' : head.slice(semi + 1), value: l.slice(c + 1) };
    })
    .filter((x): x is { name: string; params: string; value: string } => !!x);
}

export const unescapeText = (s: string) => s.replace(/\\[nN]/g, '\n').replace(/\\([\\;,])/g, '$1');

/** 区切り文字（エスケープされていない ;）で分ける */
function splitStruct(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === '\\' && i + 1 < s.length) {
      cur += s[i] + s[i + 1];
      i += 1;
    } else if (s[i] === ';') {
      out.push(cur);
      cur = '';
    } else cur += s[i];
  }
  out.push(cur);
  return out.map(unescapeText);
}

const SHORTENERS = ['bit.ly', 't.co', 'tinyurl.com', 'is.gd', 'ow.ly', 'buff.ly', 'goo.gl', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'x.gd', 't.ly', 'tiny.cc'];

/** URL を開く前の安全確認 */
export function checkUrl(raw: string): UrlCheck[] {
  const checks: UrlCheck[] = [];
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return [{ level: 'danger', message: 'URL の形式として正しくありません。' }];
  }
  const proto = u.protocol;
  if (proto === 'javascript:' || proto === 'data:' || proto === 'file:' || proto === 'vbscript:') {
    return [{ level: 'danger', message: `「${proto}」で始まる URL は危険なため開けません。` }];
  }
  if (proto === 'http:') checks.push({ level: 'warn', message: '暗号化されていない http:// の URL です。個人情報やパスワードを入力しないでください。' });
  const host = u.hostname;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) checks.push({ level: 'warn', message: 'ドメイン名ではなく IP アドレスの URL です。公式サイトではない可能性があります。' });
  if (host.split('.').some((p) => p.startsWith('xn--'))) checks.push({ level: 'danger', message: `国際化ドメイン（${host}）が含まれます。見た目がよく似た偽サイトの可能性があります。` });
  if (u.username || u.password) checks.push({ level: 'danger', message: 'URL に「@」でユーザー名が埋め込まれています。実際の行き先は @ の後ろのドメインです。' });
  if (SHORTENERS.includes(host.replace(/^www\./, ''))) checks.push({ level: 'warn', message: '短縮 URL です。開くまで本当の行き先がわかりません。' });
  if (host.split('.').length > 5) checks.push({ level: 'warn', message: 'サブドメインがとても多い URL です。ドメインの末尾をよく確認してください。' });
  if (u.port) checks.push({ level: 'warn', message: `通常と異なるポート番号（${u.port}）が指定されています。` });
  if (/\.(apk|exe|msi|dmg|scr|bat|ipa)$/i.test(u.pathname)) checks.push({ level: 'danger', message: 'アプリやプログラムのファイルを直接ダウンロードする URL です。' });
  if (!checks.length) checks.push({ level: 'ok', message: '目立った危険は見つかりませんでした。それでも、行き先のドメインが正しいか確認してから開いてください。' });
  return checks;
}

/** URL を「スキーム・ドメイン・残り」に分けて表示するため */
export function splitUrl(raw: string): { before: string; host: string; after: string } {
  try {
    const u = new URL(raw);
    const i = raw.toLowerCase().indexOf(u.host.toLowerCase());
    if (i >= 0) return { before: raw.slice(0, i), host: raw.slice(i, i + u.host.length), after: raw.slice(i + u.host.length) };
  } catch {
    /* そのまま */
  }
  return { before: '', host: raw, after: '' };
}

function parseVcard(text: string): Parsed {
  const lines = contentLines(text);
  const get = (n: string) => lines.find((l) => l.name === n)?.value ?? '';
  const all = (n: string) => lines.filter((l) => l.name === n).map((l) => unescapeText(l.value)).filter(Boolean);
  const n = splitStruct(get('N'));
  const name = unescapeText(get('FN')) || [n[0], n[1]].filter(Boolean).join(' ');
  const kana = [unescapeText(get('X-PHONETIC-LAST-NAME')), unescapeText(get('X-PHONETIC-FIRST-NAME'))].filter(Boolean).join(' ') || unescapeText(get('SORT-STRING'));
  const adrRaw = get('ADR');
  const adr = adrRaw ? splitStruct(adrRaw) : [];
  // 郵便番号（6 番目）＋ 都道府県・市区町村・番地
  const address = adr.length ? [adr[5] ? `〒${adr[5]}` : '', adr[4], adr[3], adr[2], adr[1], adr[6]].filter(Boolean).join(' ') : '';
  return {
    type: 'contact',
    name,
    kana,
    org: splitStruct(get('ORG')).filter(Boolean).join(' '),
    title: unescapeText(get('TITLE')),
    tels: all('TEL'),
    emails: all('EMAIL'),
    urls: all('URL'),
    address,
    note: unescapeText(get('NOTE')),
    vcf: text.replace(/\r?\n/g, '\r\n') + (text.endsWith('\n') ? '' : '\r\n'),
  };
}

function parseMecard(text: string): Parsed {
  const f = splitFields(text.slice('MECARD:'.length));
  const get = (k: string) => f.find(([a]) => a === k)?.[1] ?? '';
  const all = (k: string) => f.filter(([a]) => a === k).map(([, v]) => v).filter(Boolean);
  const name = get('N').split(',').filter(Boolean).join(' ');
  const kana = get('SOUND').split(',').filter(Boolean).join(' ');
  const c = { name, kana, org: '', title: '', tels: all('TEL'), emails: all('EMAIL'), urls: all('URL'), address: get('ADR'), note: get('NOTE') };
  return { type: 'contact', ...c, vcf: toVcf(c) };
}

/** 連絡先から .vcf（vCard 3.0）を作る */
export function toVcf(c: { name: string; kana: string; org: string; title: string; tels: string[]; emails: string[]; urls: string[]; address: string; note: string }): string {
  const e = (s: string) => s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');
  const parts = c.name.split(/\s+/);
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${e(parts[0] ?? '')};${e(parts.slice(1).join(' '))};;;`, `FN:${e(c.name)}`];
  if (c.kana) lines.push(`SORT-STRING:${e(c.kana)}`);
  if (c.org) lines.push(`ORG:${e(c.org)}`);
  if (c.title) lines.push(`TITLE:${e(c.title)}`);
  for (const t of c.tels) lines.push(`TEL:${t}`);
  for (const m of c.emails) lines.push(`EMAIL:${m}`);
  for (const u of c.urls) lines.push(`URL:${u}`);
  if (c.address) lines.push(`ADR:;;${e(c.address)};;;;`);
  if (c.note) lines.push(`NOTE:${e(c.note)}`);
  lines.push('END:VCARD');
  return lines.join('\r\n') + '\r\n';
}

/** "20261201T100000" → "2026/12/01 10:00" */
export function formatIcalDate(v: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(v);
  if (!m) return v;
  return `${m[1]}/${m[2]}/${m[3]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}${v.endsWith('Z') ? '（UTC）' : ''}`;
}

function parseEvent(text: string): Parsed {
  const lines = contentLines(text);
  const get = (n: string) => unescapeText(lines.find((l) => l.name === n)?.value ?? '');
  const body = text.includes('BEGIN:VCALENDAR') ? text : `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Qrin//JA\n${text.trim()}\nEND:VCALENDAR`;
  return {
    type: 'event',
    title: get('SUMMARY'),
    start: formatIcalDate(get('DTSTART')),
    end: formatIcalDate(get('DTEND')),
    location: get('LOCATION'),
    description: get('DESCRIPTION'),
    ics: body.replace(/\r?\n/g, '\r\n') + '\r\n',
  };
}

function parseQuery(q: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const kv of q.split('&')) {
    const i = kv.indexOf('=');
    if (i < 0) continue;
    try {
      out[kv.slice(0, i).toLowerCase()] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    } catch {
      out[kv.slice(0, i).toLowerCase()] = kv.slice(i + 1);
    }
  }
  return out;
}

export function parseContent(raw: string): Parsed {
  const text = raw.trim();
  const upper = text.toUpperCase();
  if (upper.startsWith('WIFI:')) {
    const f = splitFields(text.slice(5));
    const get = (k: string) => f.find(([a]) => a === k)?.[1] ?? '';
    return { type: 'wifi', ssid: get('S'), auth: get('T') || 'nopass', password: get('P'), hidden: get('H').toLowerCase() === 'true' };
  }
  if (upper.startsWith('BEGIN:VCARD')) return parseVcard(text);
  if (upper.startsWith('MECARD:')) return parseMecard(text);
  if (upper.startsWith('BEGIN:VEVENT') || upper.startsWith('BEGIN:VCALENDAR')) return parseEvent(text);
  if (upper.startsWith('MAILTO:')) {
    const [addr, q = ''] = text.slice(7).split('?');
    const p = parseQuery(q);
    return { type: 'email', to: decodeURIComponent(addr), subject: p.subject ?? '', body: p.body ?? '' };
  }
  if (upper.startsWith('MATMSG:')) {
    const f = splitFields(text.slice(7));
    const get = (k: string) => f.find(([a]) => a === k)?.[1] ?? '';
    return { type: 'email', to: get('TO'), subject: get('SUB'), body: get('BODY') };
  }
  if (upper.startsWith('TEL:')) return { type: 'tel', tel: text.slice(4) };
  if (upper.startsWith('SMSTO:') || upper.startsWith('SMS:')) {
    const rest = text.slice(text.indexOf(':') + 1);
    if (upper.startsWith('SMS:') && rest.includes('?')) {
      const [tel, q] = rest.split('?');
      return { type: 'sms', tel, body: parseQuery(q).body ?? '' };
    }
    const i = rest.indexOf(':');
    return i < 0 ? { type: 'sms', tel: rest, body: '' } : { type: 'sms', tel: rest.slice(0, i), body: rest.slice(i + 1) };
  }
  if (upper.startsWith('GEO:')) {
    const [coords, q = ''] = text.slice(4).split('?');
    const [a, b] = coords.split(',').map(Number);
    const query = parseQuery(q).q ?? '';
    const hasCoords = Number.isFinite(a) && Number.isFinite(b) && !(a === 0 && b === 0 && query);
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hasCoords ? `${a},${b}` : query)}`;
    return { type: 'geo', lat: hasCoords ? a : null, lng: hasCoords ? b : null, query, mapUrl };
  }
  if (/^(javascript|data|vbscript|file):/i.test(text)) return { type: 'url', url: text, checks: checkUrl(text) };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text) && !/\s/.test(text)) return { type: 'url', url: text, checks: checkUrl(text) };
  if (/^(www\.)[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(text)) {
    const url = `https://${text}`;
    return { type: 'url', url, checks: checkUrl(url) };
  }
  return { type: 'text', text: raw };
}

export const PARSED_LABEL: Record<Parsed['type'], string> = {
  url: 'URL',
  wifi: 'Wi-Fi',
  contact: '連絡先',
  email: 'メール',
  tel: '電話番号',
  sms: 'SMS',
  geo: '場所',
  event: '予定',
  text: 'テキスト',
};
