import { progress } from '../core/build.ts';
import { mdw } from '../core/dates.ts';
import type { List, MyTemplate, Store, Theme } from '../core/types.ts';
import { tplById } from '../data/templates.ts';
import { ProgressBar } from './ui.tsx';

const dateText = (t: number) => (t ? new Date(t).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' }) : '');

export function MineView(props: {
  store: Store;
  onOpen: (l: List) => void;
  onDup: (l: List) => void;
  onDelete: (l: List) => void;
  onUseTpl: (m: MyTemplate) => void;
  onDeleteTpl: (m: MyTemplate) => void;
  onForget: (f: Store['forgot'][number]) => void;
  onTheme: (t: Theme) => void;
  onClearAll: () => void;
}) {
  const { store } = props;
  const lists = [...store.lists].sort((a, b) => b.updated - a.updated);
  return (
    <div class="mine">
      <section class="card" aria-labelledby="lists-h" id="lists">
        <h2 id="lists-h" class="card-h">リスト（{lists.length}）</h2>
        {lists.length === 0 ? (
          <p class="muted">まだリストはありません。「つくる」からテンプレートを選んで始めましょう。</p>
        ) : (
          <ul class="list-cards" data-testid="lists">
            {lists.map((l) => {
              const p = progress(l.items);
              const t = tplById(l.tpl);
              return (
                <li key={l.id} class={`list-card ${l.id === store.current ? 'current' : ''}`}>
                  <button type="button" class="list-open" onClick={() => props.onOpen(l)}>
                    <span class="lc-title">
                      {t?.emoji ?? '📝'} {l.title}
                    </span>
                    <span class="lc-meta">
                      {p.done}/{p.total} チェック{l.date ? `・${mdw(l.date)}` : ''}・{dateText(l.updated)} 更新
                    </span>
                  </button>
                  <ProgressBar done={p.done} total={p.total} label={`${l.title}の進み具合`} small />
                  <div class="lc-actions">
                    <button type="button" class="link-btn" onClick={() => props.onDup(l)} aria-label={`${l.title}を複製`}>
                      複製
                    </button>
                    <button type="button" class="link-btn danger" onClick={() => props.onDelete(l)} aria-label={`${l.title}を削除`}>
                      削除
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section class="card" aria-labelledby="mytpl-h" id="mytpl">
        <h2 id="mytpl-h" class="card-h">自分のテンプレート（{store.myTemplates.length}）</h2>
        {store.myTemplates.length === 0 ? (
          <p class="muted">リストの「自分のテンプレートに保存」で、いつもの持ち物を保存できます。</p>
        ) : (
          <ul class="simple-list" data-testid="my-templates">
            {store.myTemplates.map((m) => (
              <li key={m.id}>
                <span>
                  ⭐ {m.name}
                  <span class="muted small">（{m.items.length} 項目）</span>
                </span>
                <span class="lc-actions">
                  <button type="button" class="btn small-btn primary" onClick={() => props.onUseTpl(m)} aria-label={`${m.name}で新しいリストを作る`}>
                    使う
                  </button>
                  <button type="button" class="link-btn danger" onClick={() => props.onDeleteTpl(m)} aria-label={`${m.name}を削除`}>
                    削除
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="card" aria-labelledby="forgot-h" id="forgot">
        <h2 id="forgot-h" class="card-h">毎回忘れる物（{store.forgot.length}）</h2>
        <p class="muted small">リストで ☆ を押した物です。次に同じテンプレートで作ると、★ つきで最初から入ります。</p>
        {store.forgot.length > 0 && (
          <ul class="simple-list" data-testid="forgot">
            {store.forgot.map((f) => (
              <li key={`${f.tpl}-${f.name}`}>
                <span>
                  ★ {f.name}
                  <span class="muted small">（{tplById(f.tpl)?.short ?? f.tpl}）</span>
                </span>
                <button type="button" class="link-btn" onClick={() => props.onForget(f)} aria-label={`${f.name}の印を外す`}>
                  外す
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="card" aria-labelledby="set-h" id="settings">
        <h2 id="set-h" class="card-h">設定</h2>
        <fieldset class="chips">
          <legend>画面の色</legend>
          {(
            [
              ['auto', '端末に合わせる'],
              ['light', 'ライト'],
              ['dark', 'ダーク'],
            ] as [Theme, string][]
          ).map(([v, l]) => (
            <label key={v} class="chip">
              <input type="radio" name="theme" value={v} checked={store.settings.theme === v} onChange={() => props.onTheme(v)} />
              <span>{l}</span>
            </label>
          ))}
        </fieldset>
        <p class="muted small">リスト・テンプレート・印は、この端末のブラウザの中だけに保存しています。外部には送信しません。</p>
        <button type="button" class="btn danger" onClick={props.onClearAll}>
          この端末のデータをすべて消す
        </button>
      </section>
    </div>
  );
}
