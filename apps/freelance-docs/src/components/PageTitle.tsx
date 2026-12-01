import { useContext, type ReactNode } from 'react'
import { HeroContext } from './heroContext'

/** 静的に書き出した見出し（ランディングページの h1）が表示中なら、画面の見出しは h2 にする */
export function PageTitle({ children, className }: { children: ReactNode; className?: string }) {
  const heroShown = useContext(HeroContext)
  const Tag = heroShown ? 'h2' : 'h1'
  return <Tag className={`page-title${className ? ` ${className}` : ''}`}>{children}</Tag>
}
