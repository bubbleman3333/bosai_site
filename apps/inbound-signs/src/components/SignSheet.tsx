import { useLayoutEffect, useRef } from 'preact/hooks';
import { signText, type Lang } from '../i18n';
import { SIGNS, type SignKind } from '../data/signs';
import { fill } from '../lib/template';
import { printableArea } from '../lib/paper';
import type { SignBlock, SignDoc } from '../lib/signDoc';
import type { ShopProfile } from '../lib/profile';
import { effectiveVars } from '../lib/signVars';
import { wifiQrText } from '../lib/wifi';
import { useQrSvg } from './QrPanel';

/** 表示幅の目安（CJK・ハングル = 1、ラテン文字・ベトナム語・タイ文字 = 0.6。タイ文字の上下に付く記号は数えない） */
function visualLength(s: string): number {
  let n = 0;
  for (const ch of s) {
    if (/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e\u0300-\u036f]/.test(ch)) continue;
    n += /[\u0000-\u024f\u0e00-\u0e7f\u1e00-\u1eff]/.test(ch) ? 0.6 : 1;
  }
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

interface LineText {
  lang: Lang;
  title: string;
  body: string;
}

interface BlockView {
  kind: SignKind;
  icon: string;
  id: string;
  lines: LineText[];
  wifi: string | null;
}

/** ブロックを表示用に解決する（差し込み値・表示言語・Wi-Fi QR） */
export function resolveBlock(block: SignBlock, langs: Lang[], profile: ShopProfile): BlockView {
  if (block.type === 'custom') {
    // 自由記入は翻訳しない。入力された言語だけを出す
    const ls: Lang[] = ['ja', ...langs.filter((l) => block.text[l])];
    return {
      kind: block.kind,
      icon: { prohibit: '⛔', caution: '⚠️', info: 'ℹ️', ok: '✅' }[block.kind],
      id: 'custom',
      lines: ls.map((l) => ({ lang: l, title: block.text[l] ?? '', body: '' })),
      wifi: null,
    };
  }
  const sign = SIGNS.find((s) => s.id === block.templateId) ?? SIGNS[0];
  const vars = effectiveVars(block, profile);
  const ls: Lang[] = ['ja', ...langs];
  const wifi = block.wifiQr && sign.id === 'wifi' ? wifiQrText(vars.ssid ?? '', vars.password ?? '', profile.wifiSecurity) : null;
  return {
    kind: sign.kind,
    icon: sign.icon,
    id: sign.id,
    lines: ls.map((l) => {
      const tx = signText(l, sign.id);
      return { lang: l, title: fill(tx.title, vars), body: tx.body ? fill(tx.body, vars) : '' };
    }),
    wifi,
  };
}

function WifiQr({ text, sizeMm }: { text: string; sizeMm: number }) {
  const src = useQrSvg(text, 'M');
  return (
    <figure class="sign-wifi-qr" style={{ width: `${sizeMm}mm` }}>
      {src && <img src={src} alt="Wi-Fi 接続用 QR コード" style={{ width: `${sizeMm}mm`, height: `${sizeMm}mm` }} data-testid="wifi-qr" />}
      <figcaption style={{ fontSize: `${Math.max(2.6, sizeMm * 0.07)}mm` }}>Wi-Fi QR</figcaption>
    </figure>
  );
}

export interface SignSheetProps {
  doc: SignDoc;
  profile: ShopProfile;
  showReviewMarks: boolean;
  /** 面付けなどで用紙と違う大きさに描くとき（mm） */
  size?: { w: number; h: number };
}

