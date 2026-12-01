/**
 * 書き方の図: 外袋（表）・中袋（表）・中袋（裏）。独自の簡易な SVG。
 * 入力した表書き・金額（大字）・名前・住所をそのまま縦書きで描く。
 */
import type { ComponentChildren } from 'preact';
import type { Scene } from '../data/scenes.ts';
import { toTateNumber } from '../lib/daiji.ts';
import { charLen, fitSize } from '../lib/noshigami.ts';
import { INK, Mizuhiki, NoshiMark, USUZUMI, VText } from './draw.tsx';

const W = 100;
const H = 170;

function Paper({ children, label, testId }: { children: ComponentChildren; label: string; testId: string }) {
  return (
    <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} role="img" aria-label={label} data-testid={testId} class="fukuro-svg">
      <rect x="0" y="0" width={W} height={H} rx="2" fill="#fffdf8" stroke="#b9b2a5" stroke-width="0.8" />
      {children}
    </svg>
  );
}

/** 補助の印（点線と小さな説明） */
function Guide({ x1, y1, x2, y2, text, tx, ty }: { x1: number; y1: number; x2: number; y2: number; text: string; tx: number; ty: number }) {
  return (
    <g class="guide">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2b6cb0" stroke-width="0.5" stroke-dasharray="1.6 1.2" />
      <text x={tx} y={ty} font-size="5.2" fill="#1f4f8a" font-family="system-ui, sans-serif" text-anchor="middle">
        {text}
      </text>
    </g>
  );
}

export function Sotobukuro({ scene, omote, name }: { scene: Scene; omote: string; name: string }) {
  const ink = scene.usuzumi ? USUZUMI : INK;
  const band = 72;
  const o = omote || '御祝';
  const oSize = fitSize(o, 12, band - 18, 16);
  const nm = name.trim() || '山田太郎';
  const nSize = fitSize(nm, band + 26, H - 8, 10.5);
  return (
    <Paper label={`外袋（表）の書き方: 水引の上に「${o}」、下に「${nm}」`} testId="fig-soto">
      <Mizuhiki x0={0} width={W} cx={W / 2} cy={band} k={42} musubi={scene.musubi} color={scene.color} n={5} />
      {scene.noshi && <NoshiMark x={76} y={6} w={11} h={22} />}
      <VText text={o} x={W / 2} top={Math.max(12, band - 18 - oSize * charLen(o))} size={oSize} fill={ink} weight={600} />
      <VText text={nm} x={W / 2} top={band + 26} size={nSize} fill={ink} weight={600} />
    </Paper>
  );
}

export function NakabukuroOmote({ daiji }: { daiji: string }) {
  const s = daiji || '金参萬圓也';
  // 「金」のあとを少しあける
  const size = fitSize(s + '　', 22, H - 22, 14);
  return (
    <Paper label={`中袋（表）の書き方: 中央に「${s}」`} testId="fig-naka-omote">
      <VText text={s} x={W / 2} top={22} size={size} gapAfterFirst={size * 0.5} weight={600} />
      <Guide x1={W / 2} y1={8} x2={W / 2} y2={18} text="中央に縦書き" tx={W / 2} ty={6} />
    </Paper>
  );
}

export function NakabukuroUra({ name, zip, address }: { name: string; zip: string; address: string }) {
  const nm = name.trim() || '山田太郎';
  const ad = toTateNumber(address.trim() || '東京都千代田区一‐二‐三');
  const zp = toTateNumber(zip.trim() ? `〒${zip.trim()}` : '〒一〇〇‐〇〇〇一');
  const top = 70;
  const adSize = fitSize(ad, top, H - 8, 7);
  const nmSize = fitSize(nm, top + 14, H - 8, 9.5);
  const zpSize = fitSize(zp, top - 8, H - 8, 5.2);
  return (
    <Paper label={`中袋（裏）の書き方: 左下に住所「${ad}」と名前「${nm}」`} testId="fig-naka-ura">
      <VText text={zp} x={44} top={top - 8} size={zpSize} />
      <VText text={ad} x={34} top={top} size={adSize} />
      <VText text={nm} x={21} top={top + 14} size={nmSize} weight={600} />
      <Guide x1={8} y1={top - 12} x2={52} y2={top - 12} text="左下に住所と名前" tx={30} ty={top - 15} />
    </Paper>
  );
}
