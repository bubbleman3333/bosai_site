import { describe, expect, it } from 'vitest';
import { kanaToRomaji } from '../lib/romaji';

describe('kanaToRomaji', () => {
  it.each([
    ['らーめん', 'ramen'],
    ['ラーメン', 'ramen'],
    ['てんぷら', 'tempura'],
    ['しょうゆ', 'shoyu'],
    ['きゃべつ', 'kyabetsu'],
    ['まっちゃ', 'matcha'],
    ['かっぱ', 'kappa'],
    ['ぎょうざ', 'gyoza'],
    ['おちゃづけ', 'ochazuke'],
    ['', ''],
  ])('%s → %s', (input, expected) => {
    expect(kanaToRomaji(input)).toBe(expected);
  });

  it('漢字を含む入力は null', () => {
    expect(kanaToRomaji('醤油ラーメン')).toBeNull();
  });
});