export function SignSheet({ doc, profile, showReviewMarks, size }: SignSheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const views = doc.blocks.map((b) => resolveBlock(b, doc.langs, profile));
  const key = JSON.stringify([views, doc.paper, doc.orientation, doc.showShopName, profile.name, profile.nameEn, size]);
  useLayoutEffect(() => {
    if (ref.current) shrinkToFit(ref.current);
  }, [key]);

  const { w, h } = size ?? printableArea(doc.paper, doc.orientation);
  const pad = Math.min(w, h) * 0.06;
  const innerW = w - pad * 2;
  const shopLine = doc.showShopName && (profile.name || profile.nameEn) ? [profile.name, profile.nameEn].filter(Boolean).join(' / ') : '';
  const footH = shopLine ? Math.min(h * 0.06, 9) : 0;
  const n = views.length;
  const gap = n > 1 ? pad * 0.5 : 0;
  const blockH = (h - pad * 2 - footH - gap * (n - 1)) / n;
  const multi = n > 1;
  // 複数ブロックは種別が混ざるので、外枠は中立の色にする
  const mainKind = multi ? 'multi' : (views[0]?.kind ?? 'info');

  return (
    <div
      ref={ref}
      class={`sign-sheet kind-${mainKind} ${multi ? 'sign-multi' : ''}`}
      style={{ width: `${w}mm`, height: `${h}mm`, padding: `${pad}mm` }}
      data-sign={views.map((v) => v.id).join(',')}
    >
      {views.map((v, bi) => {
        // 1 ブロックならアイコンは上、複数なら左に置いて縦の余白を節約する
        const iconSize = multi ? Math.min(blockH * 0.55, innerW * 0.16) : Math.min(blockH * (v.lines.length > 3 ? 0.18 : 0.24), innerW * 0.3);
        const qrSize = v.wifi ? Math.min((multi ? blockH : blockH - iconSize) * 0.62, innerW * 0.3) : 0;
        const textW = innerW - (multi ? iconSize + pad * 0.5 : 0) - (qrSize ? qrSize + pad * 0.5 : 0);
        const textH = multi ? blockH - 2 : blockH - iconSize - pad * 0.6; // 複数ブロックは区切り線と上余白（約 2mm）を引く
        const weights = v.lines.map((l) => (l.lang === 'ja' ? 2 : 1));
        const total = weights.reduce((a, b) => a + b, 0);
        const maxJa = multi ? 28 : 40;
        const maxOther = multi ? 16 : 24;
        return (
          <section
            key={bi}
            class={`sign-block kind-${v.kind} ${multi ? 'is-row' : ''}`}
            style={{ height: `${blockH}mm`, marginTop: bi > 0 ? `${gap}mm` : undefined }}
            data-block={v.id}
          >
            <div class="sign-icon" style={{ [multi ? 'width' : 'height']: `${iconSize}mm`, fontSize: `${iconSize * 0.62}mm` }} aria-hidden="true">
              <span class="sign-icon-circle" style={{ width: `${iconSize}mm`, height: `${iconSize}mm` }}>
                <span class="sign-emoji">{v.icon}</span>
                {v.kind === 'prohibit' && <span class="sign-slash" />}
              </span>
            </div>
            <div class="sign-content" style={multi ? {} : { marginTop: `${pad * 0.6}mm` }}>
              <div class="sign-lines">
                {v.lines.map((l0, i) => {
                  // 複数ブロックでは補足文（body）を出さない（小さくなりすぎて読めないため）
                  const line = multi ? { ...l0, body: '' } : l0;
                  const share = (textH * weights[i]) / total;
                  const titleH = line.body ? share * 0.72 : share * 0.94;
                  const bodyH = share * 0.24;
                  const titleSize = Math.min(fitSize(line.title, textW, titleH), line.lang === 'ja' ? maxJa : maxOther);
                  const bodySize = line.body ? Math.min(fitSize(line.body, textW, bodyH), titleSize * 0.55) : 0;
                  return (
                    <div key={line.lang} class={`sign-line sign-line--${line.lang}`} lang={line.lang} style={{ height: `${share}mm` }}>
                      <p class="sign-title" data-size={titleSize} style={{ fontSize: `${titleSize}mm` }}>
                        {line.title}
                        {showReviewMarks && !multi && line.lang !== 'ja' && (
                          <span class="review-mark no-print" lang="ja" title="訳文はネイティブスピーカーの確認前です">
                            {v.id === 'custom' ? '自由記入' : '要ネイティブ確認'}
                          </span>
                        )}
                      </p>
                      {line.body && (
                        <p class="sign-body" data-size={bodySize} style={{ fontSize: `${bodySize}mm` }}>
                          {line.body}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {v.wifi && <WifiQr text={v.wifi} sizeMm={qrSize} />}
            </div>
          </section>
        );
      })}
      {shopLine && (
        <p class="sign-shop" style={{ height: `${footH}mm`, fontSize: `${footH * 0.5}mm` }} data-testid="sign-shop">
          {shopLine}
        </p>
      )}
    </div>
  );
}
