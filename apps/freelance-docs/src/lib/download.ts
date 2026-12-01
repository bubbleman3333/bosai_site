import { toCsv } from './csv'

/** ブラウザでファイルを保存させる（外部には送らない） */
export function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** UTF-8 の BOM を付けて CSV を保存する（Excel で文字化けしないように） */
export function downloadCsv(filename: string, rows: (string | number)[][]) {
  downloadText(filename, '﻿' + toCsv(rows), 'text/csv;charset=utf-8')
}
