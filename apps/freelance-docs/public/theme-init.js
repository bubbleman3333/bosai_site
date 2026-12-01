// 表示テーマ（ライト・ダーク）を、画面が描かれる前に反映する（ちらつき防止）。CSP のためインラインにしない
try {
  var s = JSON.parse(localStorage.getItem('freelance-docs:v1:settings') || '{}')
  if (s.theme === 'light' || s.theme === 'dark') document.documentElement.dataset.theme = s.theme
} catch {
  /* 読めなければ端末の設定に従う */
}
