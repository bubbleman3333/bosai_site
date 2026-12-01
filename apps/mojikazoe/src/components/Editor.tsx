import type { Ref } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { segmentForHighlight, type Issue } from '../lib/check.ts';
import { findAll } from '../lib/stats.ts';

type Props = {
  text: string;
  onText: (t: string) => void;
  onSelect: (start: number, end: number) => void;
  onFiles: (files: FileList) => void;
  issues: Issue[];
  activeIssue: number | null;
  focusWord: string | null;
  highlight: boolean;
  taRef: Ref<HTMLTextAreaElement>;
  placeholder: string;
};

/**
 * 入力欄。textarea の後ろに同じ文字を透明で並べた「下敷き」を置き、指摘の箇所だけ色を付けて見せる。
 */
export function Editor({ text, onText, onSelect, onFiles, issues, activeIssue, focusWord, highlight, taRef, placeholder }: Props) {
  const bd = useRef<HTMLDivElement>(null);
  const marks = useMemo(() => {
    if (focusWord) {
      const fake = findAll(text, focusWord).map((r) => ({ ...r, rule: 'word' as never, severity: 'info' as const, message: '' }));
      return segmentForHighlight(text, fake).map((s) => (s.issue ? { ...s, word: true } : s));
    }
    if (!highlight || issues.length === 0) return null;
    return segmentForHighlight(text, issues);
  }, [text, issues, highlight, focusWord]);

  const sync = () => {
    const ta = (taRef as { current: HTMLTextAreaElement | null }).current;
    if (ta && bd.current) {
      bd.current.scrollTop = ta.scrollTop;
      bd.current.scrollLeft = ta.scrollLeft;
    }
  };
  useLayoutEffect(sync, [marks]);

  const report = (e: Event) => {
    const t = e.currentTarget as HTMLTextAreaElement;
    onSelect(t.selectionStart, t.selectionEnd);
  };

  return (
    <div
      class="editor-wrap"
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer?.files.length) {
          e.preventDefault();
          onFiles(e.dataTransfer.files);
        }
      }}
    >
      <div class="backdrop" ref={bd} aria-hidden="true">
        <div class="backdrop-text">
          {marks?.map((s, i) =>
            'word' in s ? (
              <mark key={i} class="hl hl-word">
                {s.text}
              </mark>
            ) : s.issue ? (
              <mark key={i} class={`hl hl-${s.issue.severity}${s.index === activeIssue ? ' hl-active' : ''}`} data-rule={s.issue.rule}>
                {s.text}
              </mark>
            ) : (
              s.text
            ),
          )}
          {'​'}
        </div>
      </div>
      <textarea
        id="editor"
        ref={taRef}
        class="editor"
        value={text}
        placeholder={placeholder}
        aria-label="文字数を数える文章"
        aria-describedby="editor-note"
        spellcheck={false}
        autocomplete="off"
        onInput={(e) => {
          onText((e.currentTarget as HTMLTextAreaElement).value);
          report(e);
        }}
        onSelect={report}
        onKeyUp={report}
        onClick={report}
        onScroll={sync}
      />
    </div>
  );
}
