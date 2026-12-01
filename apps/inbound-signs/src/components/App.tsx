import { useEffect, useRef, useState } from 'preact/hooks';
import { SignMaker } from './SignMaker';
import { MenuEditor } from './MenuEditor';
import { PreRegister, Pricing } from './PreRegister';
import { AllergenDisclaimer, MACHINE_NOTE_JA, SourceNote } from './Disclaimer';
import { getRaw, save } from '../lib/storage';
import { loadState, STATE_KEY, type AppState } from '../lib/state';
import { type Plan } from '../config';
import { SEO_TITLE } from '../seo';
import type { EditorTab } from '../router';
import { ShopTab } from './ShopTab';
import { HUB_DIR, OTHER_TOOLS, normalizeAppsRoot } from '../otherTools';

/** 全ツールの入口（Dougubako）と関連ツールの置き場所（ビルド時の VITE_APPS_ROOT、既定 /bosai_site/） */
const APPS_ROOT = normalizeAppsRoot(import.meta.env.VITE_APPS_ROOT);

export function App({ tab }: { tab: EditorTab }) {
  const [state, setState] = useState<AppState>(() => loadState(getRaw));
  const [plan, setPlan] = useState<Plan['id'] | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    document.documentElement.lang = 'ja';
    document.title = SEO_TITLE;
  }, []);

  // ページを離れる瞬間は、デバウンスを待たずに保存する（保存直後に閉じても失われないように）
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    const flush = () => save(STATE_KEY, latest.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  // 入力は 300ms デバウンスで保存（キーは 1 つ。第1弾のキーは消さない）
  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(STATE_KEY, state), 300);
    return () => window.clearTimeout(timer.current);
  }, [state]);

  return (
    <div class="app">
      <header class="app-header no-print">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">多</span>
          <div>
            <h1>多言語掲示物メーカー</h1>
            <p class="brand-sub">日本語・English・简体中文・繁體中文・한국어 ／ 試作版</p>
          </div>
        </div>
        <nav class="tabs" aria-label="作成するもの">
          <a href="#/signs" class={tab === 'signs' ? 'active' : ''} aria-current={tab === 'signs' ? 'page' : undefined}>
            掲示物
          </a>
          <a href="#/menu" class={tab === 'menu' ? 'active' : ''} aria-current={tab === 'menu' ? 'page' : undefined}>
            メニュー・アレルゲン
          </a>
          <a href="#/shop" class={tab === 'shop' ? 'active' : ''} aria-current={tab === 'shop' ? 'page' : undefined}>
            店舗情報
          </a>
        </nav>
        <button type="button" class="btn btn-accent" onClick={() => setPlan('light')}>
          有料プランに事前登録
        </button>
      </header>

      <main class="app-main">
        {tab === 'signs' ? (
          <SignMaker state={state} setState={setState} />
        ) : tab === 'menu' ? (
          <MenuEditor state={state} setState={setState} />
        ) : (
          <ShopTab state={state} setState={setState} />
        )}
      </main>

      <section class="no-print">
        <Pricing onSelect={setPlan} />
      </section>

      <footer class="app-footer no-print">
        <AllergenDisclaimer />
        <p class="machine-note">🌐 {MACHINE_NOTE_JA}公開前にネイティブスピーカーの確認をおすすめします。</p>
        <SourceNote />
        <nav class="legal-links other-tools" aria-label="ほかの無料ツール（フッター）">
          <span class="other-tools-h">ほかの無料ツール</span>
          <a href={`${APPS_ROOT}${HUB_DIR}`}>すべての無料ツール（Dougubako）</a>
          {OTHER_TOOLS.map((t) => (
            <a key={t.id} href={`${APPS_ROOT}${t.id}/`}>
              {t.label}
            </a>
          ))}
        </nav>
        <nav class="legal-links" aria-label="規約など">
          <a href="./legal/terms.html">利用規約</a>
          <a href="./legal/privacy.html">プライバシーポリシー</a>
          <a href="./legal/tokushoho.html">特定商取引法に基づく表記</a>
        </nav>
        <p class="small">
          入力内容はこのブラウザ内（localStorage）にだけ保存され、サーバーには送信されません。QR コードの URL にはメニュー内容が含まれます。
        </p>
      </footer>

      {plan && plan !== 'free' && <PreRegister plan={plan} onClose={() => setPlan(null)} />}
    </div>
  );
}
