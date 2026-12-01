import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

const A4_W_MM = 210
const A4_H_MM = 297
const MM = 96 / 25.4

/**
 * A4 の用紙で書面を確認する枠。画面の幅に合わせて縮小し、改ページの位置に破線を引く。
 * 印刷時の余白（@page）もここで指定する。
 */
export function PrintPreview({ marginMm, children, label }: { marginMm: number; children: ReactNode; label: string }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [pages, setPages] = useState(1)
  const [guides, setGuides] = useState(true)

  useLayoutEffect(() => {
    const el = outer.current
    if (!el) return
    const fit = () => setZoom(Math.min(1, (el.clientWidth - 20) / (A4_W_MM * MM)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = inner.current
    if (!el) return
    const count = () => {
      const contentH = el.scrollHeight - marginMm * 2 * MM
      setPages(Math.max(1, Math.ceil(contentH / ((A4_H_MM - marginMm * 2) * MM) - 0.001)))
    }
    count()
    const ro = new ResizeObserver(count)
    ro.observe(el)
    return () => ro.disconnect()
  }, [marginMm])

  const pageH = (A4_H_MM - marginMm * 2) * MM
  return (
    <section className="preview-frame" aria-label={label}>
      <style>{`@page { size: A4; margin: ${marginMm}mm; }`}</style>
      <div className="preview-frame__bar no-print">
        <span className="small">
          A4・余白 {marginMm}mm・<strong data-testid="page-count">{pages}</strong>ページ
        </span>
        <label className="check small">
          <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> 改ページの位置を表示
        </label>
      </div>
      <div className="preview-frame__outer" ref={outer}>
        <div className="preview-frame__paper" style={{ zoom, width: `${A4_W_MM}mm`, minHeight: `${A4_H_MM}mm`, padding: `${marginMm}mm` }} ref={inner}>
          {children}
          {guides &&
            Array.from({ length: pages - 1 }, (_, i) => (
              <div key={i} className="page-guide no-print" style={{ top: `${marginMm * MM + pageH * (i + 1)}px` }} aria-hidden="true">
                <span>{i + 2}ページ目</span>
              </div>
            ))}
        </div>
      </div>
    </section>
  )
}
