import { useRef, useState } from 'preact/hooks';
import { backupJson, emptyStore, restoreJson } from '../core/store.ts';
import type { Theme } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { Modal, Seg, download } from './ui.tsx';

export function MoreView() {
  const { store, set, notify, appsRoot, today } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const onFile = async (e: Event) => {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    (e.currentTarget as HTMLInputElement).value = '';
    if (!f) return;
    const s = restoreJson(await f.text());
    if (!s) {
      notify('読みこめませんでした。Kondate で書き出したバックアップ（.json）を選んでください');
      return;
    }
    const prev = store;
    set(() => s);
    notify('バックアップから復元しました', () => set(() => prev));
  };
  return (
    <section aria-labelledby="more-h" class="panel">
      <h2 id="more-h" class="panel-h">
        設定・バックアップ
      </h2>
      <h3 class="small-h">画面の色</h3>
      <Seg<Theme>
        label="画面の色"
        value={store.settings.theme}
        options={[
          { id: 'auto', label: '自動' },
          { id: 'light', label: 'ライト' },
          { id: 'dark', label: 'ダーク' },
        ]}
        onChange={(t) => set((s) => ({ ...s, settings: { ...s.settings, theme: t } }))}
        testid="theme"
      />
      <p class="note small">ダークは画面だけです。印刷はいつも白い紙に黒い文字で出ます。</p>
      <h3 class="small-h">バックアップ</h3>
      <p>献立・自分のレシピ・買い物リスト・冷蔵庫の在庫は、この端末のブラウザの中だけに保存しています。機種変更やブラウザのデータ削除に備えて、ときどき書き出してください。</p>
      <div class="actions">
        <button type="button" class="btn primary" data-testid="backup" onClick={() => download(`kondate-backup-${today}.json`, backupJson(store, new Date()), 'application/json')}>
          バックアップを書き出す（JSON）
        </button>
        <button type="button" class="btn" onClick={() => file.current?.click()}>
          バックアップから復元
        </button>
        <input ref={file} type="file" accept="application/json,.json" class="visually-hidden" data-testid="restore" aria-label="バックアップのファイルを選ぶ" tabIndex={-1} onChange={onFile} />
      </div>
      <h3 class="small-h">便利なリンク</h3>
      <ul class="links">
        <li>
          <a href={`${appsRoot}tokei/`}>タイマー・ストップウォッチ（Tokei）</a>: 煮こみ・ゆで時間を計る
        </li>
        <li>
          <a href={`${appsRoot}hakaru/`}>単位・サイズの換算（Hakaru）</a>: 長さ・重さ・温度などの換算
        </li>
        <li>
          <a href={`${appsRoot}kakeibo/`}>家計簿（Kakeibo）</a>: 食費の記録に
        </li>
      </ul>
      <h3 class="small-h">データを消す</h3>
      <button type="button" class="btn danger" onClick={() => setConfirm(true)}>
        すべてのデータを消す
      </button>
      {confirm && (
        <Modal title="すべてのデータを消しますか？" onClose={() => setConfirm(false)}>
          <p>献立・自分のレシピ・買い物リスト・在庫・設定を、この端末から消します。元に戻せないので、必要ならバックアップを書き出してから消してください。</p>
          <div class="actions">
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                set(() => emptyStore());
                setConfirm(false);
                notify('すべてのデータを消しました');
              }}
            >
              消す
            </button>
            <button type="button" class="btn" data-autofocus onClick={() => setConfirm(false)}>
              やめる
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
