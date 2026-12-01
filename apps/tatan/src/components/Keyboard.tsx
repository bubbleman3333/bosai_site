import { LAYOUTS, TENKEY, findKey, type KeyDef, type Layout } from '../lib/keyboard.ts';

type Props = {
  layout: Layout;
  /** 次に押す文字（光らせる） */
  next?: string;
  /** 直前がミスだったか */
  miss?: boolean;
  tenkey?: boolean;
  /** ヒートマップ: キー → ミス率（0〜1） */
  heat?: Record<string, number>;
};

function label(k: KeyDef) {
  if (/^[a-z]$/.test(k.base)) return <span class="kc-main">{k.base.toUpperCase()}</span>;
  return (
    <>
      {k.shift && <span class="kc-sub">{k.shift}</span>}
      <span class="kc-main">{k.base}</span>
    </>
  );
}

function Key({ k, next, shiftOn, heat }: { k: KeyDef; next: boolean; shiftOn?: boolean; heat?: number }) {
  const cls = ['kc', `f-${k.finger}`, k.home ? 'is-home' : '', next ? 'is-next' : '', shiftOn ? 'is-shift' : '', heat !== undefined ? 'is-heat' : ''].filter(Boolean).join(' ');
  const style = heat !== undefined ? { '--heat': `${Math.round(Math.min(1, heat * 2.5) * 100)}%` } : undefined;
  return (
    <span class={cls} style={style as never} data-key={k.base} title={heat !== undefined ? `${k.base.toUpperCase()}: ミス率 ${Math.round(heat * 100)}%` : undefined}>
      {label(k)}
    </span>
  );
}

/** 画面のキーボード。指ごとの色分けと、次に押すキー・Shift の強調。heat を渡すとヒートマップになる */
export function Keyboard({ layout, next = '', miss, tenkey, heat }: Props) {
  const hint = next ? findKey(next, layout) : null;
  const rows = LAYOUTS[layout];
  const isNext = (k: KeyDef) => !!hint && hint.key.base === k.base && hint.key.finger === k.finger;
  const h = (k: KeyDef) => (heat ? (heat[k.base] ?? 0) : undefined);
  const leftShift = hint?.shift && hint.shiftFinger === 'lp';
  const rightShift = hint?.shift && hint.shiftFinger === 'rp';
  const tenNext = tenkey && next && /^[0-9./*\-+,]$/.test(next) ? next : '';
  return (
    <div class={`kb-wrap${miss ? ' is-miss' : ''}${heat ? ' kb-heat' : ''}`}>
      <div class={`kb kb-${layout}`}>
        {rows.map((r, i) => (
          <div class={`kb-row kb-row-${i}`} key={i}>
            {i === 3 && <span class={`kc kc-mod f-lp${leftShift ? ' is-next' : ''}`}>Shift</span>}
            {r.map((k) => (
              <Key key={k.base} k={k} next={isNext(k) && !tenNext} heat={h(k)} />
            ))}
            {i === 3 && <span class={`kc kc-mod f-rp${rightShift ? ' is-next' : ''}`}>Shift</span>}
          </div>
        ))}
        <div class="kb-row kb-row-4">
          <span class={`kc kc-space f-th${hint?.key.base === ' ' ? ' is-next' : ''}`}>スペース</span>
        </div>
      </div>
      {tenkey && (
        <div class="kb kb-ten" aria-label="テンキー">
          {TENKEY.map((r, i) => (
            <div class="kb-row" key={i}>
              {r.map((k) => (
                <span key={k.base} class={`kc f-${k.finger}${k.home ? ' is-home' : ''}${tenNext === k.base ? ' is-next' : ''}${k.w ? ' kc-wide' : ''}`}>
                  <span class="kc-main">{k.base}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 指の色の見本 */
export function FingerLegend() {
  const items: [string, string][] = [
    ['lp', '小指'],
    ['lr', '薬指'],
    ['lm', '中指'],
    ['li', '人さし指'],
    ['th', '親指'],
  ];
  return (
    <ul class="finger-legend" aria-label="指の色">
      {items.map(([f, n]) => (
        <li key={f}>
          <span class={`swatch f-${f}`} aria-hidden="true" />
          {n}
        </li>
      ))}
    </ul>
  );
}
