import { describe, expect, it } from 'vitest';
import { createList, normalizeCond } from '../src/core/build.ts';
import { codeFromHash, decodeShare, encodeShare, fromB64url, pack, shareUrl, toB64url, unpack } from '../src/core/share.ts';
import { listText, lineHref } from '../src/core/text.ts';
import { tplById } from '../src/data/templates.ts';

const t = tplById('ryokou')!;
const list = createList(t, normalizeCond(t, { n: 2, adults: 2, kids: 1, season: 'winter', opts: ['car'] }), 1);
list.items[0].done = true;
list.items[1].star = true;
list.items[2].note = 'メモ';
list.items.push({ id: 'cz', name: '日傘 & "引用" <b>', cat: 'other', qty: 2, unit: '本', done: false });

describe('共有 URL の往復', () => {
  it('圧縮して URL に入れ、同じ中身に戻る（チェック・印・メモ・数量）', async () => {
    const code = await encodeShare(list);
    expect(code[0]).toBe('z');
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = (await decodeShare(code))!;
    expect(back.title).toBe(list.title);
    expect(back.items.length).toBe(list.items.length);
    expect(back.items.map((i) => [i.name, i.qty, i.unit, i.done])).toEqual(list.items.map((i) => [i.name, i.qty, i.unit, i.done]));
    expect(back.items.map((i) => back.cats.find((c) => c.id === i.cat)!.name)).toEqual(list.items.map((i) => list.cats.find((c) => c.id === i.cat)!.name));
    expect(back.items[1].star).toBe(true);
    expect(back.items[2].note).toBe('メモ');
    // 圧縮でかなり短くなる
    expect(code.length).toBeLessThan(toB64url(new TextEncoder().encode(JSON.stringify(pack(list)))).length * 0.6);
  });
  it('チェックを外して共有できる。やることは基準日と期限も戻る', async () => {
    const back = (await decodeShare(await encodeShare(list, false)))!;
    expect(back.items.every((i) => !i.done)).toBe(true);
    const h = tplById('hikkoshi')!;
    const todo = createList(h, normalizeCond(h, { date: '2027-03-20', opts: ['tengai'] }), 1);
    const b2 = (await decodeShare(await encodeShare(todo)))!;
    expect(b2.kind).toBe('todo');
    expect(b2.date).toBe('2027-03-20');
    expect(b2.items.map((i) => i.due)).toEqual(todo.items.map((i) => i.due));
  });
  it('圧縮なし（j）も読める。壊れた・知らない形式は null', async () => {
    const j = 'j' + toB64url(new TextEncoder().encode(JSON.stringify(pack(list))));
    expect((await decodeShare(j))!.items.length).toBe(list.items.length);
    expect(await decodeShare('zAAAA')).toBeNull();
    expect(await decodeShare('x123')).toBeNull();
    expect(await decodeShare('')).toBeNull();
    expect(unpack({ v: 2 })).toBeNull();
    expect(unpack({ v: 1, t: 'a', k: 'pack', c: [['x', 'X']], i: [] })).toBeNull();
  });
  it('受け取った値は長さ・数を制限し、制御文字を消す', () => {
    const s = unpack({ v: 1, t: 'あ'.repeat(200), k: 'evil', c: [['a', 'A']], i: [['x\u0000y'.repeat(50), 9, 99999, 'unit-too-long', 1, 'bad']] })!;
    expect(s.title.length).toBe(60);
    expect(s.kind).toBe('pack');
    expect(s.items[0].name).not.toContain('\u0000');
    expect(s.items[0].name.length).toBeLessThanOrEqual(80);
    expect(s.items[0].qty).toBe(999);
    expect(s.items[0].cat).toBe('a');
    expect(s.items[0].due).toBeUndefined();
  });
  it('URL の形と、# から取り出す', () => {
    expect(shareUrl('https://x.example/mochimono/?a=1#old', 'zABC')).toBe('https://x.example/mochimono/#l=zABC');
    expect(codeFromHash('#l=zAB-_c')).toBe('zAB-_c');
    expect(codeFromHash('#x=1')).toBeNull();
    expect([...fromB64url(toB64url(new Uint8Array([0, 255, 250, 1])))]).toEqual([0, 255, 250, 1]);
  });
});

describe('LINE の文面', () => {
  it('カテゴリごと・□/☑・数量・URL', () => {
    const s = listText(list, { url: 'https://x/#l=z' });
    expect(s.startsWith('【旅行の持ち物】')).toBe(true);
    expect(s).toContain('■ 衣類');
    expect(s).toContain('□ 下着 ×9枚');
    expect(s).toContain('☑ 財布');
    expect(s.endsWith('https://x/#l=z')).toBe(true);
    expect(listText(list, { onlyUndone: true })).not.toContain('☑');
  });
  it('長いときは切って「ほか n 件」。LINE の URL', () => {
    const s = listText(list, { max: 200 });
    expect(s.length).toBeLessThanOrEqual(220);
    expect(s).toMatch(/…ほか \d+ 件$/);
    expect(lineHref('a b')).toBe('https://line.me/R/share?text=a%20b');
  });
});
