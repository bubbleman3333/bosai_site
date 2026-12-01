import { Link } from './Link';
import { useQuiz } from './QuizContext';

export function NotFound() {
  const { ui, path } = useQuiz();
  return (
    <div class="wrap" style={{ textAlign: 'center' }}>
      <section class="panel">
        <p style={{ fontSize: '48px', margin: 0 }} aria-hidden="true">🔍</p>
        <h1 style={{ fontSize: '24px' }}>{ui.notFoundTitle}</h1>
        <p class="muted">{ui.notFoundText}</p>
        <Link href={path.top()} class="btn btn-primary">
          {ui.backToTopButton}
        </Link>
        <p style={{ margin: '16px 0 0' }}>
          <Link href={path.types()} class="text-link">{ui.zukanLink} →</Link>
        </p>
      </section>
    </div>
  );
}
