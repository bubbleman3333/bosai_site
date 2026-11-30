import { useState } from 'preact/hooks';
import { MAX_SIGN_DOCS, newId, type SignDoc } from '../lib/signDoc';
import type { StateProps } from '../lib/appTypes';
import type { ImposeMode, PerSheet } from '../lib/imposition';
import { blockLabel } from './SignMaker';
import type { BatchJob } from './BatchSheet';

interface Props extends StateProps {
  onPreview: (job: BatchJob | null) => void;
  job: BatchJob | null;
}

function docTitle(d: SignDoc): string {
  return d.name || d.blocks.map(blockLabel).join(' ＋ ');
}

/** 保存した掲示物の一覧、まとめて印刷、面付け */
export function SavedSigns({ state, setState, onPreview, job }: Props) {
  const docs = state.signDocs;
  const draft = state.draft;
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [perSheet, setPerSheet] = useState<PerSheet>(1);
  const [mode, setMode] = useState<ImposeMode>('sequence');
  const saved = docs.some((d) => d.id === draft.id);
  const full = docs.length >= MAX_SIGN_DOCS;

  const save = () =>
    setState((s) => {
      const doc = { ...s.draft, name: name.trim() || s.draft.name };
      const exists = s.signDocs.some((d) => d.id === doc.id);
      if (!exists && s.signDocs.length >= MAX_SIGN_DOCS) return s;
      return { ...s, draft: doc, signDocs: exists ? s.signDocs.map((d) => (d.id === doc.id ? doc : d)) : [...s.signDocs, doc] };
    });
  const saveAsNew = () =>
    setState((s) => {
      if (s.signDocs.length >= MAX_SIGN_DOCS) return s;
      const doc = { ...s.draft, id: newId(), name: name.trim() };
      return { ...s, draft: doc, signDocs: [...s.signDocs, doc] };
    });
  const edit = (d: SignDoc) => {
    setState((s) => ({ ...s, draft: d }));
    setName(d.name);
    onPreview(null);
  };
  const duplicate = (d: SignDoc) =>
    setState((s) => (s.signDocs.length >= MAX_SIGN_DOCS ? s : { ...s, signDocs: [...s.signDocs, { ...d, id: newId(), name: d.name ? `${d.name}（コピー）` : '' }] }));
  const remove = (d: SignDoc) => {
    if (!window.confirm(`「${docTitle(d)}」を削除します。よろしいですか？`)) return;
    setState((s) => ({ ...s, signDocs: s.signDocs.filter((x) => x.id !== d.id) }));
    setPicked((p) => p.filter((x) => x !== d.id));
  };

  // 一括印刷は用紙設定が同じものだけ（面付けは A4 に割り付けるので用紙は問わない）
  const first = docs.find((d) => d.id === picked[0]);
  const canPick = (d: SignDoc) => perSheet !== 1 || !first || (d.paper === first.paper && d.orientation === first.orientation);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const valid = picked.filter((id) => docs.some((d) => d.id === id && canPick(d)));
  const previewing = job !== null;

  return (
    <div class="panel no-print saved-signs">
      <h2>保存した掲示物</h2>
      <div class="row">
        <label class="grow">
          <span class="visually-hidden">掲示物の名前</span>
          <input placeholder="名前（任意。例: 入口・トイレ）" maxLength={40} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <button type="button" class="btn btn-small" onClick={save} disabled={!saved && full} data-testid="save-sign">
          {saved ? '上書き保存' : 'この掲示物を保存'}
        </button>
        {saved && (
          <button type="button" class="btn btn-small" onClick={saveAsNew} disabled={full}>
            別の掲示物として保存
          </button>
        )}
      </div>
      <p class="small">
        {docs.length} / {MAX_SIGN_DOCS} 件。{full && '上限に達しました。不要なものを削除してください。'}
      </p>
      {docs.length > 0 && (
        <ul class="saved-list">
          {docs.map((d) => (
            <li key={d.id} class={d.id === draft.id ? 'editing' : ''} data-doc={d.id}>
              <label class="saved-pick">
                <input type="checkbox" checked={picked.includes(d.id)} disabled={!canPick(d) && !picked.includes(d.id)} onChange={() => toggle(d.id)} aria-label={`「${docTitle(d)}」を印刷に含める`} />
                <span class="saved-title">{docTitle(d)}</span>
                <span class="small">
                  {d.paper}・{d.orientation === 'portrait' ? '縦' : '横'}
                </span>
              </label>
              <button type="button" class="btn btn-small" onClick={() => edit(d)} aria-label={`「${docTitle(d)}」を編集`}>
                編集
              </button>
              <button type="button" class="btn btn-small" onClick={() => duplicate(d)} disabled={full} aria-label={`「${docTitle(d)}」を複製`}>
                複製
              </button>
              <button type="button" class="btn btn-small btn-danger" onClick={() => remove(d)} aria-label={`「${docTitle(d)}」を削除`}>
                削除
              </button>
            </li>
          ))}
        </ul>
      )}
      {docs.length > 0 && (
        <fieldset class="batch-settings">
          <legend>まとめて印刷（チェックしたもの）</legend>
          <div class="row">
            <fieldset class="seg">
              <legend>1 枚の用紙に</legend>
              {([1, 2, 4] as PerSheet[]).map((n) => (
                <label key={n}>
                  <input type="radio" name="per-sheet" value={n} checked={perSheet === n} onChange={() => setPerSheet(n)} /> {n === 1 ? '1 面（そのまま）' : `${n} 面（A4 に面付け）`}
                </label>
              ))}
            </fieldset>
            {perSheet !== 1 && (
              <fieldset class="seg">
                <legend>並べ方</legend>
                <label>
                  <input type="radio" name="impose-mode" value="sequence" checked={mode === 'sequence'} onChange={() => setMode('sequence')} /> 選んだものを順に
                </label>
                <label>
                  <input type="radio" name="impose-mode" value="repeat" checked={mode === 'repeat'} onChange={() => setMode('repeat')} /> 同じものを並べる
                </label>
              </fieldset>
            )}
          </div>
          <p class="small">
            {perSheet === 1
              ? '用紙サイズと向きが同じものだけを一緒に選べます。'
              : '面付けは A4 用紙に、2 面なら A5 相当、4 面なら A6 相当の大きさで並べ、切り取り線を入れます。'}
          </p>
          <div class="row">
            <button
              type="button"
              class="btn"
              disabled={valid.length === 0}
              onClick={() => onPreview(previewing ? null : { ids: valid, perSheet, mode })}
              data-testid="batch-preview"
            >
              {previewing ? '一括印刷のプレビューを閉じる' : `一括印刷のプレビュー（${valid.length} 件）`}
            </button>
            <button
              type="button"
              class="btn btn-primary"
              disabled={valid.length === 0}
              onClick={() => {
                onPreview({ ids: valid, perSheet, mode });
                window.setTimeout(() => window.print(), 50);
              }}
            >
              🖨 まとめて印刷
            </button>
          </div>
        </fieldset>
      )}
    </div>
  );
}
