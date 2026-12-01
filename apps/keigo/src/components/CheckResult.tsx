import { KIND_LABEL, applyAll, applyFix, countText, segments, type Finding } from '../lib/check.ts';
import { CHECK_NOTICE } from '../data/sources.ts';

/** 文字数・空白を除いた文字数・行数 */
export function Counter({ text, testId = 'count' }: { text: string; testId?: string }) {
  const c = countText(text);
  return (
    <p class="count" data-testid={testId} aria-live="polite">
      <span>
        <b>{c.chars}</b> 文字
      </span>
      <span class="muted">空白を除く {c.noSpace} 文字</span>
      <span class="muted">{c.lines} 行</span>
    </p>
  );
}

/** チェックの結果（色つきの文・一覧・置き換え） */
export function CheckResult({ text, findings, onChange, testId = 'findings' }: { text: string; findings: Finding[]; onChange: (t: string) => void; testId?: string }) {
  if (!text.trim()) return null;
  const warn = findings.filter((f) => f.level === 'warn').length;
  const info = findings.length - warn;
  const canAll = findings.some((f) => f.level === 'warn' && f.replaceable && f.fixes.length);
  return (
    <section class="check-result" aria-label="チェックの結果">
      {findings.length === 0 ? (
        <p class="ok" data-testid={`${testId}-ok`}>
          <span aria-hidden="true">✓</span> 気になる言い方は見つかりませんでした（規則にない誤りは見つけられません）。
        </p>
      ) : (
        <>
          <p class="check-summary" data-testid={`${testId}-summary`}>
            {warn > 0 && (
              <span class="sum warn">
                誤りの可能性 <b>{warn}</b> 件
              </span>
            )}
            {info > 0 && (
              <span class="sum info">
                言い換えの提案 <b>{info}</b> 件
              </span>
            )}
          </p>
          <div class="hl" data-testid={`${testId}-hl`}>
            {segments(text, findings).map((s, i) =>
              s.finding ? (
                <mark key={i} class={`hl-${s.finding.level}`} title={KIND_LABEL[s.finding.kind]}>
                  {s.text}
                  <sup class="hl-no">{(s.index ?? 0) + 1}</sup>
                </mark>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )}
          </div>
          {canAll && (
            <div class="actions">
              <button type="button" class="btn small" onClick={() => onChange(applyAll(text, true).text)}>
                誤りの可能性があるものを、まとめて最初の候補に置き換える
              </button>
            </div>
          )}
          <ol class="findings" data-testid={testId}>
            {findings.map((f, i) => (
              <li key={`${f.start}-${f.rule}`} class={`finding is-${f.level}`}>
                <p class="finding-h">
                  <span class="finding-no" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span class={`kind-tag k-${f.kind}`}>{KIND_LABEL[f.kind]}</span>
                  <span class="finding-text">「{f.text}」</span>
                  <span class="sr-only">{f.level === 'warn' ? '（誤りの可能性）' : '（言い換えの提案）'}</span>
                </p>
                <p class="finding-note">{f.note}</p>
                {f.fixes.length > 0 &&
                  (f.replaceable ? (
                    <p class="fixes">
                      {f.fixes.map((x) => (
                        <button type="button" class="btn small fix" key={x} onClick={() => onChange(applyFix(text, f, x))}>
                          「{x}」に置き換え
                        </button>
                      ))}
                    </p>
                  ) : (
                    <p class="fixes muted">候補: {f.fixes.join('／')}</p>
                  ))}
              </li>
            ))}
          </ol>
        </>
      )}
      <p class="notice small">{CHECK_NOTICE}</p>
    </section>
  );
}
