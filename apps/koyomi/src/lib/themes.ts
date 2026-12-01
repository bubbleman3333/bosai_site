/** カレンダー（印刷面）の色のテーマ。画面のダークモードとは別で、印刷面は常に白い紙の上の色 */
export type Theme = {
  id: string;
  name: string;
  /** 見出し・月名 */
  accent: string;
  /** 曜日の見出しの背景 */
  head: string;
  /** 罫線 */
  line: string;
  sat: string;
  sun: string;
  /** 土日・祝日のマスの淡い背景 */
  satBg: string;
  sunBg: string;
  /** 予定の文字 */
  ink: string;
};

const t = (id: string, name: string, accent: string, head: string, line: string, sat: string, sun: string, satBg: string, sunBg: string, ink = '#1f2328'): Theme => ({
  id, name, accent, head, line, sat, sun, satBg, sunBg, ink,
});

export const THEMES: Theme[] = [
  t('sumi', '墨（すみ）', '#1f2328', '#eceae6', '#8a857d', '#1d4ed8', '#c0262d', '#eef3ff', '#fff0f0'),
  t('ai', '藍（あい）', '#1e3a8a', '#e3e9f7', '#8796bd', '#1d4ed8', '#c0262d', '#edf2ff', '#fff0f0'),
  t('shu', '朱（しゅ）', '#b4321f', '#f8e7e1', '#c49c90', '#1d4ed8', '#b4321f', '#eef3ff', '#fdeee9'),
  t('matcha', '抹茶', '#3f6212', '#e9f0dc', '#9aae7b', '#1d4ed8', '#c0262d', '#eef3ff', '#fff0f0'),
  t('sakura', '桜', '#be185d', '#fbe7f0', '#d9a3bb', '#1d4ed8', '#be185d', '#eef3ff', '#fdecf3'),
  t('sora', '空', '#0369a1', '#e0f2fe', '#8cbfdb', '#0369a1', '#c0262d', '#e8f5fd', '#fff0f0'),
  t('kogane', '黄金', '#92400e', '#fbf1d9', '#c9ad78', '#1d4ed8', '#b91c1c', '#eef3ff', '#fff0ec'),
  t('fuji', '藤', '#6b21a8', '#f1e8fb', '#b59bd0', '#1d4ed8', '#be123c', '#eef3ff', '#fff0f3'),
  t('umi', '海', '#0f766e', '#dcf3f0', '#85bdb6', '#1d4ed8', '#c0262d', '#eef3ff', '#fff0f0'),
  t('mikan', 'みかん', '#c2410c', '#fdeedd', '#dfac87', '#1d4ed8', '#c2410c', '#eef3ff', '#fff1e6'),
  t('hai', '灰（モダン）', '#374151', '#f1f2f4', '#a3a8b0', '#2563eb', '#dc2626', '#f1f5ff', '#fff1f1'),
  t('kodomo', 'こども', '#7c3aed', '#fef3c7', '#d7b56d', '#2563eb', '#e11d48', '#e0f2fe', '#ffe4e6'),
];

/** 白黒印刷向け（色の代わりに太さと網かけで区別する） */
export const MONO: Theme = t('mono', '白黒', '#000000', '#e6e6e6', '#555555', '#000000', '#000000', '#f0f0f0', '#dcdcdc', '#000000');

export const themeOf = (id: string, mono: boolean): Theme => (mono ? MONO : (THEMES.find((x) => x.id === id) ?? THEMES[0]));
