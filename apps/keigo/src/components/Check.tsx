import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { SAMPLE_TEXT, checkText } from '../lib/check.ts';
import { KEYS, MAX_TEXT, newId, read, write } from '../lib/storage.ts';
import { CheckResult, Counter } from './CheckResult.tsx';
import { CopyBtn } from './ui.tsx';

export function Check() {
  const app = useApp();
  const [text, setText] = useState<string>(() => app.takePendingCheck() ?? read<string>(KEYS.check, ''));
  const ta = useRef<HTMLTextAreaElement>(null);
  const findings = useMemo(() => checkText(text), [text]);

  // 入力中の文は端末にだけ残す（次に開いたときのため）
  useEffect(() => {
    write(KEYS.check, text.slice(0, MAX_TEXT));
  }, [text]);


  return (
    <div class="check-tab">
      <div class="field">
        <label for="check-input">チェックする文章（メール・報告書など）</label>
        <textarea
          id="check-input"
          ref={ta}
          rows={8}
          value={text}
          maxLength={MAX_TEXT}
          placeholder="ここに文章を貼りつけると、二重敬語・ら抜き言葉・バイト敬語などに色をつけます。"
          data-testid="check-input"
          spellcheck={false}
          onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
        />
      </div>
      <Counter text={text} />
      <div class="actions">
        <button
          type="button"
          class="btn small ghost"
          onClick={() => {
            setText(SAMPLE_TEXT);
            ta.current?.focus();
          }}
        >
          例文を入れてみる
        </button>
        <CopyBtn text={text} label="文をコピー" />
        <button
          type="button"
          class="btn small ghost"
          disabled={!text.trim()}
          onClick={() => {
            app.saveDraft({ id: newId(), title: text.trim().split('\n')[0].slice(0, 24) || 'チェックした文', text, at: Date.now() });
            app.notify('「保存」タブに保存しました');
          }}
        >
          <span aria-hidden="true">💾</span> 保存
        </button>
        <button
          type="button"
          class="btn small ghost"
          disabled={!text}
          onClick={() => {
            setText('');
            ta.current?.focus();
          }}
        >
          消す
        </button>
      </div>
      <CheckResult text={text} findings={findings} onChange={setText} />
    </div>
  );
}
