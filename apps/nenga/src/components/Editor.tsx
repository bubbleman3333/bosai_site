import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { checkText, lineEstimate } from '../lib/bunrei.ts';
import { copyText, Warn } from './ui.tsx';

/**
 * 文面の編集とチェック（「去年」・句読点・賀詞の重なり・忌み言葉など）と、はがきの行数の目安。
 * key を変えると中身が入れかわる。
 */
export function Editor({ initial, title, ue, mode, draftId, focus }: { initial: string; title: string; ue?: boolean; mode?: 'nenga' | 'mochu'; draftId?: string; focus?: boolean }) {
  const app = useApp();
  const id = useId();
  const [text, setText] = useState(initial);
  const [name, setName] = useState(title);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, []);
  const issues = checkText(text, { ue, mode });
  const est = lineEstimate(text, app.settings.perLine);
  return (
    <section class="card editor" aria-labelledby={`${id}-h`}>
      <h3 id={`${id}-h`}>文面を書きかえる</h3>
      <div class="field">
        <label for={`${id}-t`}>文面（書きかえると下でチェックします）</label>
        <textarea id={`${id}-t`} ref={ref} rows={10} value={text} data-testid="editor" onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      </div>
      <div class="count" aria-live="polite" data-testid="count">
        <span>
          <b>{est.chars}</b> 文字
        </span>
        <span>
          1 行 {app.settings.perLine} 文字で <b>{est.lines}</b> 行
        </span>
        <label class="inline">
          1 行の文字数
          <select value={String(app.settings.perLine)} onChange={(e) => app.setPerLine(Number((e.target as HTMLSelectElement).value))}>
            {[10, 12, 15, 18, 20, 25].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p class="small muted">はがきの裏面の文章は、縦書き 1 行 15 文字前後で 8〜10 行ほどに収まると読みやすいといわれます（一般的な目安）。{est.lines > 12 ? ' いまは長めです。' : ''}</p>
      <div class="checks" aria-live="polite" data-testid="checks">
        {issues.length === 0 ? (
          <p class="ok">
            <span aria-hidden="true">✓</span> マナーのチェックで気になる点は見つかりませんでした
          </p>
        ) : (
          issues.map((x) => (
            <Warn key={x.id} level={x.level}>
              {x.text}
            </Warn>
          ))
        )}
      </div>
      <div class="field">
        <label for={`${id}-n`}>保存するときの名前</label>
        <input id={`${id}-n`} type="text" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </div>
      <div class="actions">
        <button type="button" class="btn primary" onClick={async () => app.notify((await copyText(text)) ? 'コピーしました' : 'コピーできませんでした')}>
          <span aria-hidden="true">⧉</span> 文面をコピー
        </button>
        <button
          type="button"
          class="btn"
          onClick={() => {
            app.saveDraft({ id: draftId ?? `d${Date.now()}`, title: name.trim() || '無題', text, at: Date.now() });
            app.notify('この端末に保存しました（「保存」タブで見られます）');
          }}
        >
          <span aria-hidden="true">💾</span> 保存
        </button>
        <button type="button" class="btn ghost" onClick={() => setText(initial)}>
          元に戻す
        </button>
      </div>
    </section>
  );
}
