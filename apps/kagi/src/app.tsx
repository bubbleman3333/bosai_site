import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { TOOLS, TOOL_LABEL, applyInit, applyTheme, isTool, loadHistory, loadSettings, pushHistory, saveHistory, saveSettings, type HistoryItem, type Settings, type Theme, type Tool } from './lib/storage.ts';
import { copyText, fmtTime, type Ctx } from './components/ui.tsx';
import { IdsTool, PassphraseTool, PasswordTool, PinTool, RandomTool } from './components/Generators.tsx';
import { CheckTool } from './components/Checker.tsx';
import { Base64Tool, FileTool, HashTool, HmacTool } from './components/CryptoTools.tsx';
import { AdSlot } from './components/AdSlot.tsx';

const VIEWS: Record<Tool, (p: { ctx: Ctx }) => preact.JSX.Element> = {
  password: PasswordTool,
  passphrase: PassphraseTool,
  pin: PinTool,
  check: CheckTool,
  ids: IdsTool,
  random: RandomTool,
  hash: HashTool,
  file: FileTool,
  hmac: HmacTool,
  base64: Base64Tool,
};

/** 最初に開くツール（?t= ＞ ランディングの指定 ＞ 前回のツール） */
function firstTool(page: string, pageTool: string, last: Tool): Tool {
  const q = new URLSearchParams(location.search).get('t');
  if (isTool(q)) return q;
  if (page !== 'top' && isTool(pageTool)) return pageTool;
  return last;
}

function Dialog(p: { open: boolean; onClose: () => void; title: string; id: string; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.open && !d.open) d.showModal();
    if (!p.open && d.open) d.close();
  }, [p.open]);
  return (
    <dialog ref={ref} class={`dlg${p.wide ? ' wide' : ''}`} aria-labelledby={`${p.id}-h`} onClose={p.onClose} onCancel={p.onClose}>
      <div class="dlg-head">
        <h2 id={`${p.id}-h`}>{p.title}</h2>
        <button type="button" class="btn small" onClick={p.onClose}>
          閉じる
        </button>
      </div>
      {p.open && p.children}
    </dialog>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Alt + N', 'もう一度作る（生成のツール）'],
  ['Alt + C', 'いちばん上の結果をコピー'],
  ['Alt + 1〜9・0', 'ツールを切りかえる（1: パスワード … 0: Base64）'],
  ['← →', 'ツールのタブの移動（タブにいるとき）'],
  ['?', 'この一覧を出す'],
  ['Esc', 'ダイアログを閉じる'],
];

