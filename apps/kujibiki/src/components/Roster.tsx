import { useMemo, useState } from 'preact/hooks';
import { parseRoster, SAMPLE_ROSTER } from '../lib/roster.ts';
import { loadRosters, saveRosters, upsertRoster, type SavedRoster } from '../lib/storage.ts';

/**
 * 名簿の入力（全ツール共通）。貼り付け・CSV ファイルの読み込み・サンプル・保存した名簿の呼び出し。
 * 列: 名前, グループ, 経験, 口数（2 列目以降は任意）
 */
export function RosterEditor(p: { text: string; onChange: (t: string) => void; toast: (m: string) => void; columns?: string; idPrefix?: string }) {
  const id = p.idPrefix ?? 'roster';
  const parsed = useMemo(() => parseRoster(p.text), [p.text]);
  const [saved, setSaved] = useState<SavedRoster[]>(() => loadRosters());
  const [pick, setPick] = useState('');
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);

  const save = () => {
    const name = saveName.trim();
    if (!name) {
      p.toast('名簿の名前を入れてください');
      return;
    }
    const next = upsertRoster(saved, name, p.text, Date.now());
    setSaved(next);
    saveRosters(next);
    setSaving(false);
    setSaveName('');
    setPick(name);
    p.toast(`名簿「${name}」を保存しました`);
  };

  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (f.size > 1_000_000) {
      p.toast('ファイルが大きすぎます（1MB まで）');
      return;
    }
    const buf = await f.arrayBuffer();
    // Excel の CSV（Shift_JIS）にも対応
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) {
      try {
        text = new TextDecoder('shift_jis').decode(buf);
      } catch {
        /* そのまま */
      }
    }
    p.onChange(text.replace(/^﻿/, ''));
    p.toast(`「${f.name}」を読み込みました`);
  };

  return (
    <div class="roster">
      <div class="field">
        <div class="label-row">
          <label for={`${id}-text`}>名簿（1 行に 1 人）</label>
          <span class="count" aria-live="polite">
            {parsed.members.length} 人
          </span>
        </div>
        <textarea
          id={`${id}-text`}
          rows={7}
          value={p.text}
          spellcheck={false}
          placeholder={'佐藤\n鈴木\n高橋\n（Excel から貼り付けも OK）'}
          aria-describedby={`${id}-help`}
          onInput={(e) => p.onChange((e.currentTarget as HTMLTextAreaElement).value)}
        />
        <p class="hint" id={`${id}-help`}>
          {p.columns ?? 'Excel・スプレッドシートからの貼り付け（タブ区切り）や CSV にも対応。'}
        </p>
        {parsed.duplicates.length > 0 && (
          <p class="warn" role="status">
            同じ名前が {parsed.duplicates.length} 件あります（{parsed.duplicates.slice(0, 3).join('、')}）。2 人目以降に (2) などをつけて区別しています。
          </p>
        )}
      </div>
      <div class="roster-actions">
        <button type="button" class="btn btn-sm" onClick={() => p.onChange(SAMPLE_ROSTER)}>
          サンプルを入れる
        </button>
        <label class="btn btn-sm file-btn">
          CSV を読み込む
          <input type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" class="sr-only" onChange={onFile} />
        </label>
        <button type="button" class="btn btn-sm" disabled={!p.text.trim()} onClick={() => setSaving((v) => !v)} aria-expanded={saving}>
          名簿を保存
        </button>
        <button
          type="button"
          class="btn btn-sm"
          disabled={!p.text}
          onClick={() => {
            p.onChange('');
            p.toast('名簿を消しました');
          }}
        >
          名簿を消す
        </button>
      </div>
      {saving && (
        <div class="inline-form">
          <label for={`${id}-save-name`}>保存する名前</label>
          <input id={`${id}-save-name`} type="text" value={saveName} maxLength={40} placeholder="例: 3年1組" onInput={(e) => setSaveName((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
          <button type="button" class="btn btn-primary btn-sm" onClick={save}>
            保存する
          </button>
        </div>
      )}
      {saved.length > 0 && (
        <div class="inline-form">
          <label for={`${id}-saved`}>保存した名簿</label>
          <select id={`${id}-saved`} value={pick} onChange={(e) => setPick((e.currentTarget as HTMLSelectElement).value)}>
            <option value="">選んでください</option>
            {saved.map((r) => (
              <option key={r.name} value={r.name}>
                {r.name}（{parseRoster(r.text).members.length} 人）
              </option>
            ))}
          </select>
          <button
            type="button"
            class="btn btn-sm"
            disabled={!pick}
            onClick={() => {
              const r = saved.find((x) => x.name === pick);
              if (r) {
                p.onChange(r.text);
                p.toast(`名簿「${r.name}」を読み込みました`);
              }
            }}
          >
            読み込む
          </button>
          <button
            type="button"
            class="btn btn-sm btn-ghost"
            disabled={!pick}
            onClick={() => {
              const next = saved.filter((x) => x.name !== pick);
              setSaved(next);
              saveRosters(next);
              p.toast(`名簿「${pick}」を削除しました`);
              setPick('');
            }}
          >
            削除
          </button>
        </div>
      )}
    </div>
  );
}
