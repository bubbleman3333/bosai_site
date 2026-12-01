import { useQuiz } from './QuizContext';
import { Link } from './Link';
import { HUB_DIR, OTHER_TOOLS, normalizeAppsRoot } from '../otherTools';

/** 全ツールの入口（Dougubako）と関連ツールの置き場所（ビルド時の VITE_APPS_ROOT、既定 /bosai_site/） */
const APPS_ROOT = normalizeAppsRoot(import.meta.env.VITE_APPS_ROOT);

export function Footer() {
  const { ui, def, base } = useQuiz();
  const note = ui.legalLangNote ? ` ${ui.legalLangNote}` : '';
  return (
    <footer class="site-footer">
      <nav class="footer-links" aria-label={ui.footerAbout}>
        <Link href={`${base}about/`}>{ui.footerAbout + note}</Link>
        <Link href={`${base}terms/`}>{ui.footerTerms + note}</Link>
        <Link href={`${base}privacy/`}>{ui.footerPrivacyPolicy + note}</Link>
      </nav>
      {def.locale === 'ja' && (
        // ほかの無料ツール（日本語のツールなので日本語版だけに出す）
        <nav class="footer-links other-tools" aria-label="ほかの無料ツール（フッター）">
          <span class="other-tools-h">ほかの無料ツール</span>
          <a href={`${APPS_ROOT}${HUB_DIR}`}>すべての無料ツール（Dougubako）</a>
          {OTHER_TOOLS.map((t) => (
            <a key={t.id} href={`${APPS_ROOT}${t.id}/`}>
              {t.label}
            </a>
          ))}
        </nav>
      )}
      <p>{ui.footerDisclaimer}</p>
      <p>{ui.footerPrivacy}</p>
      <p>
        {ui.footerCredit} <a href="https://github.com/jdecked/twemoji" rel="noopener" target="_blank">Twemoji</a> ©
        Twitter, Inc and other contributors（
        <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener" target="_blank">CC-BY 4.0</a>）
      </p>
      <p>© {def.title}</p>
    </footer>
  );
}
