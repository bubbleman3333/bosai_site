import { useState } from 'preact/hooks';
import { favLabel, toCsv, VIEW_NAMES, type HistoryItem, type Settings, type Theme } from '../core/state.ts';
import { TATAMI, categoryById } from '../core/units.ts';
import { DigitsSelect } from './convert.tsx';
import type { Ctx } from './ctx.ts';
import { Seg, download } from './ui.tsx';

const time = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function HistoryView(props: { ctx: Ctx; history: HistoryItem[]; setHistory: (l: HistoryItem[]) => void; restore: (h: HistoryItem) => void }) {
  const { ctx, history } = props;
  const [filter, setFilter] = useState('');
  const shown = history.filter((h) => !filter.trim() || h.text.includes(filter.trim()));
  return (
    <div class="records">
      <section aria-labelledby="favs-h">
        <h2 id="favs-h">お気に入りの換算</h2>
        {ctx.favs.length === 0 ? (
          <p class="muted">「単位換算」で ☆ を押すと、ここと換算画面の上に並びます。</p>
        ) : (
          <ul class="fav-list">
            {ctx.favs.map((f) => (
              <li key={`${f.c}-${f.f}-${f.t}`}>
                <button
                  type="button"
                  class="chip"
                  onClick={() => {
                    ctx.patch('conv', { c: f.c, f: f.f, t: f.t, side: 'a' });
                    ctx.go('convert');
                  }}
                >
                  {favLabel(f)} <small>{categoryById(f.c)!.name}</small>
                </button>
                <button type="button" class="mini" aria-label={`外す（${favLabel(f)} をお気に入りから）`} onClick={() => ctx.toggleFav(f)}>
                  外す
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="hist-h">
        <h2 id="hist-h">履歴（{history.length} 件）</h2>
        <p class="muted small">換算した内容は自動でこの端末に残ります（最大 100 件）。押すとその換算に戻ります。</p>
        {history.length > 0 && (
          <div class="hist-tools">
            <p class="field">
              <label for="hist-filter">しぼりこみ</label>
              <input id="hist-filter" type="search" value={filter} onInput={(e) => setFilter((e.currentTarget as HTMLInputElement).value)} placeholder="例: 坪" />
            </p>
            <div class="card-actions">
              <button type="button" class="btn ghost" onClick={() => download('hakaru-history.csv', toCsv([['日時', '画面', '内容'], ...history.map((h) => [time(h.at), VIEW_NAMES[h.view], h.text])]))}>
                CSV を保存
              </button>
              <button
                type="button"
                class="btn ghost danger"
                onClick={() => {
                  if (confirm('履歴をすべて消しますか？')) {
                    props.setHistory([]);
                    ctx.toast('履歴を消しました');
                  }
                }}
              >
                すべて消す
              </button>
            </div>
          </div>
        )}
        <ul class="hist-list" data-testid="history">
          {shown.map((h) => (
            <li key={h.id}>
              <button type="button" class="hist-item" onClick={() => props.restore(h)}>
                <span class="hist-text">{h.text}</span>
                <span class="hist-meta">
                  {VIEW_NAMES[h.view]}・<time dateTime={new Date(h.at).toISOString()}>{time(h.at)}</time>
                </span>
              </button>
              <button type="button" class="mini" aria-label={`消す（「${h.text}」を履歴から）`} onClick={() => props.setHistory(history.filter((x) => x.id !== h.id))}>
                消す
              </button>
            </li>
          ))}
        </ul>
        {history.length > 0 && shown.length === 0 && <p class="muted">見つかりませんでした。</p>}
      </section>
    </div>
  );
}

export function SettingsView(props: { ctx: Ctx; theme: Theme; setTheme: (t: Theme) => void; clearAll: () => void }) {
  const { ctx } = props;
  const set = (p: Partial<Settings>) => ctx.setSettings({ ...ctx.settings, ...p });
  return (
    <div class="settings">
      <section aria-labelledby="disp-h">
        <h2 id="disp-h">表示</h2>
        <DigitsSelect ctx={ctx} id="digits" />
        <p class="check">
          <label>
            <input type="checkbox" checked={ctx.settings.group} onChange={(e) => set({ group: (e.currentTarget as HTMLInputElement).checked })} /> 3 桁ごとにカンマを入れる（1,234,567）
          </label>
        </p>
        <Seg
          name="theme"
          legend="画面の明るさ"
          value={props.theme}
          options={[
            { id: 'system', name: '端末に合わせる' },
            { id: 'light', name: 'ライト' },
            { id: 'dark', name: 'ダーク' },
          ] as const}
          onChange={props.setTheme}
        />
        <p class="field">
          <label for="tatami-default">畳の種類（不動産タブの初期値）</label>
          <select
            id="tatami-default"
            value={ctx.settings.tatami}
            onChange={(e) => {
              const v = (e.currentTarget as HTMLSelectElement).value;
              set({ tatami: v });
              ctx.patch('estate', { jt: v });
            }}
          >
            {TATAMI.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </p>
      </section>
      <section aria-labelledby="kbd-h">
        <h2 id="kbd-h">キーボード操作</h2>
        <KeyList />
      </section>
      <section aria-labelledby="data-h">
        <h2 id="data-h">データ</h2>
        <p class="muted small">履歴・お気に入り・設定・最後の入力は、この端末のブラウザにだけ保存されています（外部には送信しません）。</p>
        <button
          type="button"
          class="btn ghost danger"
          onClick={() => {
            if (confirm('履歴・お気に入り・設定をすべて消しますか？')) props.clearAll();
          }}
        >
          すべてのデータを消す
        </button>
      </section>
    </div>
  );
}

export const KEY_LIST: [string, string][] = [
  ['/', '入力欄へ移動'],
  ['Alt + 1〜7', 'タブを切り替え'],
  ['← →', 'タブの上でとなりのタブへ'],
  ['S', '左右の単位を入れかえ（単位換算）'],
  ['F', 'お気に入りに追加・外す（単位換算）'],
  ['D', 'ダークモードの切り替え'],
  ['?', 'この一覧を表示'],
  ['Esc', '一覧を閉じる'],
];

export function KeyList() {
  return (
    <dl class="keys">
      {KEY_LIST.map(([k, v]) => (
        <div key={k}>
          <dt>
            <kbd>{k}</kbd>
          </dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
