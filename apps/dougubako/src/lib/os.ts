export type Os = 'windows' | 'mac' | 'linux';
export const OS_LABEL: Record<Os, string> = { windows: 'Windows', mac: 'Mac', linux: 'Linux' };

/** パソコンの OS を推定する。スマホ・タブレットは null（ダウンロードをすすめない） */
export function detectOs(ua: string, platform = ''): Os | null {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return null;
  if (/Windows/i.test(ua) || /^Win/i.test(platform)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(ua) || /^Mac/i.test(platform)) return 'mac';
  if (/Linux|X11|CrOS/i.test(ua)) return /CrOS/.test(ua) ? null : 'linux';
  return null;
}
