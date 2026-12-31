import { describe, expect, it } from 'vitest';
import { act, startDay } from '../src/sim/engine.ts';
import { PEOPLE, PERSON_ORDER, PROJECT_ORDER } from '../src/sim/people.ts';
import { goalOf, needPlace, type Place } from '../src/world/route.ts';

describe('3D の行き先', () => {
  it('どの人・現場・出社の選び方でも、朝の場面を順に通って仕事場に着く', () => {
    for (const person of PERSON_ORDER) for (const project of PROJECT_ORDER) for (const style of ['office', 'remote'] as const) {
      let d = startDay({ seed: 3, month: 1, grade: 1, project, company: 'table', skills: PEOPLE[person].skills });
      let place: Place = needPlace(d);
      const went: Place[] = [place];
      for (let i = 0; i < 30 && d.phase === 'morning'; i++) {
        const g = goalOf(d, place);
        expect(g.label).not.toBe('');
        if (g.kind === 'exit') went.push((place = g.next!));
        else d = act(d, { k: 'scene', i: d.scene === 'wake' && style === 'remote' && project !== 'bank' ? (project === 'web' ? 0 : 2) : d.scene === 'wake' && project === 'web' ? 2 : 0 });
      }
      expect(d.phase).toBe('work');
      expect(place).toBe(d.style === 'office' ? 'office' : 'home');
      expect(went).toEqual(d.style === 'office' ? ['home', 'platform', 'train', 'lobby', 'office'] : ['home']);
    }
  });
});
