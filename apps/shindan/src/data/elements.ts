export type ElementKey = 'go' | 'say' | 'dig' | 'buy';

export interface Element {
  key: ElementKey;
  /** 成分名 */
  name: string;
  /** 意味 */
  meaning: string;
  color: string;
}

/** 固定順（同点・0 点同士のときの優先順）: go > say > dig > buy */
export const ELEMENT_KEYS: readonly ElementKey[] = ['go', 'say', 'dig', 'buy'];

export const ELEMENTS: Record<ElementKey, Element> = {
  go: { key: 'go', name: '通う', meaning: '現場・遠征・聖地など「行く」', color: '#FF6B6B' },
  say: { key: 'say', name: '叫ぶ', meaning: '投稿・布教・語りなど「伝える」', color: '#FFC531' },
  dig: { key: 'dig', name: '掘る', meaning: '考察・復習・資料など「深める」', color: '#8B5CF6' },
  buy: { key: 'buy', name: '積む', meaning: 'グッズ・収集など「手元に置く」', color: '#FF5FA2' },
};

export function isElementKey(v: unknown): v is ElementKey {
  return typeof v === 'string' && (ELEMENT_KEYS as readonly string[]).includes(v);
}
