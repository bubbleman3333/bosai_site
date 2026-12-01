import { describe, expect, it } from 'vitest';
import { ALLERGENS } from '../data/allergens';
import { PICTOGRAMS } from '../data/pictograms';

describe('アレルゲン（消費者庁 令和8年4月改正後）', () => {
  it('全 29 件、義務 9 件、推奨 20 件', () => {
    expect(ALLERGENS).toHaveLength(29);
    expect(ALLERGENS.filter((a) => a.tier === 'mandatory')).toHaveLength(9);
    expect(ALLERGENS.filter((a) => a.tier === 'recommended')).toHaveLength(20);
  });

  it('ID に重複がない', () => {
    expect(new Set(ALLERGENS.map((a) => a.id)).size).toBe(ALLERGENS.length);
  });

  it('義務 9 品目の日本語名', () => {
    expect(ALLERGENS.filter((a) => a.tier === 'mandatory').map((a) => a.ja)).toEqual([
      'えび', 'カシューナッツ', 'かに', 'くるみ', '小麦', 'そば', '卵', '乳', '落花生（ピーナッツ）',
    ]);
  });

  it('先頭 9 件が義務で、ID の順序が固定されている（QR のビット位置）', () => {
    expect(ALLERGENS.slice(0, 9).every((a) => a.tier === 'mandatory')).toBe(true);
    expect(ALLERGENS.map((a) => a.id).join(',')).toBe(
      'shrimp,cashew,crab,walnut,wheat,buckwheat,egg,milk,peanut,' +
        'almond,abalone,squid,salmon-roe,orange,kiwi,beef,sesame,salmon,mackerel,soybean,chicken,' +
        'banana,pistachio,pork,macadamia,peach,yam,apple,gelatin',
    );
  });

  it('ピクトグラムの ID 順序が固定されている（既存 8 件 + 第2弾の 3 件）', () => {
    expect(PICTOGRAMS.map((p) => p.id).join(',')).toBe(
      'pork,beef,alcohol,seafood-stock,raw,spicy,vegetarian,vegan,' + 'no-pork,no-alcohol,no-gokun',
    );
  });
});