export function App(props: { page: string; pageTool: string; init: string }) {
  const [tool, setTool] = useState<Tool>(() => firstTool(props.page, props.pageTool, loadSettings().tool));
  // ランディングの指定（例: Wi-Fi の条件）は最初の描画から反映する（あとから変わると見た目がずれる）
  const [s, setS] = useState<Settings>(() => (tool === props.pageTool && props.page !== 'top' ? applyInit(loadSettings(), tool, props.init) : loadSettings()));
  const [history, setHistory] = useState<HistoryItem[]>(() => (s.history ? loadHistory() : []));
  const [toastMsg, setToastMsg] = useState<{ m: string; k: number } | null>(null);
  const [dialog, setDialog] = useState<'help' | 'card' | null>(null);
  const [cardItems, setCardItems] = useState<string[]>([]);
  const primary = useRef<(() => void) | null>(null);
  const clipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabRefs = useRef<Partial<Record<Tool, HTMLButtonElement | null>>>({});

  const toast = useCallback((m: string) => setToastMsg({ m, k: Date.now() }), []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const latest = useRef({ ...s, tool });
  latest.current = { ...s, tool };
  useEffect(() => {
    const t = setTimeout(() => saveSettings(latest.current), 200);
    return () => clearTimeout(t);
  }, [s, tool]);
  // 閉じる・再読み込みの直前にも保存（待ち時間の間に閉じても設定が残るように）
  useEffect(() => {
    const flush = () => saveSettings(latest.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  useEffect(() => applyTheme(s.theme), [s.theme]);

  const set = useCallback((patch: Partial<Settings>) => setS((cur) => ({ ...cur, ...patch })), []);

  const copy = useCallback(
    (text: string, what = '') => {
      void copyText(text).then((ok) => {
        if (!ok) {
          toast('コピーできませんでした。文字を選んでコピーしてください。');
          return;
        }
        if (clipTimer.current) clearTimeout(clipTimer.current);
        if (s.clipClear > 0) {
          clipTimer.current = setTimeout(() => {
            void navigator.clipboard?.writeText('').catch(() => {});
            toast('クリップボードを消しました');
          }, s.clipClear * 1000);
          toast(`${what}をコピーしました。${s.clipClear} 秒後にクリップボードを消します`);
        } else toast(`${what}をコピーしました`);
      });
    },
    [s.clipClear, toast],
  );

  const record = useCallback(
    (items: string[], kind: string) => {
      if (!s.history) return;
      setHistory((h) => {
        const next = pushHistory(h, items, kind, Date.now());
        saveHistory(next);
        return next;
      });
    },
    [s.history],
  );

  const setHistoryOn = (on: boolean) => {
    set({ history: on });
    // 履歴のオン・オフはすぐに保存する（直後に閉じても設定と履歴の扱いが食い違わないように）
    saveSettings({ ...latest.current, history: on });
    if (!on) {
      setHistory([]);
      saveHistory([]);
      toast('履歴をオフにして、保存していた履歴を消しました');
    } else toast('履歴をオンにしました。コピーしたものをこの端末だけに保存します');
  };

  const ctx: Ctx = {
    s,
    set,
    toast,
    copy,
    record,
    bindPrimary: (fn) => (primary.current = fn),
    openCard: (items) => {
      setCardItems(items.slice(0, 12));
      setDialog('card');
    },
    init: tool === props.pageTool ? props.init : '',
  };

  const choose = (t: Tool, focus = false) => {
    setTool(t);
    if (focus) tabRefs.current[t]?.focus();
  };

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.code;
        if (k === 'KeyN' && primary.current) {
          e.preventDefault();
          primary.current();
          return;
        }
        if (k === 'KeyC') {
          const first = document.querySelector<HTMLElement>('.tool [data-testid=result]');
          const v = first?.dataset.value;
          if (v) {
            e.preventDefault();
            copy(v, '');
          }
          return;
        }
        const m = /^Digit(\d)$/.exec(k);
        if (m) {
          e.preventDefault();
          const i = m[1] === '0' ? 9 : Number(m[1]) - 1;
          if (TOOLS[i]) choose(TOOLS[i], true);
          return;
        }
      }
      if (!typing && e.key === '?') {
        e.preventDefault();
        setDialog('help');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copy]);

  const onTabKey = (e: KeyboardEvent) => {
    const i = TOOLS.indexOf(tool);
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % TOOLS.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + TOOLS.length) % TOOLS.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = TOOLS.length - 1;
    if (n >= 0) {
      e.preventDefault();
      choose(TOOLS[n], true);
    }
  };

  const printCard = () => {
    document.body.classList.add('printing-card');
    const done = () => {
      document.body.classList.remove('printing-card');
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1000);
  };

  const View = VIEWS[tool];
  return (
    <div class="kagi">
      <div class="toolbar">
        <p class="offline-note">
          <span class="dot" aria-hidden="true" />
          外部への通信なし・この端末の中だけで計算
        </p>
        <div class="toolbar-right">
          <label class="mini-select">
            <span>表示</span>
            <select aria-label="表示（ダークモード）" value={s.theme} onChange={(e) => set({ theme: e.currentTarget.value as Theme })}>
              <option value="auto">自動</option>
              <option value="light">ライト</option>
              <option value="dark">ダーク</option>
            </select>
          </label>
          <button type="button" class="btn small" onClick={() => setDialog('help')} aria-keyshortcuts="?">
            キー操作
          </button>
        </div>
      </div>

      <div class="tabs" role="tablist" aria-label="ツール" onKeyDown={onTabKey}>
        {TOOLS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              tabRefs.current[t] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tool === t}
            aria-controls="panel"
            tabIndex={tool === t ? 0 : -1}
            class={`tab t-${t}`}
            onClick={() => choose(t)}
            aria-keyshortcuts={`Alt+${(i + 1) % 10}`}
          >
            {TOOL_LABEL[t]}
          </button>
        ))}
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tool}`}>
        <View key={tool} ctx={ctx} />
      </div>

      <AdSlot />

      <section class="card prefs" aria-labelledby="prefs-h">
        <h2 id="prefs-h" class="card-h">コピーと履歴の設定</h2>
        <div class="field">
          <label for="clip-clear">コピーしたあと、クリップボードを消す</label>
          <select id="clip-clear" value={s.clipClear} onChange={(e) => set({ clipClear: Number(e.currentTarget.value) })}>
            <option value={0}>消さない</option>
            <option value={15}>15 秒後に消す</option>
            <option value={30}>30 秒後に消す</option>
            <option value={60}>1 分後に消す</option>
            <option value={120}>2 分後に消す</option>
          </select>
          <small class="hint">ほかのアプリに貼りつけたあとの消し忘れを防ぎます（このページを開いている間だけ動きます）。</small>
        </div>
        <label class="check">
          <input type="checkbox" checked={s.history} onChange={(e) => setHistoryOn(e.currentTarget.checked)} />
          <span>
            生成履歴を保存する（既定はオフ）
            <small class="hint">オンにすると、コピーしたパスワード・パスフレーズ・PIN を最大 100 件、この端末のブラウザの中だけに保存します。共用のパソコンではオンにしないでください。</small>
          </span>
        </label>
        {s.history && (
          <details class="history" open={history.length > 0 && history.length < 6}>
            <summary>生成履歴（{history.length} 件）</summary>
            {history.length ? (
              <>
                <ol class="results mono">
                  {history.map((h, i) => (
                    <li key={i + h.v}>
                      <span class="rv">
                        <small class="h-meta">
                          {h.kind}・{fmtTime(h.at).slice(0, 16)}
                        </small>
                        {s.mask ? '•'.repeat(Math.min(24, h.v.length)) : h.v}
                      </span>
                      <button type="button" class="btn-copy" aria-label={`履歴の ${i + 1} 件目をコピー`} onClick={() => copy(h.v, h.kind)}>
                        コピー
                      </button>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  class="btn danger"
                  onClick={() => {
                    setHistory([]);
                    saveHistory([]);
                    toast('履歴をすべて消しました');
                  }}
                >
                  履歴をすべて消す
                </button>
              </>
            ) : (
              <p class="hint">まだありません。結果の「コピー」を押すとここに残ります。</p>
            )}
          </details>
        )}
      </section>

      <Dialog id="help" open={dialog === 'help'} onClose={() => setDialog(null)} title="キーボード操作">
        <dl class="keys">
          {SHORTCUTS.map(([k, d]) => (
            <div key={k}>
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
      </Dialog>

      <Dialog id="card" open={dialog === 'card'} onClose={() => setDialog(null)} title="印刷用のパスワードカード" wide>
        <p class="hint">サイト名やメモは印刷する紙に書くための欄です（ここに入れた文字は保存しません）。印刷したら、人目にふれない場所に保管してください。</p>
        <div class="print-card" id="print-card">
          <p class="pc-title">パスワードカード</p>
          <table>
            <thead>
              <tr>
                <th scope="col">サイト・サービス名</th>
                <th scope="col">ID・メモ</th>
                <th scope="col">パスワード</th>
              </tr>
            </thead>
            <tbody>
              {cardItems.map((v, i) => (
                <tr key={i}>
                  <td>
                    <input type="text" aria-label={`${i + 1} 行目のサイト名`} autocomplete="off" />
                  </td>
                  <td>
                    <input type="text" aria-label={`${i + 1} 行目のメモ`} autocomplete="off" />
                  </td>
                  <td class="pc-pw">
                    <code>{v}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="pc-foot">紛らわしい文字に注意: 0（ゼロ）と O（オー）、1（いち）と l（エル）と I（アイ）。作成: {fmtTime(Date.now()).slice(0, 10)}</p>
        </div>
        <div class="actions">
          <button type="button" class="btn primary" onClick={printCard}>
            印刷する
          </button>
        </div>
      </Dialog>

      <div class="toast-area" role="status" aria-live="polite">
        {toastMsg && (
          <p class="toast" key={toastMsg.k}>
            {toastMsg.m}
          </p>
        )}
      </div>
    </div>
  );
}
