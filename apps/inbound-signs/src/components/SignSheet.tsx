import { useLayoutEffect, useRef } from 'preact/hooks';
import { signText, type Lang } from '../i18n';
import type { SignTemplate } from '../data/signs';
import { fill } from '../lib/template';
import type { Orientation, Paper } from '../lib/paper';
import { printableArea } from '../lib/paper';

/** 表示幅の目安（CJK・ハングル = 1、ラテン文字 = 0.55） */
function visualLength(s: string): number {
  let n = 0;
  for (const ch of s) n += /[\u0000-ɏ]/.test(ch) ? 0.55 : 1;
  return Math.max(n, 1);
}

const LINE_HEIGHT = 1.25;

/** 割り当てられた高さ（mm）と幅に収まる文字サイズ（mm）を、1〜3 行折り返しの中から選ぶ */
function fitSize(text: string, widthMm: number, heightMm: number): number {
  const len = visualLength(text);
  let best = 0;
  for (let lines = 1; lines <= 3; lines++) {
    const byHeight = heightMm / (lines * LINE_HEIGHT);
    const byWidth = (widthMm * 0.9 * lines * (lines > 1 ? 0.88 : 1)) / len;
    best = Math.max(best, Math.min(byHeight, byWidth));
  }
  return best;
}

export interface SignSheetProps {
  sign: SignTemplate;
  vars: Record<string, string>;
  langs: Lang[]; // ja を先頭に含む
  paper: Paper;
  orient: Orientation;
  showReviewMarks: boolean;
}

/**
 * 見積もりの文字サイズで描いたあと、実際にはみ出している行だけ縮める。
 * フォントの字幅や単語単位の折り返しは見積もりと一致しないため、実測で補正する。
 */
function shrinkToFit(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('.sign-line').forEach((line) => {
    const parts = [...line.querySelectorAll<HTMLElement>('.sign-title, .sign-body')];
    for (const el of parts) el.style.fontSize = `${el.dataset.size}mm`; // 前回縮めた分を戻してから測る
    for (let i = 0; i < 30; i++) {
      const overH = line.scrollHeight > line.clientHeight + 0.5;
      const overW = parts.some((el) => el.scrollWidth > el.clientWidth + 0.5);
      if (!overH && !overW) break;
      for (const el of parts) el.style.fontSize = `${parseFloat(el.style.fontSize) * 0.93}mm`;
    }
  });
}

export function SignSheet({ sign, vars, langs, paper, orient, showReviewMarks }: SignSheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const varsKey = JSON.stringify(vars);
  useLayoutEffect(() => {
    if (ref.current) shrinkToFit(ref.current);
  }, [sign.id, varsKey, langs.join(','), paper, orient]);
  const { w, h } = printableArea(paper, orient);
  const pad = Math.min(w, h) * 0.06;
  const iconH = Math.min(h * (langs.length > 3 ? 0.18 : 0.24), w * 0.3);
  const innerW = w - pad * 2;
  const textH = h - pad * 2 - iconH - pad * 0.6;
  // 日本語は他言語の 2 倍の高さを割り当てる
  const weights = langs.map((l) => (l === 'ja' ? 2 : 1));
  const total = weights.reduce((a, b) => a + b, 0);

  return (
    <div
      ref={ref}
      class={`sign-sheet kind-${sign.kind} lines-${langs.length}`}
      style={{ width: `${w}mm`, height: `${h}mm`, padding: `${pad}mm` }}
      data-sign={sign.id}
    >
      <div class="sign-icon" style={{ height: `${iconH}mm`, fontSize: `${iconH * 0.62}mm` }} aria-hidden="true">
        <span class="sign-icon-circle" style={{ width: `${iconH}mm`, height: `${iconH}mm` }}>
          <span class="sign-emoji">{sign.icon}</span>
          {sign.kind === 'prohibit' && <span class="sign-slash" />}
        </span>
      </div>
      <div class="sign-lines" style={{ marginTop: `${pad * 0.6}mm` }}>
        {langs.map((lang, i) => {
          const tx = signText(lang, sign.id);
          const share = (textH * weights[i]) / total;
          const title = fill(tx.title, vars);
          const body = tx.body ? fill(tx.body, vars) : '';
          const titleH = body ? share * 0.72 : share * 0.94;
          const bodyH = share * 0.24;
          const titleSize = Math.min(fitSize(title, innerW, titleH), lang === 'ja' ? 40 : 24);
          const bodySize = body ? Math.min(fitSize(body, innerW, bodyH), titleSize * 0.55) : 0;
          return (
            <div key={lang} class={`sign-line sign-line--${lang}`} lang={lang} style={{ height: `${share}mm` }}>
              <p class="sign-title" data-size={titleSize} style={{ fontSize: `${titleSize}mm` }}>
                {title}
                {showReviewMarks && lang !== 'ja' && (
                  <span class="review-mark no-print" lang="ja" title="訳文はネイティブスピーカーの確認前です">
                    要ネイティブ確認
                  </span>
                )}
              </p>
              {body && (
                <p class="sign-body" data-size={bodySize} style={{ fontSize: `${bodySize}mm` }}>
                  {body}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
