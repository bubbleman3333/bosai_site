import { useQuiz } from './QuizContext';
import { Link } from './Link';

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
