/** 仕事の画面（調査・レビュー・テスト・データ抽出・見積もり） */
import { useState } from 'preact/hooks';
import { clock, extractRows, missing, order } from '../sim/engine.ts';
import { PROJECTS } from '../sim/people.ts';
import { TYPE_NAME, taskById } from '../sim/tasks.ts';
import type { Action, Day, EstimateTask, ExtractTask, LogTask, Question, ReviewTask, TaskState, TestTask } from '../sim/types.ts';

type P<T> = { t: T; s: TaskState; send: (a: Action) => void };

function Questions({ qs, s, send }: { qs: Question[]; s: TaskState; send: (a: Action) => void }) {
  return (
    <>
      {qs.map((q, i) => (
        <fieldset key={q.q} class="gb-q">
          <legend>{q.q}</legend>
          {q.options.map((o, j) => (
            <label key={o}>
              <input type="radio" name={`${s.id}-q${i}`} checked={s.answers[i] === j} onChange={() => send({ k: 'answer', q: i, a: j })} />
              <span>{o}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </>
  );
}

function LogView({ t, s, send }: P<LogTask>) {
  const [file, setFile] = useState(0);
  const [word, setWord] = useState('');
  const [grep, setGrep] = useState('');
  const lines = t.files[file].lines.map((text, i) => ({ text, i })).filter((x) => !grep || x.text.toLowerCase().includes(grep.toLowerCase()));
  return (
    <>
      <div class="gb-files" role="group" aria-label="ファイル">
        {t.files.map((f, i) => (
          <button key={f.name} type="button" aria-pressed={file === i} onClick={() => { setFile(i); send({ k: 'file', file: i }); }}>{f.name}</button>
        ))}
      </div>
      <form class="gb-grep" onSubmit={(e) => { e.preventDefault(); setGrep(word.trim()); send({ k: 'grep' }); }}>
        <label for="gb-grep">絞りこみ</label>
        <input id="gb-grep" value={word} onInput={(e) => setWord(e.currentTarget.value)} placeholder="例: ERROR" autocomplete="off" />
        <button type="submit">検索</button>
        {grep && <button type="button" onClick={() => { setGrep(''); setWord(''); }}>解除</button>}
      </form>
      <p class="gb-small">原因だと思う行を押して選びます。</p>
      <div class="gb-code" role="group" aria-label={`${t.files[file].name} の行`} tabIndex={0}>
        {lines.map((x) => {
          const on = s.pick?.file === file && s.pick.line === x.i;
          return (
            <button key={x.i} type="button" class={`gb-line${/ERROR/.test(x.text) ? ' is-err' : /WARN/.test(x.text) ? ' is-warn' : ''}`} aria-pressed={on} onClick={() => send({ k: 'pick', file, line: x.i })}>
              <i>{x.i + 1}</i><span>{x.text}</span>
            </button>
          );
        })}
        {!lines.length && <p class="gb-none">一致する行はありません</p>}
      </div>
      <Questions qs={t.questions.slice(0, s.grade)} s={s} send={send} />
    </>
  );
}

function ReviewView({ t, s, send }: P<ReviewTask>) {
  const [sel, setSel] = useState<number | null>(null);
  return (
    <>
      <p class="gb-small">{t.doc}　気になる行を押して、理由を選びます。</p>
      <div class="gb-code" role="group" aria-label={`${t.doc} の行`} tabIndex={0}>
        {t.lines.map((x, i) => {
          if (!x) return <div key={i} class="gb-line is-empty"><i>{i + 1}</i></div>;
          const note = s.notes.find((k) => k.line === i);
          return (
            <div key={i}>
              <button type="button" class="gb-line" aria-pressed={!!note} aria-expanded={sel === i} onClick={() => setSel(sel === i ? null : i)}>
                <i>{i + 1}</i><span>{x}</span>
              </button>
              {note && sel !== i && <p class="gb-note">指摘: {t.reasons[note.reason]} <button type="button" onClick={() => send({ k: 'unnote', line: i })} aria-label={`${i + 1} 行目の指摘を取り消す`}>取り消す</button></p>}
              {sel === i && (
                <div class="gb-reasons" role="group" aria-label={`${i + 1} 行目の理由`}>
                  {t.reasons.map((r, j) => <button key={r} type="button" aria-pressed={note?.reason === j} onClick={() => { send({ k: 'note', line: i, reason: j }); setSel(null); }}>{r}</button>)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function TestView({ t, s, send }: P<TestTask>) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(t.fields.map((f) => [f.id, f.init])));
  const last = s.runs.at(-1);
  const run = (input: Record<string, string>) => { setV(input); send({ k: 'run', input }); };
  const ran = (input: Record<string, string>) => s.runs.some((r) => JSON.stringify(r.input) === JSON.stringify(input));
  const show = (r: Record<string, string>) => t.fields.map((f) => `${f.label.replace(/（.*/, '')} ${r[f.id] || '（空）'}`).join('・');
  return (
    <>
      <details class="gb-spec" open><summary>仕様</summary><ul>{t.specText.map((x) => <li key={x}>{x}</li>)}</ul></details>
      <form class="gb-app" onSubmit={(e) => { e.preventDefault(); run(v); }} aria-label={`テスト対象の画面: ${t.screen}`}>
        <p class="gb-app-h">テスト環境｜{t.screen}</p>
        {t.fields.map((f) => (
          <label key={f.id}>
            <span>{f.label}</span>
            {f.kind === 'number'
              ? <input type="number" value={v[f.id]} onInput={(e) => setV({ ...v, [f.id]: e.currentTarget.value })} />
              : <select value={v[f.id]} onChange={(e) => setV({ ...v, [f.id]: e.currentTarget.value })}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>}
          </label>
        ))}
        <button type="submit">計算する</button>
        <output aria-live="polite">{last ? last.out : '―'}</output>
      </form>
      <div class="gb-cases">
        {t.cases.map((c, i) => (
          <section key={c.desc} class="gb-case" aria-label={`ケース ${i + 1}`}>
            <h4>{i + 1}. {c.desc}</h4>
            <p>期待する結果: <b>{s.grade === 1 ? c.expect : '（仕様から求める）'}</b></p>
            <div>
              <button type="button" onClick={() => run({ ...c.input })}>この値で実行</button>
              <button type="button" aria-pressed={s.results[i].proof} disabled={!ran(c.input)} onClick={() => send({ k: 'proof', i })}>証跡{s.results[i].proof ? 'あり' : 'を保存'}</button>
              <button type="button" class="is-ok" aria-pressed={s.results[i].judge === 'ok'} onClick={() => send({ k: 'judge', i, v: 'ok' })}>OK</button>
              <button type="button" class="is-ng" aria-pressed={s.results[i].judge === 'ng'} onClick={() => send({ k: 'judge', i, v: 'ng' })}>NG</button>
            </div>
          </section>
        ))}
      </div>
      {s.runs.length > 0 && (
        <details class="gb-spec" open={s.grade === 3}>
          <summary>実行した履歴（{s.runs.length} 件）</summary>
          <ul class="gb-runs">
            {s.runs.map((r, i) => (
              <li key={i}>
                <span>{clock(r.at)}　{show(r.input)} → {r.out}</span>
                {s.grade === 3 && <button type="button" aria-pressed={s.report === i} onClick={() => send({ k: 'report', run: i })}>{s.report === i ? '不具合として報告中' : '不具合として報告'}</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function ExtractView({ t, s, send }: P<ExtractTask>) {
  const rows = extractRows(t, s.checks);
  const sql = `SELECT * FROM ${t.table}${s.checks.length ? `\n WHERE ${s.checks.map((i) => t.conds[i].sql).join('\n   AND ')}` : ''};`;
  return (
    <>
      <fieldset class="gb-q">
        <legend>条件（選ぶと SQL ができます）</legend>
        {t.conds.map((c, i) => <label key={c.label}><input type="checkbox" checked={s.checks.includes(i)} onChange={() => send({ k: 'check', i })} /><span>{c.label}</span></label>)}
      </fieldset>
      <pre class="gb-sql" tabIndex={0} aria-label="できた SQL">{sql}</pre>
      <p class="gb-small" aria-live="polite">結果: {rows.length} 件</p>
      <div class="gb-table" tabIndex={0} role="group" aria-label="結果の表">
        <table>
          <thead><tr>{t.columns.map((c) => <th key={c.id} scope="col">{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.no}>{t.columns.map((c) => <td key={c.id}>{typeof r[c.id] === 'number' && c.id === 'yen' ? r[c.id].toLocaleString('ja-JP') : r[c.id]}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

function EstimateView({ t, s, send }: P<EstimateTask>) {
  const days = s.checks.reduce((a, i) => a + t.items[i].days, 0);
  return (
    <>
      <fieldset class="gb-q">
        <legend>必要だと思う作業</legend>
        {order(7, t.id, t.items.length).map((i) => <label key={i}><input type="checkbox" checked={s.checks.includes(i)} onChange={() => send({ k: 'check', i })} /><span>{t.items[i].label}<small>（{t.items[i].days} 日）</small></span></label>)}
      </fieldset>
      <p class="gb-sum" aria-live="polite">合計 <b>{days}</b> 日</p>
      <Questions qs={[t.buffer, t.push].slice(0, s.grade - 1)} s={s} send={send} />
    </>
  );
}

export function TaskView({ d, s, send }: { d: Day; s: TaskState; send: (a: Action) => void }) {
  const t = taskById(s.id);
  const p = PROJECTS[d.project];
  const [ask, setAsk] = useState(false);
  const [mask, setMask] = useState(false);
  const [note, setNote] = useState('');
  const lack = missing(t, s);
  const view = t.type === 'log' ? <LogView t={t} s={s} send={send} /> : t.type === 'review' ? <ReviewView t={t} s={s} send={send} /> : t.type === 'test' ? <TestView t={t} s={s} send={send} /> : t.type === 'extract' ? <ExtractView t={t} s={s} send={send} /> : <EstimateView t={t} s={s} send={send} />;
  return (
    <article class="gb-task" data-task={t.id} data-type={t.type}>
      <header>
        <button type="button" class="gb-back" onClick={() => send({ k: 'close' })}>← 一覧</button>
        <p class="gb-meta"><b>{t.ticket}</b>・{TYPE_NAME[t.type]}・期限 {clock(s.due)}{d.t > s.due && <em>（過ぎています）</em>}・作業 {Math.round(s.spent)} 分</p>
        <h3>{t.title}</h3>
      </header>
      {s.status === 'back' && (
        <div class="gb-return" role="status"><b>差し戻し</b><ul>{s.feedback.map((x) => <li key={x}>{x}</li>)}</ul></div>
      )}
      {t.brief(s.grade).map((x) => <p key={x}>{x}</p>)}
      {s.clarified && (t.type === 'extract' || t.type === 'estimate') && <p class="gb-clar"><b>確認した内容</b>{t.clarify}</p>}
      <div class="gb-help" role="group" aria-label="困ったとき">
        <button type="button" disabled={s.hints >= t.hints.length} onClick={() => send({ k: 'hint' })}>{d.grade === 1 ? '先輩に相談する（5 分）' : 'チームに相談する（8 分）'}</button>
        {(t.type === 'extract' || t.type === 'estimate') && <button type="button" disabled={s.clarified} onClick={() => send({ k: 'clarify' })}>依頼した人に確認する（8 分）</button>}
        {s.ai === 'none' && <button type="button" class="gb-ai-btn" aria-expanded={ask} onClick={() => setAsk(!ask)}>{p.ai === 'ban' ? '私物のスマホで AI に聞く' : p.ai === 'agent' ? 'AI エージェントに任せる' : '社内 AI に聞く'}</button>}
        {s.ai === 'wait' && <span class="gb-small">AI が作業中…（{clock(s.aiAt)} ごろ）</span>}
      </div>
      {ask && s.ai === 'none' && (
        <div class="gb-ask">
          <p><b>この現場のルール</b>　{p.aiRule}</p>
          {p.ai !== 'ban' && t.ai.secret && <label><input type="checkbox" checked={mask} onChange={(e) => setMask(e.currentTarget.checked)} /><span>「{t.ai.secret}」を別の言葉に置きかえてから入力する（＋4 分）</span></label>}
          <button type="button" onClick={() => { setAsk(false); send({ k: 'ai', mask }); }}>{p.ai === 'ban' ? 'それでも聞く' : '送る'}</button>
          <button type="button" onClick={() => setAsk(false)}>やめる</button>
        </div>
      )}
      {s.hints > 0 && <ul class="gb-hints">{t.hints.slice(0, s.hints).map((h) => <li key={h}>{h}</li>)}</ul>}
      {s.ai === 'ready' && (
        <div class="gb-ai"><b>AI の答え</b><p>{t.ai.text}</p>{d.skills.ai >= 45 ? <p class="gb-check"><b>自分の検算メモ</b>{t.ai.check}</p> : <p class="gb-small">もっともらしく見えます。本当に正しいでしょうか？</p>}</div>
      )}
      {view}
      <footer>
        <button type="button" class="gb-primary" onClick={() => (lack ? setNote(lack) : (setNote(''), send({ k: 'submit' })))}>{s.status === 'back' ? '直して再提出する' : '提出する'}</button>
        <p role="status">{note && lack ? note : ''}</p>
      </footer>
    </article>
  );
}
