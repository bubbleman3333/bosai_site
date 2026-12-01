import { useState } from 'preact/hooks';
import { MAX_DRAFTS, duplicate, emptyResume, mergeDrafts, parseBackup, toBackup } from '../core/store.ts';
import type { Resume, Store } from '../core/types.ts';

const fmt = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** 下書きの一覧（開く・名前・複製・削除）とバックアップ（JSON） */
export function Drafts(p: { store: Store; setStore: (s: Store) => void; open: (id: string) => void; notify: (m: string) => void; wipe: () => void }) {
  const { store } = p;
  const [confirmDel, setConfirmDel] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const setDrafts = (drafts: Resume[], current = store.current) => p.setStore({ ...store, drafts, current: drafts.some((d) => d.id === current) ? current : drafts[0].id });
  const full = store.drafts.length >= MAX_DRAFTS;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(toBackup(store.drafts), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = `rireki-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    p.notify('バックアップを保存しました。個人情報が入っているので、置き場所に気をつけてください。');
  };

  return (
    <div class="drafts" data-testid="drafts">
      <p class="hint">下書きはこの端末のブラウザにだけ保存しています（最大 {MAX_DRAFTS} 件）。応募先ごとに複製して、志望動機などを書き分けられます。</p>
      <ul class="draft-list">
        {store.drafts.map((d) => (
          <li class={`draft${d.id === store.current ? ' cur' : ''}`} key={d.id} data-draft={d.title}>
            <div class="draft-main">
              <label class="sr-only" for={`dt-${d.id}`}>
                下書きの名前
              </label>
              <input id={`dt-${d.id}`} class="draft-title" value={d.title} maxLength={60} onInput={(e) => setDrafts(store.drafts.map((x) => (x.id === d.id ? { ...x, title: e.currentTarget.value } : x)))} />
              <span class="draft-meta">
                {d.name || '（氏名なし）'} ・ {fmt(d.updatedAt)}
                {d.id === store.current && <strong class="badge">編集中</strong>}
              </span>
            </div>
            <div class="draft-btns">
              {d.id !== store.current && (
                <button type="button" class="btn" onClick={() => p.open(d.id)}>
                  開く
                </button>
              )}
              <button
                type="button"
                class="btn ghost"
                disabled={full}
                onClick={() => {
                  const c = duplicate(d);
                  setDrafts([...store.drafts, c], c.id);
                  p.notify(`「${c.title}」を作りました`);
                }}
              >
                複製
              </button>
              {confirmDel === d.id ? (
                <>
                  <button
                    type="button"
                    class="btn danger"
                    onClick={() => {
                      const rest = store.drafts.filter((x) => x.id !== d.id);
                      setDrafts(rest.length ? rest : [emptyResume()]);
                      setConfirmDel('');
                      p.notify('削除しました');
                    }}
                  >
                    削除する
                  </button>
                  <button type="button" class="btn ghost" onClick={() => setConfirmDel('')}>
                    やめる
                  </button>
                </>
              ) : (
                <button type="button" class="btn ghost danger" onClick={() => setConfirmDel(d.id)} aria-label={`「${d.title}」を削除`}>
                  削除
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p class="draft-add">
        <button
          type="button"
          class="btn primary"
          disabled={full}
          data-testid="new-draft"
          onClick={() => {
            const n = emptyResume(`履歴書 ${store.drafts.length + 1}`);
            setDrafts([...store.drafts, n], n.id);
            p.notify('新しい下書きを作りました');
          }}
        >
          ＋ 新しい下書き
        </button>
        {full && <span class="hint">下書きは {MAX_DRAFTS} 件までです。使わないものを削除してください。</span>}
      </p>

      <section class="ed-sec" aria-labelledby="h-backup">
        <h3 id="h-backup">バックアップ（JSON ファイル）</h3>
        <p class="hint">すべての下書き（写真を含む）を 1 つのファイルに保存し、別の端末やブラウザで読み込めます。ファイルには個人情報が入るので、共用のパソコンには残さないでください。</p>
        <p>
          <button type="button" class="btn" onClick={exportJson} data-testid="export-json">
            バックアップを保存
          </button>
          <label class="btn file-btn">
            バックアップを読み込む
            <input
              type="file"
              accept="application/json,.json"
              data-testid="import-json"
              onChange={async (e) => {
                const f = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (!f) return;
                const res = parseBackup(await f.text());
                if ('error' in res) {
                  setImportMsg(res.error);
                  return;
                }
                const m = mergeDrafts(store.drafts, res.drafts);
                setDrafts(m.drafts);
                setImportMsg(`${m.added} 件の下書きを読み込みました${m.skipped ? `（上限のため ${m.skipped} 件は読み込めませんでした）` : ''}。`);
              }}
            />
          </label>
        </p>
        {importMsg && (
          <p class="msg" role="status" data-testid="import-msg">
            {importMsg}
          </p>
        )}
      </section>

      <section class="ed-sec wipe-sec" aria-labelledby="h-wipe">
        <h3 id="h-wipe">共用のパソコンで使ったとき</h3>
        <p>使い終わったら、この端末から下書き・写真・設定をすべて消してください。ダウンロードした PDF・バックアップのファイルも、ダウンロードフォルダーから削除しましょう。</p>
        <button type="button" class="btn danger" onClick={p.wipe} data-testid="wipe-2">
          この端末から消去
        </button>
      </section>
    </div>
  );
}
