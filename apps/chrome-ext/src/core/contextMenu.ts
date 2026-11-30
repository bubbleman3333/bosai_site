import { parsePrice } from './parsePrice';

export const CONTEXT_MENU_ID = 'tedori-calc';
export const CONTEXT_MENU_TITLE = 'Tedori で手取りを計算';

export interface SelectionDeps {
  setPendingPrice(price: number): Promise<void>;
  openPopup(): Promise<void>;
  setBadge(text: string): Promise<void>;
}

export type SelectionOutcome = 'ignored' | 'popup' | 'badge';

/**
 * 選択文字列から金額を抜き出し、ポップアップへ渡す。
 * openPopup が使えない環境ではバッジ「¥」を出し、次にポップアップを開いたときに反映する。
 */
export async function handleSelection(text: string | undefined, deps: SelectionDeps): Promise<SelectionOutcome> {
  const price = parsePrice(text);
  if (price === null) return 'ignored';
  await deps.setPendingPrice(price);
  try {
    await deps.openPopup();
    return 'popup';
  } catch {
    await deps.setBadge('¥');
    return 'badge';
  }
}
