/** 次にどこへ行くか。1 日の状態だけから決める（画面にも 3D にも触れない） */
import { PROJECTS } from '../sim/people.ts';
import type { Day } from '../sim/types.ts';

export type Place = 'home' | 'platform' | 'train' | 'lobby' | 'office';
export const PLACE_NAME: Record<Place, string> = { home: '自宅', platform: '駅のホーム', train: '電車の中', lobby: '客先のビル', office: '客先のオフィス' };
export type Goal = {
  spot: string;
  label: string;
  /** exit 次の場所へ / scene 場面が始まる / desk 席で仕事 / end 1 日の終わり */
  kind: 'exit' | 'scene' | 'desk' | 'end';
  /** その場ですぐ始まる */
  now?: boolean;
  next?: Place;
};
const CHAIN: Place[] = ['home', 'platform', 'train', 'lobby', 'office'];
const EXIT: Partial<Record<Place, [string, string]>> = {
  home: ['door', '玄関を出て、駅へ向かう'],
  platform: ['traindoor', '電車に乗る'],
  train: ['alight', '電車を降りる'],
  lobby: ['elevator', 'エレベーターで、オフィスの階へ'],
};
const MORNING: Record<string, [Place, string, string]> = {
  wake: ['home', 'alarm', 'スマホのアラームを止める'],
  platform: ['platform', 'board', '遅延の案内を見る'],
  train: ['train', 'strap', 'つり革につかまる'],
  gate: ['lobby', 'gate', 'ビルに入り、入館証をかざす'],
  pc: ['office', 'desk', '自席に座って PC を開く'],
  vpn: ['home', 'desk', '机に向かって PC を開く'],
};

/** いまの場面が起きる場所 */
export function needPlace(d: Day): Place {
  if (d.phase === 'morning') return MORNING[d.scene ?? 'wake']?.[0] ?? 'home';
  return d.style === 'office' ? 'office' : 'home';
}

export function goalOf(d: Day, place: Place): Goal {
  const need = needPlace(d);
  if (need !== place) {
    const [spot, label] = EXIT[place] ?? ['desk', ''];
    return { spot, label, kind: 'exit', next: CHAIN[Math.min(CHAIN.length - 1, CHAIN.indexOf(place) + 1)] };
  }
  const office = place === 'office';
  if (d.phase === 'done') return office ? { spot: 'elevator', label: 'お疲れさまでした。エレベーターで帰る', kind: 'end' } : { spot: 'bed', label: 'お疲れさまでした。ベッドに倒れこむ', kind: 'end' };
  if (d.phase === 'morning') {
    const [, spot, label] = MORNING[d.scene ?? 'wake'];
    return { spot, label, kind: 'scene' };
  }
  if (d.phase === 'close') return { spot: 'desk', label: '席に戻って、勤怠と日報を出す', kind: 'desk' };
  const who = PROJECTS[d.project].leader;
  switch (d.scene) {
    case null: return { spot: 'desk', label: '席で仕事を進める', kind: 'desk' };
    case 'asakai': return office ? { spot: 'meeting', label: '9:30 の朝会。会議室へ行く', kind: 'scene' } : { spot: 'desk', label: '9:30 の朝会。PC の前へ', kind: 'scene' };
    case 'lunch': return office ? { spot: 'lunch', label: '12:00。ラウンジで昼休み', kind: 'scene' } : { spot: 'kitchen', label: '12:00。台所で昼ごはん', kind: 'scene' };
    case 'mendan': return office ? { spot: 'sales', label: 'ラウンジで、営業の桐谷さんと話す', kind: 'scene' } : { spot: 'desk', label: '営業の桐谷さんと、画面ごしに話す', kind: 'scene' };
    case 'chotto':
    case 'misete': return office ? { spot: 'desk', label: `${who}さんが席に来ている`, kind: 'scene' } : { spot: 'desk', label: `${who}さんから通話の着信`, kind: 'scene' };
    default: return { spot: 'desk', label: '', kind: 'scene', now: true };
  }
}
