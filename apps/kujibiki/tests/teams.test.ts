import { describe, expect, it } from 'vitest';
import { makeTeams, parseAvoid, parseNameList, teamLabel, teamsBySize, type TeamOptions } from '../src/lib/teams.ts';
import { parseRoster, type Member } from '../src/lib/roster.ts';

const people = (n: number, f: (i: number) => Partial<Member> = () => ({})): Member[] => Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, group: '', level: 0, weight: 1, ...f(i) }));
const opt = (o: Partial<TeamOptions>): TeamOptions => ({ teamCount: 2, balanceGroup: false, balanceLevel: false, leaders: [], avoid: [], ...o });
const teamOf = (teams: Member[][], name: string) => teams.findIndex((t) => t.some((m) => m.name === name));

describe('チーム分け', () => {
  it('全員がちょうど 1 回ずつ入り、人数の差は最大 1', () => {
    for (const [n, k] of [[10, 3], [7, 2], [12, 4], [5, 5], [23, 6], [1, 1]]) {
      for (let rep = 0; rep < 20; rep++) {
        const r = makeTeams(people(n), opt({ teamCount: k }));
        expect(r.error).toBeUndefined();
        expect(r.teams).toHaveLength(k);
        const all = r.teams.flat().map((m) => m.name).sort();
        expect(all).toEqual(people(n).map((m) => m.name).sort());
        const sizes = r.teams.map((t) => t.length);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('男女（グループ）を均等に: 各チームの人数差が 1 以下', () => {
    const ms = people(16, (i) => ({ group: i < 6 ? '女' : '男' }));
    for (let rep = 0; rep < 30; rep++) {
      const r = makeTeams(ms, opt({ teamCount: 3, balanceGroup: true }));
      for (const g of ['女', '男']) {
        const c = r.teams.map((t) => t.filter((m) => m.group === g).length);
        expect(Math.max(...c) - Math.min(...c), `${g}: ${c}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('経験者を均等に: 経験者の人数差が 1 以下', () => {
    const ms = people(12, (i) => ({ level: i % 3 === 0 ? 1 : 0 }));
    for (let rep = 0; rep < 30; rep++) {
      const r = makeTeams(ms, opt({ teamCount: 2, balanceLevel: true }));
      const c = r.teams.map((t) => t.reduce((s, m) => s + m.level, 0));
      expect(Math.abs(c[0] - c[1])).toBeLessThanOrEqual(1);
    }
  });

  it('一緒にしたくない組み合わせは別のチームになる', () => {
    const avoid = parseAvoid('P1-P2\nP3 と P4\nP5,P6,P7');
    expect(avoid).toContainEqual(['P5', 'P7']);
    for (let rep = 0; rep < 50; rep++) {
      const r = makeTeams(people(12), opt({ teamCount: 3, avoid }));
      expect(r.violations).toEqual([]);
      for (const [a, b] of avoid) expect(teamOf(r.teams, a)).not.toBe(teamOf(r.teams, b));
    }
  });

  it('リーダーは別々のチームに 1 人ずつ、チームの先頭に入る', () => {
    for (let rep = 0; rep < 30; rep++) {
      const r = makeTeams(people(12), opt({ teamCount: 3, leaders: ['P2', 'P5', 'P9'], avoid: [['P1', 'P3']], balanceLevel: true }));
      const ts = ['P2', 'P5', 'P9'].map((l) => teamOf(r.teams, l));
      expect(new Set(ts).size).toBe(3);
      for (const t of r.teams) expect(['P2', 'P5', 'P9']).toContain(t[0].name);
      expect(r.leaders).toEqual(['P2', 'P5', 'P9']);
    }
  });

  it('条件を全部いっしょに: 男女・経験者・リーダー・組み合わせ', () => {
    const { members } = parseRoster(['名前,性別,経験', ...Array.from({ length: 18 }, (_, i) => `M${i},${i % 2 ? '男' : '女'},${i % 4 === 0 ? '○' : ''}`)].join('\n'));
    for (let rep = 0; rep < 20; rep++) {
      const r = makeTeams(members, opt({ teamCount: 3, balanceGroup: true, balanceLevel: true, leaders: ['M1', 'M2', 'M3'], avoid: [['M4', 'M5'], ['M6', 'M7']] }));
      expect(r.violations).toEqual([]);
      const g = r.teams.map((t) => t.filter((m) => m.group === '男').length);
      expect(Math.max(...g) - Math.min(...g)).toBeLessThanOrEqual(1);
      const lv = r.teams.map((t) => t.reduce((s, m) => s + m.level, 0));
      expect(Math.max(...lv) - Math.min(...lv)).toBeLessThanOrEqual(1);
    }
  });

  it('できない条件はエラー・守れない組み合わせは知らせる・名簿にない名前は unknown', () => {
    expect(makeTeams(people(3), opt({ teamCount: 5 })).error).toMatch(/3 人を 5 チーム/);
    expect(makeTeams(people(6), opt({ teamCount: 2, leaders: ['P1', 'P2', 'P3'] })).error).toMatch(/リーダー/);
    expect(makeTeams([], opt({})).error).toBeTruthy();
    // 3 人とも別々にしたいが 2 チームしかない → 1 組は守れない
    const r = makeTeams(people(4), opt({ teamCount: 2, avoid: parseAvoid('P1,P2,P3') }));
    expect(r.violations.length).toBe(1);
    const u = makeTeams(people(4), opt({ leaders: ['だれか'], avoid: [['P1', 'いない人']] }));
    expect(u.unknown.sort()).toEqual(['いない人', 'だれか']);
  });

  it('名前の表記ゆれ（全角・敬称）でもリーダー・組み合わせを見つける', () => {
    const ms: Member[] = [{ name: '佐藤', group: '', level: 0, weight: 1 }, { name: 'Ｋｅｎ', group: '', level: 0, weight: 1 }, ...people(4)];
    const r = makeTeams(ms, opt({ teamCount: 2, leaders: ['佐藤さん', 'ken'] }));
    expect(r.unknown).toEqual([]);
    expect(teamOf(r.teams, '佐藤')).not.toBe(teamOf(r.teams, 'Ｋｅｎ'));
  });

  it('補助: チーム名・人数からチーム数・名前の一覧', () => {
    expect(teamLabel(0)).toBe('チーム A');
    expect(teamLabel(26)).toBe('チーム 27');
    expect(teamsBySize(10, 3)).toBe(3);
    expect(teamsBySize(10, 5)).toBe(2);
    expect(parseNameList('佐藤、鈴木\n高橋')).toEqual(['佐藤', '鈴木', '高橋']);
  });
});
