import { useEffect } from 'react'
import { Footer } from './components/Footer'
import { PreRegister } from './components/PreRegister'
import { useHashRoute, type Route } from './hooks/useHashRoute'
import { initAnalytics } from './lib/analytics'
import { AboutPage } from './pages/AboutPage'
import { BookPage } from './pages/BookPage'
import { HistoryPage } from './pages/HistoryPage'
import { InvoicePage } from './pages/InvoicePage'
import { LegalPage } from './pages/LegalPage'
import { RegNumberPage } from './pages/RegNumberPage'
import { ReliefPage } from './pages/ReliefPage'
import { TermsPage } from './pages/TermsPage'
import { TransitionalPage } from './pages/TransitionalPage'

type Group = { key: string; label: string; routes: { route: Route; label: string }[] }

const NAV: Group[] = [
  {
    key: 'docs',
    label: '書類',
    routes: [
      { route: 'terms', label: '取引条件明示書' },
      { route: 'invoice', label: '適格請求書' },
    ],
  },
  {
    key: 'calc',
    label: '計算',
    routes: [
      { route: 'regnum', label: '登録番号' },
      { route: 'transitional', label: '経過措置' },
      { route: 'relief', label: '2割・3割特例' },
    ],
  },
  { key: 'book', label: '台帳', routes: [{ route: 'book', label: '台帳' }] },
  { key: 'history', label: '履歴', routes: [{ route: 'history', label: '履歴' }] },
  {
    key: 'about',
    label: '説明',
    routes: [
      { route: 'about', label: 'このツールについて' },
      { route: 'legal/terms', label: '利用規約' },
      { route: 'legal/privacy', label: 'プライバシー' },
      { route: 'legal/tokushoho', label: '特商法表記' },
    ],
  },
]

const groupOf = (r: Route) => NAV.find((g) => g.routes.some((x) => x.route === r))!

export default function App() {
  const route = useHashRoute()
  const group = groupOf(route)
  useEffect(() => {
    initAnalytics()
  }, [])
  return (
    <>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        本文へ移動
      </a>
      <header className="site-header no-print">
        <div className="container site-header__inner">
          <a href="#/terms" className="brand">
            フリーランス取引書類キット<span className="brand__tag">試作版</span>
          </a>
        </div>
        <nav className="tabs container" aria-label="機能">
          {NAV.map((g) => (
            <a key={g.key} href={`#/${g.routes[0].route}`} className="tab" aria-current={g === group ? 'true' : undefined}>
              {g.label}
            </a>
          ))}
        </nav>
      </header>
      {group.routes.length > 1 && (
        <nav className="subtabs no-print" aria-label={`${group.label}の画面`}>
          <div className="container subtabs__inner">
            {group.routes.map((r) => (
              <a key={r.route} href={`#/${r.route}`} className="subtab" aria-current={r.route === route ? 'page' : undefined}>
                {r.label}
              </a>
            ))}
          </div>
        </nav>
      )}
      <main className="container main" id="main" tabIndex={-1}>
        {route === 'terms' && <TermsPage />}
        {route === 'invoice' && <InvoicePage />}
        {route === 'regnum' && <RegNumberPage />}
        {route === 'transitional' && <TransitionalPage />}
        {route === 'relief' && <ReliefPage />}
        {route === 'book' && <BookPage />}
        {route === 'history' && <HistoryPage />}
        {route === 'about' && <AboutPage />}
        {route.startsWith('legal/') && <LegalPage route={route as 'legal/terms' | 'legal/privacy' | 'legal/tokushoho'} />}
        {route !== 'about' && !route.startsWith('legal/') && <PreRegister />}
      </main>
      <Footer />
    </>
  )
}
