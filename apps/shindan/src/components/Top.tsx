import { useEffect } from 'preact/hooks';
import { TYPES } from '../data/types';
import { ELEMENT_KEYS, ELEMENTS } from '../data/elements';
import { track } from '../lib/analytics';
import { typePath } from '../lib/route';
import { BASE } from '../lib/config';
import { Animal } from './Animal';
import { AdSlot } from './AdSlot';
import { Link } from './Link';
import { HASHTAG, SITE_CATCH, SITE_META, SITE_NAME } from '../data/site';

export function Top({ onStart }: { onStart: () => void }) {
  useEffect(() => track('view_top'), []);
  return (
    <>
      <section class="hero">
        <span class="kicker">{SITE_META}</span>
        <h1>{SITE_NAME}</h1>
        <p class="lead">{SITE_CATCH}</p>
        <div class="hero-animals" aria-hidden="true">
          {TYPES.slice(0, 6).map((t) => (
            <Animal key={t.id} type={t} decorative />
          ))}
        </div>
        <button type="button" class="btn btn-primary" style={{ minWidth: '240px', fontSize: '20px' }} onClick={onStart}>
          診断スタート
        </button>
        <p class="meta">#{HASHTAG}</p>
      </section>
      <div class="wrap">
        <section class="panel">
          <h2 class="section-title">推し活の 4 成分</h2>
          <p style={{ marginTop: 0 }}>
            性格ではなく、あなたの推し活の<b>行動の配合</b>を出します。いちばん多い成分（メイン）と、2 番目の成分（サブ）の組み合わせで、12 種のいきものに。
          </p>
          <ul class="reset elements-legend">
            {ELEMENT_KEYS.map((k) => (
              <li key={k}>
                <b>
                  <span class="dot" style={{ background: ELEMENTS[k].color }} />
                  {ELEMENTS[k].name}
                </b>
                <span class="muted">{ELEMENTS[k].meaning}</span>
              </li>
            ))}
          </ul>
        </section>

        <section class="panel">
          <h2 class="section-title">全 12 タイプ</h2>
          <ul class="reset type-grid">
            {TYPES.map((t) => (
              <li key={t.id} style={{ listStyle: 'none' }}>
                <Link href={typePath(t.id, BASE)}>
                  <Animal type={t} decorative />
                  <span>{t.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div style={{ marginTop: '24px' }}>
          <button type="button" class="btn btn-primary btn-block" onClick={onStart}>
            診断スタート
          </button>
        </div>

        <AdSlot slot="top" />
      </div>
    </>
  );
}
