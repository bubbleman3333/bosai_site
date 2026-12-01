/**
 * QR コードの中央に入れられる内蔵アイコン（自作の SVG。ブランドのロゴは入れていない）。
 * 'icon:wifi' のような id から、色を埋めた data: URL を作る。
 */
export const ICONS: { id: string; label: string; glyph: string }[] = [
  { id: 'wifi', label: 'Wi-Fi', glyph: '<path d="M8 22a22 22 0 0 1 32 0" /><path d="M14 28a13 13 0 0 1 20 0" /><path d="M20 34a5 5 0 0 1 8 0" /><circle cx="24" cy="38.5" r="1.6" fill="#fff" stroke="none"/>' },
  { id: 'phone', label: '電話', glyph: '<path d="M15 9h6l3 8-4 3a20 20 0 0 0 8 8l3-4 8 3v6a3 3 0 0 1-3 3A27 27 0 0 1 12 12a3 3 0 0 1 3-3z" />' },
  { id: 'mail', label: 'メール', glyph: '<rect x="9" y="13" width="30" height="22" rx="3" /><path d="M10 15l14 11 14-11" />' },
  { id: 'pin', label: '地図', glyph: '<path d="M24 41s12-11 12-20a12 12 0 0 0-24 0c0 9 12 20 12 20z" /><circle cx="24" cy="21" r="4.5" />' },
  { id: 'calendar', label: '予定', glyph: '<rect x="10" y="12" width="28" height="26" rx="3" /><path d="M10 19h28M17 9v6M31 9v6" /><path d="M17 27h4M27 27h4M17 32h4" />' },
  { id: 'chat', label: '吹き出し', glyph: '<path d="M10 14a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H22l-8 7v-7a4 4 0 0 1-4-4z" />' },
  { id: 'person', label: '人', glyph: '<circle cx="24" cy="17" r="7" /><path d="M11 39a13 13 0 0 1 26 0" />' },
  { id: 'link', label: 'リンク', glyph: '<path d="M21 27a6 6 0 0 0 8.5 0l6-6a6 6 0 0 0-8.5-8.5l-2 2" /><path d="M27 21a6 6 0 0 0-8.5 0l-6 6a6 6 0 0 0 8.5 8.5l2-2" />' },
  { id: 'menu', label: 'メニュー', glyph: '<path d="M16 9v30M12 9v8a4 4 0 0 0 8 0V9" /><path d="M32 39V9c-4 2-6 8-6 14h6" />' },
  { id: 'cart', label: 'お買い物', glyph: '<path d="M8 11h5l4 19h18l3-13H15" /><circle cx="19" cy="36" r="2.2" /><circle cx="33" cy="36" r="2.2" />' },
  { id: 'heart', label: 'ハート', glyph: '<path d="M24 38S9 29 9 19a7.5 7.5 0 0 1 15-2 7.5 7.5 0 0 1 15 2c0 10-15 19-15 19z" />' },
  { id: 'star', label: '星', glyph: '<path d="M24 8l4.9 10 11 1.6-8 7.8 1.9 11L24 33.2l-9.8 5.2 1.9-11-8-7.8 11-1.6z" />' },
];

export function iconSvg(id: string, color: string): string {
  const icon = ICONS.find((i) => i.id === id) ?? ICONS[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="240" height="240"><rect width="48" height="48" rx="11" fill="${color}"/><g fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${icon.glyph}</g></svg>`;
}

export function iconDataUrl(id: string, color: string): string {
  const svg = iconSvg(id, color);
  // btoa は Latin-1 しか受けないので、ASCII だけの SVG であることに頼る
  return `data:image/svg+xml;base64,${typeof btoa === 'function' ? btoa(svg) : Buffer.from(svg).toString('base64')}`;
}

/** design.logo（'icon:wifi' / 'data:…'）を実際の画像 URL にする */
export function logoHref(logo: string | null, fg: string): string | null {
  if (!logo) return null;
  if (logo.startsWith('icon:')) return iconDataUrl(logo.slice(5), fg);
  return logo;
}
