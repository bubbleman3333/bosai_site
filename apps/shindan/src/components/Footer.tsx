import { useQuiz } from './QuizContext';

export function Footer() {
  const { ui, def } = useQuiz();
  return (
    <footer class="site-footer">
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
