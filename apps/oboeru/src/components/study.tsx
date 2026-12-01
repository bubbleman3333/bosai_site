import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { judge, type Verdict } from '../core/answer.ts';
import { makeChoices, type Choice } from '../core/choices.ts';
import { intervalLabel } from '../core/date.ts';
import { clozeAnswers, hasCloze, parse } from '../core/markup.ts';
import { buildQueue, counts, doneToday } from '../core/queue.ts';
import { isNew, previews } from '../core/srs.ts';
import { applyRating } from '../core/store.ts';
import type { Card, Data, Mode, Rating } from '../core/types.ts';
import { canSpeak, speak, stopSpeak } from '../speech.ts';
import { useApp } from './ctx.ts';
import { Rich, Section } from './ui.tsx';

const MODES: { id: Mode; label: string; desc: string }[] = [
  { id: 'flip', label: 'めくる', desc: 'タップ（スペース）で答えを見て、自分で評価' },
  { id: 'type', label: '入力', desc: '答えを入力して判定（ゆれは許容）' },
  { id: 'choice', label: '4 択', desc: '同じデッキから選択肢を自動で作る' },
  { id: 'cloze', label: '赤シート', desc: '{{ }} の穴や答えをタップでめくる' },
];

const RATINGS: { r: Rating; label: string; cls: string }[] = [
  { r: 1, label: 'もう一度', cls: 'again' },
  { r: 2, label: '難しい', cls: 'hard' },
  { r: 3, label: '普通', cls: 'good' },
  { r: 4, label: '簡単', cls: 'easy' },
];

type Opts = { mode: Mode; reverse: boolean; shuffle: boolean; weak: boolean; cram: boolean };
const OPT_KEY = 'oboeru:v1:study';
const loadOpts = (): Opts => {
  const def: Opts = { mode: 'flip', reverse: false, shuffle: false, weak: false, cram: false };
  try {
    const v = JSON.parse(localStorage.getItem(OPT_KEY) ?? '{}') as Partial<Opts>;
    return { ...def, ...v, mode: MODES.some((m) => m.id === v.mode) ? (v.mode as Mode) : 'flip', weak: false, cram: false };
  } catch {
    return def;
  }
};

/** カードの問いと答え（穴埋めのカードは表の穴が問い） */
function qa(c: Card, reverse: boolean) {
  if (hasCloze(c.front)) {
    const ans = clozeAnswers(c.front);
    return { cloze: true, q: c.front, a: c.back, answers: ans, answerText: ans.join('・') };
  }
  const q = reverse ? c.back : c.front;
  const a = reverse ? c.front : c.back;
  return { cloze: false, q, a, answers: [a], answerText: a };
}

/** 入力の判定。穴が複数なら 空白・読点・／ で区切って順に */
function judgeAll(input: string, answers: string[], strict: Data['settings']['strict']): Verdict {
  if (answers.length <= 1) return judge(input, answers[0] ?? '', strict);
  const parts = input.split(/[\s、,，／/・]+/).filter(Boolean);
  if (parts.length !== answers.length) return judge(input, answers.join(''), strict) === 'exact' ? 'exact' : 'wrong';
  const vs = answers.map((a, i) => judge(parts[i], a, strict));
  return vs.every((v) => v === 'exact') ? 'exact' : vs.some((v) => v === 'wrong') ? 'wrong' : 'close';
}

const VERDICT_TEXT: Record<Verdict, string> = { exact: '正解', close: 'おしい', wrong: 'ちがいます' };

type Snap = { data: Data; queue: string[]; idx: number; n: number; ok: number };

