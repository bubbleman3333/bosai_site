import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Footer } from './components/Footer'
import { GuideDialog, ShortcutDialog } from './components/Guide'
import { HeroContext } from './components/heroContext'
import { PreRegister } from './components/PreRegister'
import { defaultRoute, navigate, parseRoute, routeKey, useHashRoute, type Route } from './hooks/useHashRoute'
import { useShortcuts } from './hooks/useShortcuts'
import { useApplyTheme, useDocs, useSettings } from './hooks/useStore'
import { initAnalytics } from './lib/analytics'
import { DocPage } from './pages/DocPage'
import { HomePage } from './pages/HomePage'
import { ListPage } from './pages/ListPage'

const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })))
const GensenPage = lazy(() => import('./pages/GensenPage').then((m) => ({ default: m.GensenPage })))
const LegalPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })))
const RegNumberPage = lazy(() => import('./pages/RegNumberPage').then((m) => ({ default: m.RegNumberPage })))
const ReliefPage = lazy(() => import('./pages/ReliefPage').then((m) => ({ default: m.ReliefPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })))
const TransitionalPage = lazy(() => import('./pages/TransitionalPage').then((m) => ({ default: m.TransitionalPage })))
const BookPage = lazy(() => import('./pages/BookPage').then((m) => ({ default: m.BookPage })))

type Tab = { key: string; label: string; href: string; match: (r: Route) => boolean }

const TABS: Tab[] = [
  { key: 'home', label: 'ホーム', href: '#/home', match: (r) => r.name === 'home' || r.name === 'new' || r.name === 'doc' || r.name === 'terms' },
  { key: 'list', label: '書類一覧', href: '#/list', match: (r) => r.name === 'list' || r.name === 'stats' },
  { key: 'book', label: '取引先・品目', href: '#/book', match: (r) => r.name === 'book' },
  { key: 'calc', label: '計算', href: '#/gensen', match: (r) => ['gensen', 'regnum', 'transitional', 'relief'].includes(r.name) },
  { key: 'settings', label: '設定', href: '#/settings', match: (r) => r.name === 'settings' },
  { key: 'about', label: '説明', href: '#/about', match: (r) => r.name === 'about' || r.name.startsWith('legal/') },
]
const SUB: Record<string, { href: string; label: string; name: string }[]> = {
  calc: [
    { href: '#/gensen', label: '源泉徴収', name: 'gensen' },
    { href: '#/regnum', label: '登録番号', name: 'regnum' },
    { href: '#/transitional', label: '経過措置', name: 'transitional' },
    { href: '#/relief', label: '2割・3割特例', name: 'relief' },
  ],
  about: [
    { href: '#/about', label: 'このツールについて', name: 'about' },
    { href: '#/legal/terms', label: '利用規約', name: 'legal/terms' },
    { href: '#/legal/privacy', label: 'プライバシー', name: 'legal/privacy' },
    { href: '#/legal/tokushoho', label: '特商法表記', name: 'legal/tokushoho' },
  ],
}

/** 静的に書き出した説明（ランディングの見出し・本文）を、React の中の決まった場所へ移す */
function useStaticSlot(id: string) {
  const slot = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = document.getElementById(id)
    if (el && slot.current && el.parentElement !== slot.current) slot.current.appendChild(el)
  }, [id])
  return slot
}

function Page({ route, onGuide }: { route: Route; onGuide: () => void }) {
  switch (route.name) {
    case 'home':
      return <HomePage onGuide={onGuide} />
    case 'new':
    case 'doc':
      return <DocPage key={routeKey(route)} route={route} />
    case 'list':
    case 'stats':
      return <ListPage tab={route.name} />
    case 'terms':
      return <TermsPage />
    case 'regnum':
      return <RegNumberPage />
    case 'transitional':
      return <TransitionalPage />
    case 'relief':
      return <ReliefPage />
    case 'gensen':
      return <GensenPage />
    case 'book':
      return <BookPage />
    case 'settings':
      return <SettingsPage onGuide={onGuide} />
    case 'about':
      return <AboutPage />
    default:
      return <LegalPage route={route.name} />
  }
}

export default function App() {
  const route = useHashRoute()
  const [settings, updateSettings] = useSettings()
  const docs = useDocs()
  const [guide, setGuide] = useState(() => !settings.guideDone && docs.length === 0 && !location.hash)
  const [keys, setKeys] = useState(false)
  useApplyTheme(settings.theme)
  useEffect(() => {
    initAnalytics()
  }, [])
  useShortcuts({
    '?': () => setKeys(true),
    'alt+n': () => navigate('new/invoice'),
  })
  const heroSlot = useStaticSlot('seo-hero')
  const seoSlot = useStaticSlot('seo-body')
  // ランディングの説明は、そのページの最初の画面にだけ出す
  const atLanding = routeKey(route) === routeKey(parseDefault())
  const hasHero = typeof document !== 'undefined' && !!document.getElementById('seo-hero')
  const heroShown = atLanding && hasHero
  useEffect(() => {
    for (const id of ['seo-hero', 'seo-body']) {
      const el = document.getElementById(id)
      if (el) el.hidden = !atLanding
    }
  }, [atLanding])
  const tab = TABS.find((t) => t.match(route)) ?? TABS[0]
  const sub = SUB[tab.key]
  const closeGuide = () => {
    setGuide(false)
    if (!settings.guideDone) updateSettings({ guideDone: true })
  }
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <HeroContext.Provider value={heroShown}>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        本文へ移動
      </a>
      <header className="site-header no-print">
        <div className="container site-header__inner">
          <a href="#/home" className="brand">
            フリーランス取引書類キット
          </a>
          <div className="header-tools">
            <a href="#/new/invoice" className="btn btn--gold btn--small">
              ＋ 請求書
            </a>
            <button type="button" className="icon-btn icon-btn--keys" onClick={() => setKeys(true)} aria-label="キーボード操作の一覧" title="キーボード操作（?）">
              ⌨
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })}
              aria-label={dark ? 'ライトモードにする' : 'ダークモードにする'}
              aria-pressed={dark}
              title="表示テーマ"
            >
              {dark ? '☀' : '☾'}
            </button>
          </div>
        </div>
        <nav className="tabs container" aria-label="機能">
          {TABS.map((t) => (
            <a key={t.key} href={t.href} className="tab" aria-current={t === tab ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      </header>
      {sub && (
        <nav className="subtabs no-print" aria-label={`${tab.label}の画面`}>
          <div className="container subtabs__inner">
            {sub.map((r) => (
              <a key={r.href} href={r.href} className="subtab" aria-current={r.name === route.name ? 'page' : undefined}>
                {r.label}
              </a>
            ))}
          </div>
        </nav>
      )}
      <main className="container main" id="main" tabIndex={-1}>
        <div ref={heroSlot} className="hero-slot no-print" />
        <Suspense fallback={<p className="muted">読み込み中…</p>}>
          <Page route={route} onGuide={() => setGuide(true)} />
        </Suspense>
        {(route.name === 'home' || route.name === 'list' || route.name === 'stats') && <PreRegister />}
        <div ref={seoSlot} className="seo-slot no-print" />
      </main>
      <Footer />
      <GuideDialog open={guide} onClose={closeGuide} />
      <ShortcutDialog open={keys} onClose={() => setKeys(false)} />
    </HeroContext.Provider>
  )
}

const parseDefault = (): Route => parseRoute('', defaultRoute())
