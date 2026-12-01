import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { Session, SessionResult } from '../lib/session.ts';
import { accuracy, clock, kpm } from '../lib/stats.ts';
import { fingerText } from '../lib/keyboard.ts';
import { sound } from '../lib/sound.ts';
import type { Settings } from '../lib/storage.ts';
import { Keyboard } from './Keyboard.tsx';

type Props = {
  session: Session;
  settings: Settings;
  onFinish: (r: SessionResult) => void;
  onQuit: () => void;
};

/** 打つ画面。隠した入力欄にフォーカスを置き、keydown（スマホは input）で 1 打ずつ判定する */
export function Play({ session: s, settings, onFinish, onQuit }: Props) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [focused, setFocused] = useState(true);
  const [ime, setIme] = useState(false);
  const [flash, setFlash] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    if (settings.sound) sound.finish();
    onFinish(s.result(Date.now()));
  };

  const handle = (key: string) => {
    if (done.current) return;
    const r = s.key(key, Date.now());
    if (r === 'ignored') {
      if (s.finished) finish();
      redraw(0);
      return;
    }
    setIme(false);
    if (r === 'miss') {
      if (settings.sound) sound.miss();
      setFlash((n) => n + 1);
    } else if (r === 'line') {
      if (settings.sound) sound.line();
    } else if (r === 'ok') {
      if (settings.sound) sound.key();
    }
    if (r === 'finish') finish();
    else redraw(0);
  };

  useEffect(() => {
    input.current?.focus();
    const id = setInterval(() => {
      if (s.tick(Date.now())) finish();
      else if (s.started) redraw(0);
    }, 250);
    return () => clearInterval(id);
  }, [s]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.isComposing || e.key === 'Process' || e.keyCode === 229) {
      setIme(true);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onQuit();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length !== 1) return;
    e.preventDefault();
    handle(e.key);
  };

  // スマホのソフトキーボードなど、keydown で文字がわからないとき
  const onInput = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    if ((e as InputEvent).isComposing) return;
    const v = el.value;
    el.value = '';
    for (const ch of v) {
      if (/[぀-ヿ一-鿿]/.test(ch)) {
        setIme(true);
        return;
      }
      handle(ch);
    }
  };

  const now = Date.now();
  const m = s.m;
  const item = s.item;
  const g = m.guide();
  const nk = m.nextKey();
  const kanaChars = [...m.kanaText()];
  const kd = m.kanaDone();
  const curUnit = m.units[m.idx];
  const curLen = curUnit ? [...curUnit.kana].length : 0;
  const remaining = s.remaining(now);
  const total = s.totalLines;
  const liveKpm = kpm(s.correct, s.elapsed(now));
  const acc = accuracy(s.correct, s.miss);
  const nextItem = s.nextItem;
  const skipNeeded = m.unsupported.length > 0 && m.units.length === 0;

  return (
    <div class="play">
      <div class="play-bar" role="group" aria-label="練習の状況">
        <span class="pb-course">{s.course.label}</span>
        {remaining !== null ? (
          <span class="pb-stat">
            <span class="pb-k">残り</span>
            <span class="pb-v" data-testid="remaining">{s.started ? clock(remaining) : clock(s.limitMs!)}</span>
          </span>
        ) : (
          <span class="pb-stat">
            <span class="pb-k">行</span>
            <span class="pb-v" data-testid="lines">
              {Math.min(s.linesDone + 1, total ?? 0)} / {total}
            </span>
          </span>
        )}
        <span class="pb-stat">
          <span class="pb-k">KPM</span>
          <span class="pb-v">{Math.round(liveKpm)}</span>
        </span>
        <span class="pb-stat">
          <span class="pb-k">正確さ</span>
          <span class="pb-v">{s.correct + s.miss ? `${acc}%` : '—'}</span>
        </span>
        <span class="pb-stat">
          <span class="pb-k">ミス</span>
          <span class="pb-v" data-testid="miss">{s.miss}</span>
        </span>
        <button type="button" class="btn btn-ghost pb-quit" onClick={onQuit}>
          やめる <kbd>Esc</kbd>
        </button>
      </div>
      {remaining !== null && (
        <div class="pb-meter" aria-hidden="true">
          <span style={{ width: `${s.limitMs ? ((s.limitMs - remaining) / s.limitMs) * 100 : 0}%` }} />
        </div>
      )}

      <div
        class={`type-box${flash % 2 ? ' flash-a' : flash ? ' flash-b' : ''}${s.lastMiss ? ' is-miss' : ''}`}
        data-rest={g.rest}
        data-testid="type-box"
        onClick={() => input.current?.focus()}
      >
        {!s.started && <p class="type-ready">キーを打つと始まります（スペースでも開始）</p>}
        {item.kana ? (
          <>
            <p class="type-text" lang="ja">
              {item.text}
            </p>
            <p class="type-kana">
              <span class="t-done">{kanaChars.slice(0, kd).join('')}</span>
              <span class="t-cur">{kanaChars.slice(kd, kd + curLen).join('')}</span>
              <span class="t-rest">{kanaChars.slice(kd + curLen).join('')}</span>
            </p>
            {settings.showRomaji && (
              <p class="type-romaji">
                <span class="t-done">{g.done}</span>
                <span class="t-next">{g.rest.slice(0, 1)}</span>
                <span class="t-rest">{g.rest.slice(1)}</span>
              </p>
            )}
          </>
        ) : (
          <p class="type-text type-raw" lang="en">
            <span class="t-done">{kanaChars.slice(0, kd).join('')}</span>
            <span class="t-next">{g.rest.slice(0, 1) === ' ' ? '␣' : g.rest.slice(0, 1)}</span>
            <span class="t-rest">{kanaChars.slice(kd + 1).join('')}</span>
          </p>
        )}
        {nextItem && <p class="type-upnext">つぎ: {nextItem.text}</p>}
        {!focused && <p class="type-paused">ここをクリックすると入力を続けられます</p>}
        <input
          ref={input}
          class="type-input"
          aria-label="タイピングの入力（ここにフォーカスがある間、キーボードで打った文字を判定します）"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          onKeyDown={onKeyDown}
          onInput={onInput}
          onCompositionEnd={(e) => {
            (e.currentTarget as HTMLInputElement).value = '';
            setIme(true);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </div>

      {ime && (
        <p class="notice notice-warn" role="alert">
          日本語入力がオンになっています。<strong>半角英数</strong>に切り替えてください（Windows は「半角/全角」キー、Mac は「英数」キー）。
        </p>
      )}
      {skipNeeded && (
        <p class="notice">
          この行は打てる文字がありません。
          <button type="button" class="btn btn-small" onClick={() => (s.skip(), redraw(0))}>
            次の行へ
          </button>
        </p>
      )}

      <p class="finger-hint">
        次のキー: <strong data-testid="next-key">{nk === ' ' ? 'スペース' : nk}</strong>
        <span class="finger-text">（{fingerText(nk, settings.layout)}）</span>
      </p>
      {settings.showKeyboard && (
        <div aria-hidden="true">
          <Keyboard layout={settings.layout} next={nk} miss={s.lastMiss} tenkey={s.course.keyboard === 'tenkey'} />
        </div>
      )}
    </div>
  );
}
