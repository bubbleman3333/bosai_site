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

describe('kanaToRomaji の補足', () => {
  it('空白・中点は 1 つの空白にする', () => {
    expect(kanaToRomaji('やき　とり')).toBe('yaki tori');
    expect(kanaToRomaji('ちきん・かつ')).toBe('chikin katsu');
  });
  it('外来語の小書き（ティ・ファ）', () => {
    expect(kanaToRomaji('ティー')).toBe('ti');
    expect(kanaToRomaji('ファミリー')).toBe('famiri');
  });
  it('末尾の「っ」は無視し、ん＋ま行は m', () => {
    expect(kanaToRomaji('あっ')).toBe('a');
    expect(kanaToRomaji('さんま')).toBe('samma');
  });
});
