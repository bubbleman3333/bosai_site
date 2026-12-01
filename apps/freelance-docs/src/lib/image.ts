/** ロゴ・印影の画像。PNG・JPEG・WebP のみ、300KB 以下。SVG はスクリプトを含みうるので受け付けない */
export const IMAGE_MAX_BYTES = 300 * 1024
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

export type ImageCheck = { ok: true } | { ok: false; reason: string }

export function checkImageFile(file: { type: string; size: number }): ImageCheck {
  if (file.type === 'image/svg+xml') return { ok: false, reason: 'SVG画像は使えません（PNG・JPEG・WebPのみ）。' }
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, reason: 'PNG・JPEG・WebP の画像を選んでください。' }
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return { ok: false, reason: `画像が大きすぎます（${Math.ceil(file.size / 1024)}KB）。300KB以下にしてください。` }
  }
  return { ok: true }
}

/** data URL が許可した形式の画像か（バックアップ読み込み時の検証用） */
export function isSafeImageDataUrl(s: string): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)
}

/** ブラウザで File を data URL に読む */
export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const check = checkImageFile(file)
    if (!check.ok) {
      reject(new Error(check.reason))
      return
    }
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('画像を読み込めませんでした。'))
    r.readAsDataURL(file)
  })
}
