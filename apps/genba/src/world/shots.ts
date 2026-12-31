/** ストーリーの場面ごとの、カメラと人の置き方 */
import type { ProjectId } from '../sim/types.ts';
import type { Shot, Who } from '../sim/story.ts';
import type { Pose } from './person.ts';
import type { Place } from './route.ts';

type V = [number, number, number];
type Actor = { who: string; x: number; z: number; ry: number; pose: Pose };
export type ShotDef = { place: Place; project: ProjectId; from: V; to: V; look: V; t: number; dur?: number; people: Actor[] };
const PI = Math.PI;
const P = (who: string, x: number, z: number, ry: number, pose: Pose = 'stand'): Actor => ({ who, x, z, ry, pose });

/** 9 か月目からは、別の現場になる */
export function shotOf(shot: Shot, who: Who, month: number): ShotDef {
  const site: ProjectId = month >= 9 ? 'web' : 'bank';
  const talk = who === 'none' ? [] : [who];
  switch (shot) {
    case 'hq': return { place: 'office', project: 'maker', from: [3.6, 1.6, 3], to: [1.75, 1.5, 2.7], look: [-0.1, 1.42, 2.3], t: who === 'boss' ? 1150 : 620, people: [...talk.map((w) => P(w, -0.1, 2.3, -PI / 2 - 0.2)), ...(who === 'kouhai' ? [P('sales', -1.9, 1.75, -PI / 2 - 0.3)] : [P('sales', -1.3, 3.1, -PI / 2), P('kouhai', -1.6, 1.8, -PI / 2 - 0.3)])] };
    case 'hqroom': return { place: 'office', project: 'maker', from: [-7.5, 1.45, 3.6], to: [-8.9, 1.25, 4.6], look: [-9.4, 1.14, 6.2], t: 640, people: talk.map((w) => P(w, -9.4, 6.26, 0, 'sit')) };
    case 'lobby': return { place: 'lobby', project: site, from: [-0.6, 1.62, 17], to: [0.2, 1.58, 14.4], look: [1, 1.42, 12.6], t: 540, people: talk.map((w) => P(w, 1, 12.6, PI + 0.35)) };
    case 'enter': return { place: 'office', project: site, from: [10.4, 1.6, 5.6], to: [9, 1.55, 1.9], look: [1.4, 1, -1.6], t: 535, dur: 4, people: [] };
    case 'meeting': return { place: 'office', project: site, from: [-7.6, 1.5, 3.3], to: [-9, 1.28, 4.2], look: [-9.5, 1.12, 6.2], t: 630, people: [...talk.map((w) => P(w, -9.4, 6.26, 0, 'sit')), ...(month < 6 ? [P('member', -8.3, 6.26, 0.25, 'sit')] : [])] };
    case 'lounge': return { place: 'office', project: site, from: [-1.7, 1.5, 4.9], to: [-2.82, 1.22, 5.3], look: [-2.95, 1.12, 6.6], t: 740, people: [P(who === 'none' ? 'member' : who, -2.82, 6.6, 0, 'eat'), P('guard', -3.58, 6.6, 0, 'eat')] };
    case 'loungeSales': return { place: 'office', project: site, from: [7, 1.5, 4.4], to: [5.98, 1.22, 4.75], look: [5.98, 1.12, 6], t: 900, people: talk.map((w) => P(w, 5.98, 6.02, 0, 'sit')) };
    case 'visit': return { place: 'office', project: site, from: [1.5, 1.24, -1.55], to: [1.38, 1.24, -1.4], look: [0.15, 1.44, -0.75], t: 800, people: talk.map((w) => P(w, 0.15, -0.75, -1.1)) };
    case 'home': return { place: 'home', project: site, from: [0.6, 1.55, 2], to: [-0.1, 1.42, 1.1], look: [-0.9, 0.95, -2.6], t: 1090, people: [] };
    case 'train': return { place: 'train', project: site, from: [-2.4, 1.58, 0.5], to: [-2.5, 1.56, 0.4], look: [-3.6, 1.45, -1.2], t: 1090, people: [] };
    case 'night': return { place: 'office', project: site, from: [1.0, 1.5, -0.9], to: [1.38, 1.24, -1.4], look: who === 'leader' ? [0.15, 1.44, -0.75] : [3, 1.12, -2.4], t: 1240, people: who === 'leader' ? [P('leader', 0.15, -0.75, -1.1)] : [] };
    default: return { place: 'office', project: site, from: [0.6, 1.5, -0.7], to: [1.3, 1.26, -1.35], look: [2.25, 1.02, -1.45], t: 600, people: [] };
  }
}
