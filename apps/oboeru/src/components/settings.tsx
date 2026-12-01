import { useEffect, useState } from 'preact/hooks';
import { backupJson, emptyData, readBackup, sizeOf } from '../core/store.ts';
import type { Settings, Strictness } from '../core/types.ts';
import { canSpeak, speak } from '../speech.ts';
import { useApp } from './ctx.ts';
import { Section, download, readTextFile } from './ui.tsx';

function NumField(props: { id: string; label: string; value: number; min: number; max: number; onChange: (n: number) => void; hint?: string }) {
  return (
    <div class="field">
      <label for={props.id}>{props.label}</label>
      <input
        id={props.id}
        type="number"
        inputMode="numeric"
        min={props.min}
        max={props.max}
        value={props.value}
        aria-describedby={props.hint ? `${props.id}-hint` : undefined}
        onChange={(e) => {
          const n = Math.round(Number((e.currentTarget as HTMLInputElement).value));
          if (Number.isFinite(n)) props.onChange(Math.min(props.max, Math.max(props.min, n)));
        }}
      />
      {props.hint && (
        <p class="hint" id={`${props.id}-hint`}>
          {props.hint}
        </p>
      )}
    </div>
  );
}

export function SettingsView() {
  const ctx = useApp();
  const { data, update, toast } = ctx;
  const s = data.settings;
  const set = (p: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...p } }));
  const [msg, setMsg] = useState('');
  const kb = Math.round(sizeOf(data) / 1024);

  useEffect(() => {
    if (ctx.section) requestAnimationFrame(() => document.getElementById(ctx.section)?.scrollIntoView({ block: 'start' }));
  }, []);

  return (
    <div class="stack">
      <Section id="limits" title="1 日の量と目標">
        <div class="grid3">
          <NumField id="set-new" label="新しいカード（1 日の上限）" value={s.newPerDay} min={0} max={999} onChange={(n) => set({ newPerDay: n })} hint="はじめは 10〜20 枚がおすすめ" />
          <NumField id="set-review" label="復習（1 日の上限）" value={s.reviewPerDay} min={1} max={9999} onChange={(n) => set({ reviewPerDay: n })} hint="たまったときの区切り" />
          <NumField id="set-goal" label="今日の目標（回答数）" value={s.goal} min={1} max={9999} onChange={(n) => set({ goal: n })} />
        </div>
      </Section>

      <Section id="answer" title="入力の判定">
        <div class="chips" role="radiogroup" aria-label="入力の判定の強さ">
          {(
            [
              ['loose', 'ゆるめ', '長音・小さい字・濁点のちがいも許す'],
              ['normal', 'ふつう', '全角半角・大文字小文字・カタカナとひらがな・句読点を許す。1 文字ちがいは「おしい」'],
              ['strict', 'きびしい', '全角半角と前後の空白だけ許す'],
            ] as [Strictness, string, string][]
          ).map(([k, l, d]) => (
            <button type="button" role="radio" aria-checked={s.strict === k} class={`chip ${s.strict === k ? 'on' : ''}`} key={k} onClick={() => set({ strict: k })} title={d}>
              {l}
            </button>
          ))}
        </div>
        <p class="muted small">
          {s.strict === 'loose' ? 'ゆるめ: 長音・小さい字・濁点のちがいも許します。' : s.strict === 'strict' ? 'きびしい: 大文字小文字も区別します。' : 'ふつう: 全角半角・大文字小文字・カタカナとひらがな・句読点を気にしません。1 文字ちがいは「おしい」。'}
        </p>
      </Section>

      <Section id="speech" title="読み上げ">
        {canSpeak() ? (
          <>
            <label class="check">
              <input type="checkbox" checked={s.autoSpeak} onChange={(e) => set({ autoSpeak: (e.currentTarget as HTMLInputElement).checked })} />
              カードを出したとき・めくったときに自動で読み上げる
            </label>
            <div class="field">
              <label for="set-rate">速さ（{s.rate.toFixed(1)} 倍）</label>
              <input id="set-rate" type="range" min={0.5} max={2} step={0.1} value={s.rate} onInput={(e) => set({ rate: Number((e.currentTarget as HTMLInputElement).value) })} />
            </div>
            <div class="row-btns">
              <button type="button" class="btn small" onClick={() => speak('apple', s.rate)}>
                英語を試す
              </button>
              <button type="button" class="btn small" onClick={() => speak('急がば回れ', s.rate)}>
                日本語を試す
              </button>
            </div>
            <p class="muted small">端末の音声を使います。文字は外部に送りません。</p>
          </>
        ) : (
          <p class="muted">このブラウザは読み上げに対応していません。</p>
        )}
      </Section>

      <Section id="look" title="表示">
        <div class="chips" role="radiogroup" aria-label="テーマ">
          {(
            [
              ['auto', '端末に合わせる'],
              ['light', 'ライト'],
              ['dark', 'ダーク'],
            ] as const
          ).map(([k, l]) => (
            <button type="button" role="radio" aria-checked={s.theme === k} class={`chip ${s.theme === k ? 'on' : ''}`} key={k} data-theme-btn={k} onClick={() => set({ theme: k })}>
              {l}
            </button>
          ))}
        </div>
      </Section>

      <Section id="data" title="データ（バックアップ）" desc={`カードと記録はこの端末のブラウザにだけ保存しています（約 ${kb.toLocaleString('ja-JP')} KB）。機種変更やブラウザのデータ削除に備えて、ときどき書き出してください。`}>
        <div class="row-btns">
          <button
            type="button"
            class="btn primary"
            data-testid="backup"
            onClick={() => {
              download(`oboeru-backup-${ctx.today}.json`, backupJson(data), 'application/json');
              toast('バックアップを書き出しました');
            }}
          >
            バックアップを書き出す
          </button>
          <label class="btn file-btn">
            復元する
            <input
              type="file"
              accept=".json,application/json"
              class="sr-only"
              data-testid="restore"
              onChange={async (e) => {
                const el = e.currentTarget as HTMLInputElement;
                const f = el.files?.[0];
                if (!f) return;
                const d = readBackup(await readTextFile(f));
                el.value = '';
                if (!d) {
                  setMsg('Oboeru のバックアップのファイルではないようです。');
                  return;
                }
                if (data.cards.length && !confirm(`いまのデータ（${data.cards.length} 枚）を、バックアップ（${d.cards.length} 枚）で置きかえます。よろしいですか？`)) return;
                update(() => d);
                setMsg('');
                toast(`復元しました（デッキ ${d.decks.length}・カード ${d.cards.length} 枚）`);
              }}
            />
          </label>
        </div>
        {msg && (
          <p class="error" role="alert">
            {msg}
          </p>
        )}
        {kb > 3500 && <p class="warn">保存の容量が残り少なくなっています（ブラウザの上限は多くの場合 5MB 程度）。画像の多いカードを減らすか、バックアップを書き出してから整理してください。</p>}
        <details class="danger-zone">
          <summary>この端末のデータをすべて消す</summary>
          <p>デッキ・カード・記録・設定をすべて消します。元に戻せません。</p>
          <button
            type="button"
            class="btn danger"
            onClick={() => {
              if (!confirm('この端末の Oboeru のデータをすべて消します。よろしいですか？')) return;
              update(() => emptyData());
              toast('すべて消しました');
            }}
          >
            すべて消す
          </button>
        </details>
      </Section>
    </div>
  );
}
