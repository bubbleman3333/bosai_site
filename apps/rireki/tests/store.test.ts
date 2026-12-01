import { describe, expect, it } from 'vitest';
import { cropRect, initialCrop, outputSize, panBy } from '../src/core/photo.ts';
import { LEGACY_KEY, MAX_DRAFTS, STORE_KEY, duplicate, emptyResume, loadStore, mergeDrafts, migrate, normalizeResume, parseBackup, saveStore, toBackup, wipeAll } from '../src/core/store.ts';

/** テスト用の localStorage */
class Mem implements Storage {
  m = new Map<string, string>();
  quota = Infinity;
  get length() {
    return this.m.size;
  }
  clear() {
    this.m.clear();
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  setItem(k: string, v: string) {
    if (v.length > this.quota) throw new DOMException('full', 'QuotaExceededError');
    this.m.set(k, v);
  }
}

describe('保存データの修復と移行', () => {
  it('何もない・壊れている → 新しい下書き 1 件', () => {
    for (const raw of [null, 'x', 3, [], { version: 1, drafts: 'x' }]) {
      const s = migrate(raw);
      expect(s.version).toBe(1);
      expect(s.drafts).toHaveLength(1);
      expect(s.current).toBe(s.drafts[0].id);
    }
  });

  it('以前の形（下書き 1 件だけのオブジェクト）を v1 に移す', () => {
    const s = migrate({ name: '山田', edu: [{ y: 2019, m: 3, text: 'A 卒業' }], format: 'jis' });
    expect(s.drafts).toHaveLength(1);
    expect(s.drafts[0]).toMatchObject({ name: '山田', format: 'jis', paper: 'A4' });
    expect(s.drafts[0].edu[0]).toEqual({ y: 2019, m: 3, text: 'A 卒業' });
    expect(s.drafts[0].cv.style).toBe('reverse');
  });

  it('おかしな値を捨て、足りない欄を補い、id の重複を付け直す', () => {
    const s = migrate({
      version: 1,
      current: 'zzz',
      settings: { theme: 'neon' },
      drafts: [
        { id: 'a', name: 123, format: 'xxx', paper: 'A3', birth: '2000/1/1', edu: [{ y: '2019', m: 13, text: 'x' }, null, 'bad'], photo: 'javascript:alert(1)', cv: { style: 'weird', jobs: [{ company: 'C', from: '2020-04', to: 'now' }] } },
        { id: 'a', name: '二人目' },
        'broken',
      ],
    });
    expect(s.drafts).toHaveLength(2);
    expect(s.drafts[0]).toMatchObject({ name: '123', format: 'mhlw', paper: 'A4', birth: '', photo: '' });
    expect(s.drafts[0].edu).toEqual([{ y: 2019, m: 0, text: 'x' }]);
    expect(s.drafts[0].cv.style).toBe('reverse');
    expect(s.drafts[0].cv.jobs[0]).toMatchObject({ company: 'C', from: '2020-04', to: '' });
    expect(s.drafts[1].id).not.toBe('a');
    expect(s.current).toBe('a');
    expect(s.settings.theme).toBe('auto');
  });

  it('下書きは上限まで・長すぎる文は切る', () => {
    const s = migrate({ version: 1, drafts: Array.from({ length: 30 }, (_, i) => ({ id: `d${i}`, motivation: 'あ'.repeat(9000) })) });
    expect(s.drafts).toHaveLength(MAX_DRAFTS);
    expect(s.drafts[0].motivation.length).toBe(4000);
  });

  it('localStorage の読み書き・古いキーからの移行・容量オーバー', () => {
    const st = new Mem();
    st.setItem(LEGACY_KEY, JSON.stringify({ name: '旧データ' }));
    const s = loadStore(st);
    expect(s.drafts[0].name).toBe('旧データ');
    expect(st.getItem(LEGACY_KEY)).toBeNull();
    expect(JSON.parse(st.getItem(STORE_KEY)!).drafts[0].name).toBe('旧データ');
    s.drafts[0].name = '新しい名前';
    expect(saveStore(s, st)).toBe(true);
    expect(loadStore(st).drafts[0].name).toBe('新しい名前');
    st.quota = 10;
    expect(saveStore(s, st)).toBe(false);
    const broken = new Mem();
    broken.setItem(STORE_KEY, '{broken');
    expect(loadStore(broken).drafts).toHaveLength(1);
  });

  it('消去: Rireki のキーとこのツールの訪問の記録だけを消す', () => {
    const st = new Mem();
    const ss = new Mem();
    st.setItem(STORE_KEY, '{}');
    st.setItem('rireki:other', '1');
    st.setItem('dougu:v1:visit:rireki', '{}');
    st.setItem('dougu:v1:visit:mochimono', '{}');
    st.setItem('mochimono:v1', '{}');
    ss.setItem('rireki:tmp', '1');
    expect(wipeAll(st, ss)).toBe(3);
    expect([...st.m.keys()].sort()).toEqual(['dougu:v1:visit:mochimono', 'mochimono:v1']);
    expect(ss.length).toBe(0);
  });
});

describe('バックアップと複製', () => {
  it('書き出し → 読み込みで同じ内容（写真も）', () => {
    const r = { ...emptyResume('応募A'), name: '山田', photo: 'data:image/jpeg;base64,QUJD' };
    const back = parseBackup(JSON.stringify(toBackup([r])));
    expect('drafts' in back && back.drafts[0]).toMatchObject({ id: r.id, title: '応募A', name: '山田', photo: r.photo });
  });

  it('違うファイル・壊れたファイルはエラーの文', () => {
    expect(parseBackup('not json')).toHaveProperty('error');
    expect(parseBackup('{"app":"other"}')).toHaveProperty('error');
    expect(parseBackup('{"app":"rireki","drafts":["x"]}')).toHaveProperty('error');
    // 1 件だけの古い書き出しも読める
    expect(parseBackup('{"name":"単体"}')).toHaveProperty('drafts');
  });

  it('取り込みは上書きせずに足す（同じ id は付け直し・上限で止める）', () => {
    const a = emptyResume('A');
    const m = mergeDrafts([a], [a, emptyResume('B')]);
    expect(m.added).toBe(2);
    expect(new Set(m.drafts.map((d) => d.id)).size).toBe(3);
    const full = Array.from({ length: MAX_DRAFTS }, () => emptyResume());
    expect(mergeDrafts(full, [a]).skipped).toBe(1);
  });

  it('複製は別の id・名前に「のコピー」・中身は別物', () => {
    const a = { ...emptyResume('A'), edu: [{ y: 2019, m: 3, text: 'x' }] };
    const b = duplicate(a);
    expect(b.id).not.toBe(a.id);
    expect(b.title).toBe('Aのコピー');
    b.edu[0].text = 'changed';
    expect(a.edu[0].text).toBe('x');
    expect(normalizeResume(b)?.title).toBe('Aのコピー');
  });
});

describe('写真の切り抜き（縦 4 : 横 3）', () => {
  it('横長の写真: 高さいっぱい・縦横比 4:3・中央より少し上', () => {
    const r = cropRect(4000, 3000, initialCrop());
    expect(r.sh).toBe(3000);
    expect(r.sw).toBe(2250);
    expect(r.sw / r.sh).toBeCloseTo(0.75);
    expect(r.sx).toBe(875);
    expect(r.sy).toBe(0);
  });

  it('縦長の写真・拡大・はみ出さないように寄せる', () => {
    const r = cropRect(1200, 2000, { zoom: 2, cx: 0, cy: 1 });
    expect(r.sw).toBe(600);
    expect(r.sh).toBe(800);
    expect(r.sx).toBe(0);
    expect(r.sy).toBe(1200);
    const big = cropRect(1200, 2000, { zoom: 10, cx: 0.5, cy: 0.5 });
    expect(big.sw).toBe(300);
  });

  it('ドラッグで動かす（右へドラッグ → 枠は左へ）', () => {
    const s = { zoom: 2, cx: 0.5, cy: 0.5 };
    const n = panBy(1200, 1600, s, 0.1, 0);
    expect(n.cx).toBeLessThan(0.5);
    expect(n.cy).toBeCloseTo(0.5);
  });

  it('書き出す大きさは 450×600 まで、小さい画像は拡大しない', () => {
    expect(outputSize(2000)).toEqual({ w: 450, h: 600 });
    expect(outputSize(300)).toEqual({ w: 300, h: 400 });
  });
});
