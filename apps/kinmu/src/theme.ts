/** 表示のテーマ（自動・ライト・ダーク）。画面だけで、印刷は常にライト */
import { KEYS } from './lib/store.ts';

type Theme = 'auto' | 'light' | 'dark';
const LABEL: Record<Theme, string> = { auto: '表示: 自動', light: '表示: ライト', dark: '表示: ダーク' };
const NEXT: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' };

function read(): Theme {
  try {
    const t = localStorage.getItem(KEYS.theme);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
}

function apply(t: Theme) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

export function initTheme() {
  const btn = document.getElementById('theme-btn');
  let t = read();
  apply(t);
  if (!btn) return;
  btn.hidden = false;
  btn.textContent = LABEL[t];
  btn.addEventListener('click', () => {
    t = NEXT[t];
    apply(t);
    btn.textContent = LABEL[t];
    try {
      if (t === 'auto') localStorage.removeItem(KEYS.theme);
      else localStorage.setItem(KEYS.theme, t);
    } catch {
      /* 保存できなくても切り替えは効く */
    }
  });
}
