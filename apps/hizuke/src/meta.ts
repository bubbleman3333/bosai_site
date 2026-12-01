/** ツールの一覧（アプリ本体とサイト生成の両方で使う。ここには重い依存を入れない） */
export type ToolId = 'nissu' | 'nanichigo' | 'eigyoubi' | 'nenrei' | 'wareki' | 'kigen' | 'jikan' | 'shukujitsu';

export const TOOLS: Array<{ id: ToolId; label: string; short: string; icon: string }> = [
  { id: 'nissu', label: '日数計算', short: '日数', icon: '↔' },
  { id: 'nanichigo', label: '何日後・何日前', short: '何日後', icon: '→' },
  { id: 'eigyoubi', label: '営業日計算', short: '営業日', icon: '▦' },
  { id: 'kigen', label: '期限・締め切り', short: '期限', icon: '⚑' },
  { id: 'nenrei', label: '年齢・学年', short: '年齢', icon: '◔' },
  { id: 'wareki', label: '和暦⇔西暦', short: '和暦', icon: '和' },
  { id: 'jikan', label: '時間計算', short: '時間', icon: '◷' },
  { id: 'shukujitsu', label: '祝日カレンダー', short: '祝日', icon: '◎' },
];
