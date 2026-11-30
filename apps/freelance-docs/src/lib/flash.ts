/** 画面を移ったあとに一度だけ出すお知らせ（メモリ上のみ） */
let pending: string[] = []

export function setFlash(...messages: string[]) {
  pending = messages
}

export function consumeFlash(): string[] {
  const m = pending
  pending = []
  return m
}