export function Study() {
  const ctx = useApp();
  const { data, today, update, go } = ctx;
  const start = ctx.study;
  const [deck, setDeck] = useState(() => (start ? start.deck : ctx.deck));
  const [opts, setOpts] = useState<Opts>(() => ({ ...loadOpts(), ...(start?.mode ? { mode: start.mode } : {}), ...(start?.weak ? { weak: true, cram: true } : {}) }));
  const [queue, setQueue] = useState<string[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [input, setInput] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [tally, setTally] = useState({ n: 0, ok: 0 });
  const [last, setLast] = useState('');
  const undo = useRef<Snap[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const s = data.settings;

  useEffect(() => {
    try {
      localStorage.setItem(OPT_KEY, JSON.stringify({ mode: opts.mode, reverse: opts.reverse, shuffle: opts.shuffle }));
    } catch {
      /* 保存できなくても動かす */
    }
  }, [opts]);

  const decks = deck ? [deck] : null;
  const done = doneToday(data, today);
  const c = counts(data.cards, { decks, today, newLimit: s.newPerDay, reviewLimit: s.reviewPerDay, ...done });
  const preview = buildQueue(data.cards, { decks, today, newLimit: s.newPerDay, reviewLimit: s.reviewPerDay, ...done, weakOnly: opts.weak, cram: opts.cram });

  function begin() {
    const q = buildQueue(data.cards, { decks, today, newLimit: s.newPerDay, reviewLimit: s.reviewPerDay, ...done, shuffle: opts.shuffle, weakOnly: opts.weak, cram: opts.cram });
    undo.current = [];
    setTally({ n: 0, ok: 0 });
    setLast('');
    setQueue(q.map((x) => x.id));
    setIdx(0);
    resetCard();
    requestAnimationFrame(() => flashRef.current?.focus());
  }

  // ホームの「学習をはじめる」から来たときはすぐ始める
  useEffect(() => {
    if (start?.auto) begin();
  }, []);

  function resetCard() {
    setShown(false);
    setRevealed(new Set());
    setInput('');
    setVerdict(null);
    setPicked(null);
  }

  const running = queue !== null && idx < queue.length;
  const card = running ? data.cards.find((x) => x.id === queue![idx]) : undefined;
  const cur = card ? qa(card, opts.reverse) : null;
  const clozeCount = cur?.cloze ? parse(cur.q).filter((n) => n.t === 'cloze').length : 0;

  const choices: Choice[] = useMemo(() => {
    if (!card || opts.mode !== 'choice') return [];
    const same = data.cards.filter((x) => x.deck === card.deck && x.id !== card.id);
    const pool = cur!.cloze ? same.filter((x) => hasCloze(x.front)).map((x) => clozeAnswers(x.front).join('・')) : same.filter((x) => !hasCloze(x.front)).map((x) => (opts.reverse ? x.front : x.back));
    return makeChoices(cur!.answerText, pool, 4);
    // カードが変わったときだけ作り直す
  }, [card?.id, idx, opts.mode, opts.reverse]);

  // 自動の読み上げ
  useEffect(() => {
    if (card && s.autoSpeak && !shown) speak(cur!.cloze ? cur!.q.replace(/\{\{[^}]*\}\}/g, '…') : cur!.q, s.rate);
  }, [card?.id, idx]);
  useEffect(() => {
    if (card && s.autoSpeak && shown) speak(cur!.cloze ? cur!.q : cur!.a, s.rate);
  }, [shown]);
  useEffect(() => () => stopSpeak(), []);

  const suggest: Rating | null = verdict ? (verdict === 'exact' ? 3 : verdict === 'close' ? 2 : 1) : picked !== null ? (choices[picked]?.correct ? 3 : 1) : null;

  function reveal() {
    if (!cur) return;
    if (opts.mode === 'type' && !verdict) return submitTyped();
    if (opts.mode === 'choice' && picked === null) return;
    if (cur.cloze) setRevealed(new Set(Array.from({ length: clozeCount }, (_, i) => i)));
    setShown(true);
  }

  function submitTyped() {
    if (!cur) return;
    const v = judgeAll(input, cur.answers, s.strict);
    setVerdict(v);
    if (cur.cloze) setRevealed(new Set(Array.from({ length: clozeCount }, (_, i) => i)));
    setShown(true);
  }

  function pick(i: number) {
    if (shown || !choices[i]) return;
    setPicked(i);
    requestAnimationFrame(() => flashRef.current?.focus());
    if (cur?.cloze) setRevealed(new Set(Array.from({ length: clozeCount }, (_, k) => k)));
    setShown(true);
  }

  function revealOne(i: number) {
    const next = new Set(revealed);
    next.add(i);
    setRevealed(next);
    if (next.size >= clozeCount) setShown(true);
  }

  function rate(r: Rating) {
    if (!card || !shown || !queue) return;
    undo.current.push({ data, queue, idx, ...tally });
    if (undo.current.length > 30) undo.current.shift();
    const nd = applyRating(data, card.id, r, today, opts.cram);
    update(() => nd);
    const after = nd.cards.find((x) => x.id === card.id)!;
    setLast(opts.cram ? `練習: ${RATINGS[r - 1].label}（予定は変えません）` : r === 1 ? 'もう一度: このあとまた出ます' : `${RATINGS[r - 1].label}: 次の復習は ${intervalLabel(after.srs.interval)}（${after.srs.due.slice(5).replace('-', '/')}）`);
    setTally((t) => ({ n: t.n + 1, ok: t.ok + (r >= 3 ? 1 : 0) }));
    let q = queue;
    if (r === 1) {
      const times = queue.filter((x) => x === card.id).length;
      if (times < 6) {
        const at = Math.min(queue.length, idx + 4);
        q = [...queue.slice(0, at), card.id, ...queue.slice(at)];
      }
    }
    setQueue(q);
    setIdx(idx + 1);
    resetCard();
    requestAnimationFrame(() => (opts.mode === 'type' ? inputRef.current?.focus() : flashRef.current?.focus()));
  }

  function back() {
    const p = undo.current.pop();
    if (!p) return;
    update(() => p.data);
    setQueue(p.queue);
    setIdx(p.idx);
    setTally({ n: p.n, ok: p.ok });
    setLast('1 つ戻しました');
    resetCard();
  }

  // キーボード: スペース・Enter でめくる、1〜4 で評価（4 択は選ぶ）、U で戻す、V で読み上げ
  // 描画のたびに最新の状態を見る処理に差しかえる（effect の登録より前にキーが来ても古い状態で動かないように）
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
      if (!running) return;
      const t = e.target as HTMLElement;
      if (t.closest('.modal')) return;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
      if (typing) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Enter') {
        if (t.tagName === 'BUTTON' && !(t as HTMLButtonElement).disabled && e.key === 'Enter') return;
        e.preventDefault();
        if (!shown) reveal();
        else rate(suggest ?? 3);
      } else if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        const n = Number(e.key);
        if (opts.mode === 'choice' && !shown) pick(n - 1);
        else if (shown) rate(n as Rating);
      } else if (e.key === 'u' || e.key === 'U') {
        back();
      } else if (e.key === 'v' || e.key === 'V') {
        if (cur) speak(shown ? (cur.cloze ? cur.q : cur.a) : cur.q, s.rate);
      }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // スワイプ: 左 = もう一度、右 = 普通（めくる前はめくる）
  const sx = useRef<{ x: number; y: number } | null>(null);
  // スワイプのあとに来るクリックで、次のカードをめくらない
  const swiped = useRef(false);
  const onDown = (e: PointerEvent) => {
    sx.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    const p = sx.current;
    sx.current = null;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped.current = true;
    setTimeout(() => (swiped.current = false), 400);
    if (!shown) {
      if (opts.mode === 'flip' || opts.mode === 'cloze') reveal();
      return;
    }
    rate(dx < 0 ? 1 : 3);
  };

  // ---- 設定の画面 ----
  if (queue === null) {
    return (
      <div class="stack">
        <Section id="study-setup" title="学習の準備">
          {data.cards.length === 0 ? (
            <p>
              カードがまだありません。
              <button type="button" class="link-btn" onClick={() => go('home')}>
                ホームでサンプルデッキを追加
              </button>
              するか、
              <button type="button" class="link-btn" onClick={() => go('cards')}>
                カードを作りましょう
              </button>
              。
            </p>
          ) : (
            <>
              <div class="field">
                <label for="study-deck">デッキ</label>
                <select id="study-deck" value={deck} onChange={(e) => setDeck((e.currentTarget as HTMLSelectElement).value)}>
                  <option value="">すべてのデッキ</option>
                  {data.decks.map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <fieldset class="field">
                <legend>出し方</legend>
                <div class="mode-grid" role="radiogroup" aria-label="出し方">
                  {MODES.map((m) => (
                    <button type="button" role="radio" aria-checked={opts.mode === m.id} class={`mode-btn ${opts.mode === m.id ? 'on' : ''}`} key={m.id} data-mode={m.id} onClick={() => setOpts({ ...opts, mode: m.id })}>
                      <span class="mode-name">{m.label}</span>
                      <span class="mode-desc">{m.desc}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <div class="checks">
                <label class="check">
                  <input type="checkbox" checked={opts.reverse} onChange={(e) => setOpts({ ...opts, reverse: (e.currentTarget as HTMLInputElement).checked })} data-testid="opt-reverse" />
                  表裏を入れ替える（裏を見て表を答える）
                </label>
                <label class="check">
                  <input type="checkbox" checked={opts.shuffle} onChange={(e) => setOpts({ ...opts, shuffle: (e.currentTarget as HTMLInputElement).checked })} data-testid="opt-shuffle" />
                  シャッフル
                </label>
                <label class="check">
                  <input type="checkbox" checked={opts.weak} onChange={(e) => setOpts({ ...opts, weak: (e.currentTarget as HTMLInputElement).checked })} data-testid="opt-weak" />
                  苦手だけ（忘れたことがある・正答率が低いカード）
                </label>
                <label class="check">
                  <input type="checkbox" checked={opts.cram} onChange={(e) => setOpts({ ...opts, cram: (e.currentTarget as HTMLInputElement).checked })} data-testid="opt-cram" />
                  期限前のカードも練習する（復習の予定は変えない）
                </label>
              </div>
              <p class="muted" data-testid="study-count">
                {opts.cram ? `練習するカード ${preview.length} 枚` : `今日の分: 復習 ${Math.min(c.dueToday, preview.length)} 枚・新しいカード ${Math.max(0, preview.length - Math.min(c.dueToday, preview.length))} 枚`}
              </p>
              {preview.length === 0 && !opts.cram && <p class="note">今日の分は終わっています。「期限前のカードも練習する」で、もう一度練習できます。</p>}
              <button type="button" class="btn primary big" disabled={preview.length === 0} onClick={begin} data-testid="start">
                はじめる（{preview.length} 枚）
              </button>
              <p class="muted small kbd-help">
                キーボード: <kbd>Space</kbd> めくる・<kbd>1</kbd>〜<kbd>4</kbd> 評価・<kbd>U</kbd> 1 つ戻す・<kbd>V</kbd> 読み上げ。スマホ: 左スワイプで「もう一度」、右スワイプで「普通」。
              </p>
            </>
          )}
        </Section>
      </div>
    );
  }

  // ---- 終わり ----
  if (!running || !card || !cur) {
    const pct = tally.n ? Math.round((tally.ok / tally.n) * 100) : 0;
    const rest = counts(data.cards, { decks, today, newLimit: s.newPerDay, reviewLimit: s.reviewPerDay, ...doneToday(data, today) });
    return (
      <div class="stack">
        <section class="card done" aria-labelledby="done-h">
          <h2 id="done-h">おつかれさまでした 🎉</h2>
          <p class="done-big" data-testid="done-summary">
            <span class="num">{tally.n}</span> 回答・覚えていた <span class="num">{pct}</span>%
          </p>
          <p class="muted">{rest.dueToday + rest.newToday > 0 ? `今日の残り: 復習 ${rest.dueToday} 枚・新しいカード ${rest.newToday} 枚` : '今日の分は終わりです。明日また会いましょう。'}</p>
          <div class="row-btns">
            {rest.dueToday + rest.newToday > 0 && (
              <button type="button" class="btn primary" onClick={begin}>
                続けて学習
              </button>
            )}
            <button type="button" class="btn" onClick={() => setQueue(null)}>
              学習の準備にもどる
            </button>
            <button type="button" class="btn" onClick={() => go('stats')}>
              記録を見る
            </button>
            <button type="button" class="btn" onClick={() => go('home')}>
              ホーム
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ---- 学習中 ----
  const pv = previews(card.srs);
  const deckName = data.decks.find((d) => d.id === card.deck)?.name ?? '';
  const showImgOnQ = card.img && (!opts.reverse || cur.cloze);
  const qMode: 'hide' | 'reveal' | 'show' = cur.cloze ? (shown ? 'show' : opts.mode === 'cloze' ? 'reveal' : 'hide') : 'show';
  return (
    <div class="study" data-testid="study">
      <div class="study-top">
        <div class="progress" role="progressbar" aria-label="進み具合" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={idx} aria-valuetext={`${idx + 1} 枚目 / ${queue.length} 枚`}>
          <span style={{ width: `${(idx / queue.length) * 100}%` }} />
        </div>
        <p class="study-meta">
          <span class="num" data-testid="study-pos">
            {idx + 1} / {queue.length}
          </span>
          <span class="muted">{deckName}</span>
          {isNew(card.srs) ? <span class="pill new">新しいカード</span> : <span class="pill due">復習</span>}
          {opts.cram && <span class="pill">練習</span>}
        </p>
      </div>
      <div
        class={`flash ${shown ? 'is-shown' : ''}`}
        ref={flashRef}
        tabIndex={0}
        role="group"
        aria-label={shown ? 'カード（答えを表示中）' : 'カード（スペースキーかタップで答えを表示）'}
        data-testid="flash"
        onPointerDown={onDown as unknown as (e: Event) => void}
        onPointerUp={onUp as unknown as (e: Event) => void}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button,input,a')) return;
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          if (!shown && opts.mode === 'flip') reveal();
        }}
      >
        <div class="face q" data-testid="face-q">
          {showImgOnQ && <img class="card-img" src={card.img} alt="カードの画像" />}
          <p class="face-text" lang={undefined}>
            <Rich text={cur.q} cloze={qMode} revealed={revealed} onReveal={opts.mode === 'cloze' ? revealOne : undefined} />
          </p>
        </div>
        {opts.mode === 'cloze' && !cur.cloze && !shown && (
          <button type="button" class="sheet-btn" onClick={() => setShown(true)} data-testid="sheet">
            <span class="sr-only">答えをめくる</span>
          </button>
        )}
        {shown && (!cur.cloze || cur.a || card.note) && (
          <div class="face a" data-testid="face-a">
            {!cur.cloze && (
              <p class="face-text answer">
                <Rich text={cur.a} />
              </p>
            )}
            {cur.cloze && cur.a && (
              <p class="face-sub">
                <Rich text={cur.a} />
              </p>
            )}
            {card.img && !showImgOnQ && <img class="card-img" src={card.img} alt="カードの画像" />}
            {card.note && (
              <p class="face-note">
                <Rich text={card.note} />
              </p>
            )}
          </div>
        )}
        {!shown && opts.mode === 'flip' && <p class="tap-hint" aria-hidden="true">タップでめくる</p>}
      </div>

      {opts.mode === 'type' && (
        <form
          class="type-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!shown) submitTyped();
            else rate(suggest ?? 3);
          }}
        >
          <label for="type-in" class="sr-only">
            答えを入力
          </label>
          <input id="type-in" ref={inputRef} type="text" autoComplete="off" autoCapitalize="off" spellcheck={false} placeholder={cur.answers.length > 1 ? `答えを入力（${cur.answers.length} つを空白で区切る）` : '答えを入力して Enter'} value={input} readOnly={shown} onInput={(e) => setInput((e.currentTarget as HTMLInputElement).value)} data-testid="type-in" />
          <button type="submit" class="btn primary">
            {shown ? '次へ' : '答える'}
          </button>
        </form>
      )}
      {verdict && (
        <p class={`verdict v-${verdict}`} role="status" data-testid="verdict">
          {VERDICT_TEXT[verdict]}
          {verdict !== 'exact' && (
            <span class="verdict-ans">
              {' '}
              正解: <Rich text={cur.answerText} />
            </span>
          )}
        </p>
      )}

      {opts.mode === 'choice' && (
        <ol class="choices" data-testid="choices">
          {choices.map((ch, i) => (
            <li key={i}>
              <button type="button" class={`choice ${shown ? (ch.correct ? 'right' : picked === i ? 'wrong' : '') : ''}`} disabled={shown} onClick={() => pick(i)} data-correct={ch.correct ? '1' : undefined}>
                <span class="choice-n" aria-hidden="true">
                  {i + 1}
                </span>
                <Rich text={ch.text} />
                {shown && ch.correct && <span class="sr-only">（正解）</span>}
                {shown && picked === i && !ch.correct && <span class="sr-only">（選んだ答え・まちがい）</span>}
              </button>
            </li>
          ))}
          {choices.length < 2 && <li class="muted small">同じデッキのカードが少ないため、選択肢を作れません。めくって答えを確かめてください。</li>}
        </ol>
      )}

      <div class="study-actions">
        {!shown && opts.mode !== 'type' && (opts.mode !== 'choice' || choices.length < 2) && (
          <button type="button" class="btn primary big" onClick={() => (choices.length < 2 && opts.mode === 'choice' ? setShown(true) : reveal())} data-testid="reveal">
            {opts.mode === 'cloze' ? 'ぜんぶめくる' : '答えを見る'}
          </button>
        )}
        {shown && (
          <div class="ratings" role="group" aria-label="覚えていたか（自己評価）" data-testid="ratings">
            {RATINGS.map((x) => (
              <button type="button" class={`rate ${x.cls} ${suggest === x.r ? 'suggest' : ''}`} key={x.r} data-rate={x.r} onClick={() => rate(x.r)}>
                <span class="rate-label">
                  <span class="rate-key" aria-hidden="true">
                    {x.r}
                  </span>
                  {x.label}
                </span>
                <span class="rate-next">{opts.cram ? '練習' : x.r === 1 ? 'もう一度' : intervalLabel(pv[x.r])}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div class="study-tools">
        <button type="button" class="btn small ghost" onClick={back} disabled={undo.current.length === 0} data-testid="undo">
          ↶ 1 つ戻す
        </button>
        {canSpeak() && (
          <button type="button" class="btn small ghost" onClick={() => speak(shown ? (cur.cloze ? cur.q : cur.a) : cur.q, s.rate)}>
            🔊 読み上げ
          </button>
        )}
        <button type="button" class="btn small ghost" onClick={() => setQueue(null)}>
          やめる
        </button>
      </div>
      <p class="last-result" role="status" aria-live="polite" data-testid="last-result">
        {last}
      </p>
    </div>
  );
}
