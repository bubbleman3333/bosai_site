import { topPath } from '../lib/route';
import { BASE } from '../lib/config';
import { Link } from './Link';

export function NotFound() {
  return (
    <div class="wrap" style={{ textAlign: 'center' }}>
      <section class="panel">
        <p style={{ fontSize: '48px', margin: 0 }} aria-hidden="true">🔍</p>
        <h1 style={{ fontSize: '24px' }}>ページが見つかりません</h1>
        <p class="muted">URL が変わったか、存在しないページです。</p>
        <Link href={topPath(BASE)} class="btn btn-primary">
          トップへ戻る
        </Link>
      </section>
    </div>
  );
}
