/** 表示テーマ（自動 → ライト → ダーク）。<html data-theme> と localStorage に保存 */
export const THEME_KEY = 'dougubako:v1:theme';
export type Theme = 'auto' | 'light' | 'dark';

const NEXT: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' };
const LABEL: Record<Theme, string> = { auto: '自動', light: 'ライト', dark: 'ダーク' };
const ARIA: Record<Theme, string> = { auto: '端末の設定に合わせる', light: '明るい表示', dark: '暗い表示' };

function current(): Theme {
  const t = document.documentElement.dataset.theme;
  return t === 'light' || t === 'dark' ? t : 'auto';
}

function apply(t: Theme, btn: HTMLButtonElement) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  btn.dataset.mode = t;
  btn.querySelector('.theme-text')!.textContent = LABEL[t];
  btn.setAttribute('aria-label', `表示テーマ ${LABEL[t]}（${ARIA[t]}。押すと${LABEL[NEXT[t]]}に切り替え）`);
}

export function initTheme(btn: HTMLButtonElement | null) {
  if (!btn) return;
  btn.hidden = false;
  apply(current(), btn);
  btn.addEventListener('click', () => {
    const t = NEXT[current()];
    try {
      if (t === 'auto') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, t);
    } catch {
      /* 保存できなくても表示は切り替える */
    }
    apply(t, btn);
  });
}
