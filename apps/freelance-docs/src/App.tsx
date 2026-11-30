import { Footer } from './components/Footer'
import { PreRegister } from './components/PreRegister'
import { useHashRoute, type Route } from './hooks/useHashRoute'
import { AboutPage } from './pages/AboutPage'
import { InvoicePage } from './pages/InvoicePage'
import { RegNumberPage } from './pages/RegNumberPage'
import { TermsPage } from './pages/TermsPage'
import { TransitionalPage } from './pages/TransitionalPage'

const TABS: { route: Route; label: string; short: string }[] = [
  { route: 'terms', label: '取引条件明示書', short: '明示書' },
  { route: 'invoice', label: '適格請求書', short: '請求書' },
  { route: 'regnum', label: '登録番号チェック', short: '登録番号' },
  { route: 'transitional', label: '経過措置の計算', short: '経過措置' },
  { route: 'about', label: 'このツールについて', short: '説明' },
]

export default function App() {
  const route = useHashRoute()
  return (
    <>
      <header className="site-header no-print">
        <div className="container site-header__inner">
          <a href="#/terms" className="brand">
            フリーランス取引書類キット<span className="brand__tag">試作版</span>
          </a>
        </div>
        <nav className="tabs container" aria-label="機能">
          {TABS.map((t) => (
            <a key={t.route} href={`#/${t.route}`} className="tab" aria-current={route === t.route ? 'page' : undefined}>
              <span className="tab__long">{t.label}</span>
              <span className="tab__short">{t.short}</span>
            </a>
          ))}
        </nav>
      </header>
      <main className="container main">
        {route === 'terms' && <TermsPage />}
        {route === 'invoice' && <InvoicePage />}
        {route === 'regnum' && <RegNumberPage />}
        {route === 'transitional' && <TransitionalPage />}
        {route === 'about' && <AboutPage />}
        {route !== 'about' && <PreRegister />}
      </main>
      <Footer />
    </>
  )
}
