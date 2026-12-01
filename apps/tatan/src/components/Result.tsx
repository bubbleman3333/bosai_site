import { useEffect, useRef, useState } from 'preact/hooks';
import type { SessionResult } from '../lib/session.ts';
import { BADGES, rankOf, type RecordItem } from '../lib/stats.ts';
import { drawResult, lineUrl, shareText, xIntentUrl } from '../lib/share.ts';
import { AdSlot } from './AdSlot.tsx';

type Props = {
  r: SessionResult;
  /** 同じコースの、今回より前の自己ベスト */
  best: RecordItem | null;
  newBadges: string[];
  pageUrl: string;
  onAgain: () => void;
  onBack: () => void;
  onWeak: () => void;
};

const diff = (a: number, b: number, unit = '') => {
  const d = Math.round((a - b) * 10) / 10;
  return d > 0 ? `+${d}${unit}` : `${d}${unit}`;
};

export function Result({ r, best, newBadges, pageUrl, onAgain, onBack, onWeak }: Props) {
  const rank = rankOf(r.score);
  const text = shareText(r);
  const [copied, setCopied] = useState('');
  const again = useRef<HTMLButtonElement>(null);
  const isBest = !best || r.score > best.score;

  useEffect(() => {
    again.current?.focus();
  }, []);

  const saveImage = () => {
    const c = document.createElement('canvas');
    drawResult(c, { ...r, dark: document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches) });
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      const d = new Date(r.at);
      a.download = `tatan-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.png`;
      a.href = URL.createObjectURL(b);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setCopied('画像を保存しました');
    }, 'image/png');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${text} ${pageUrl}`);
      setCopied('文面をコピーしました');
    } catch {
      setCopied('コピーできませんでした。文面を選んでコピーしてください');
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ text, url: pageUrl });
    } catch {
      /* 取り消し */
    }
  };

  const pct = rank.next === null ? 100 : Math.round(((r.score - rank.min) / (rank.next - rank.min)) * 100);

  return (
    <section class="result" aria-labelledby="result-h">
      <h2 id="result-h" class="result-h">
        結果 <span class="result-course">{r.label}</span>
      </h2>
      <div class="result-main">
        <div class="big">
          <span class="big-k">KPM</span>
          <span class="big-v" data-testid="r-kpm">{Math.round(r.kpm)}</span>
          <span class="big-u">打/分</span>
        </div>
        <div class="big">
          <span class="big-k">WPM</span>
          <span class="big-v" data-testid="r-wpm">{Math.round(r.wpm)}</span>
          <span class="big-u">語/分</span>
        </div>
        <div class="big">
          <span class="big-k">正確さ</span>
          <span class="big-v" data-testid="r-acc">{r.acc}</span>
          <span class="big-u">%</span>
        </div>
      </div>
      <dl class="result-sub">
        <div>
          <dt>正しい打鍵</dt>
          <dd data-testid="r-correct">{r.correct}</dd>
        </div>
        <div>
          <dt>ミス</dt>
          <dd data-testid="r-miss">{r.miss}</dd>
        </div>
        <div>
          <dt>時間</dt>
          <dd>{(r.ms / 1000).toFixed(1)} 秒</dd>
        </div>
        <div>
          <dt>スコア</dt>
          <dd>{r.score}</dd>
        </div>
      </dl>

      <div class="rank-card">
        <p class="rank-line">
          段位 <strong class="rank-name" data-testid="r-rank">Lv.{rank.lv} {rank.name}</strong>
          <span class="rank-group">{rank.group}</span>
        </p>
        <div class="meter" role="progressbar" aria-label="次の段位まで" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <p class="rank-next">{rank.next === null ? '最高の段位です。' : `次の段位まで スコア あと ${rank.next - r.score}`}</p>
      </div>

      {best ? (
        <p class={`compare${isBest ? ' is-best' : ''}`} data-testid="compare">
          {isBest ? '自己ベスト更新！ ' : ''}このコースの自己ベスト（KPM {Math.round(best.kpm)}・正確さ {best.acc}%）と比べて KPM {diff(r.kpm, best.kpm)}・正確さ {diff(r.acc, best.acc, '%')}
        </p>
      ) : (
        <p class="compare is-best" data-testid="compare">
          このコースのはじめての記録です。
        </p>
      )}

      {r.missKeys.length > 0 && (
        <p class="miss-keys">
          ミスの多かったキー:{' '}
          {r.missKeys.map((m) => (
            <kbd key={m.key} class="mk">
              {m.key === ' ' ? 'スペース' : m.key.toUpperCase()}×{m.n}
            </kbd>
          ))}
          <button type="button" class="btn btn-small" onClick={onWeak}>
            苦手キーを練習
          </button>
        </p>
      )}

      {newBadges.length > 0 && (
        <div class="new-badges" role="status">
          <p class="nb-h">バッジを手に入れました</p>
          <ul>
            {newBadges.map((id) => {
              const b = BADGES.find((x) => x.id === id)!;
              return (
                <li key={id} class="badge is-on">
                  <span class="badge-icon" aria-hidden="true">
                    ★
                  </span>
                  <span class="badge-name">{b.name}</span>
                  <span class="badge-desc">{b.desc}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div class="result-actions">
        <button ref={again} type="button" class="btn btn-primary" onClick={onAgain}>
          もう一度 <kbd>Enter</kbd>
        </button>
        <button type="button" class="btn" onClick={onBack}>
          コースを選び直す
        </button>
      </div>

      <section class="share" aria-labelledby="share-h">
        <h3 id="share-h" class="share-h">
          結果を残す・共有する
        </h3>
        <p class="share-text" data-testid="share-text">
          {text}
        </p>
        <div class="share-btns">
          <button type="button" class="btn" onClick={saveImage}>
            画像を保存
          </button>
          <a class="btn" href={xIntentUrl(text, pageUrl)} target="_blank" rel="noopener noreferrer" data-testid="share-x">
            X で共有
          </a>
          <a class="btn" href={lineUrl(`${text} ${pageUrl}`)} target="_blank" rel="noopener noreferrer">
            LINE で送る
          </a>
          <button type="button" class="btn" onClick={copy}>
            文面をコピー
          </button>
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button type="button" class="btn" onClick={nativeShare}>
              ほかのアプリで共有
            </button>
          )}
        </div>
        <p class="share-status" role="status">
          {copied}
        </p>
      </section>
      <AdSlot />
    </section>
  );
}
