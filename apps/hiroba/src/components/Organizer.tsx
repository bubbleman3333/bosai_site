/** 幹事の画面: 共有 → 取り込み → 集計 → 参加者 → 決定 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { decodeAnswer, encodeEvent, eventUrl, extractCodes } from '../lib/codec.ts';
import { recordCsv } from '../lib/csv.ts';
import { longJa } from '../lib/date.ts';
import { buildIcs, fileName } from '../lib/ics.ts';
import { attendanceOf, attendanceSummary, bestCandidates, candidateStats, inviteeDiff, mergeAnswers, parseInvitees, ranking, type MergeResult, type SortMode } from '../lib/tally.ts';
import { announceText, candidateLabel, inviteText, MARK_LABEL, reminderText, STATUS_LABEL, summaryText } from '../lib/text.ts';
import type { Answer, EventRecord } from '../lib/types.ts';
import { TABS, type Tab } from '../route.ts';
import { AdSlot } from './AdSlot.tsx';
import { EventSummary } from './Participant.tsx';
import { Qr } from './Qr.tsx';
import { CopyButton, Dialog, Empty, LineButton, ShareButton, appRoot, download, toast } from './ui.tsx';

export const TAB_LABEL: Record<Tab, string> = { share: '共有', import: '取り込み', tally: '集計', people: '参加者', decide: '決定' };

type Props = {
  rec: EventRecord;
  tab: Tab;
  appsRoot: string;
  onTab: (t: Tab) => void;
  onChange: (rec: EventRecord) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAttendance: () => void;
  /** 取り込みの結果（#a= から来たとき） */
  lastMerge: MergeResult | null;
};

export function Organizer(p: Props) {
  const { rec, tab } = p;
  const [url, setUrl] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    encodeEvent(rec.def).then((code) => setUrl(eventUrl(appRoot(), code)));
  }, [rec.def]);

  const tabsRef = useRef<HTMLDivElement>(null);
  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.indexOf(tab);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') n = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    p.onTab(TABS[n]);
    requestAnimationFrame(() => tabsRef.current?.querySelector<HTMLButtonElement>(`#tab-${TABS[n]}`)?.focus());
  };

  const csv = () => download(fileName(rec.def.id, 'csv'), recordCsv(rec), 'text/csv;charset=utf-8');

  return (
    <div class="view organizer">
      <section class="card ev-head">
        <EventSummary def={rec.def} />
        <p class="ev-count">
          回答 <strong>{rec.answers.length}</strong> 人{rec.decided !== null && rec.def.kind === 'schedule' && <span class="decided-chip">決定: {candidateLabel(rec.def.candidates[rec.decided])}</span>}
        </p>
        <div class="tool-row" role="group" aria-label="イベントの操作">
          <button type="button" class="btn small" onClick={p.onEdit}>
            編集
          </button>
          <button type="button" class="btn small" onClick={p.onDuplicate}>
            複製
          </button>
          <button type="button" class="btn small" onClick={csv}>
            CSV
          </button>
          <button type="button" class="btn small" onClick={() => window.print()}>
            印刷
          </button>
          <button type="button" class="btn small danger" onClick={() => setConfirmDel(true)}>
            削除
          </button>
        </div>
      </section>

      <div class="tabs" role="tablist" aria-label="幹事のメニュー" ref={tabsRef} onKeyDown={onTabKey}>
        {TABS.map((t, i) => (
          <button
            type="button"
            role="tab"
            id={`tab-${t}`}
            key={t}
            aria-selected={t === tab}
            aria-controls="tabpanel"
            tabIndex={t === tab ? 0 : -1}
            onClick={() => p.onTab(t)}
            title={`Alt+${i + 1}`}
          >
            <span class="tab-n" aria-hidden="true">
              {i + 1}
            </span>
            {TAB_LABEL[t]}
            {t === 'import' && rec.answers.length > 0 && <span class="badge">{rec.answers.length}</span>}
          </button>
        ))}
      </div>
      <section class="card tabpanel" id="tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'share' && <ShareTab rec={rec} url={url} onNext={() => p.onTab('import')} />}
        {tab === 'import' && <ImportTab rec={rec} onChange={p.onChange} lastMerge={p.lastMerge} />}
        {tab === 'tally' && <TallyTab rec={rec} onDecide={(i) => (p.onChange({ ...rec, decided: i }), p.onTab('decide'))} />}
        {tab === 'people' && <PeopleTab rec={rec} url={url} appsRoot={p.appsRoot} onChange={p.onChange} />}
        {tab === 'decide' && <DecideTab rec={rec} url={url} onChange={p.onChange} onAttendance={p.onAttendance} />}
      </section>
      <AdSlot />
      <PrintSheet rec={rec} />
      <Dialog open={confirmDel} onClose={() => setConfirmDel(false)} title="イベントを削除しますか？">
        <p>「{rec.def.title}」と取り込んだ回答 {rec.answers.length} 人分を、この端末から削除します。参加者に送った URL はそのまま残ります。</p>
        <div class="btn-row end">
          <button type="button" class="btn" onClick={() => setConfirmDel(false)}>
            やめる
          </button>
          <button type="button" class="btn btn-danger" onClick={() => (setConfirmDel(false), p.onDelete())}>
            削除する
          </button>
        </div>
      </Dialog>
    </div>
  );
}

// ---- 共有 ----

function ShareTab({ rec, url, onNext }: { rec: EventRecord; url: string; onNext: () => void }) {
  const text = url ? inviteText(rec.def, url) : '';
  return (
    <div>
      <h2 class="panel-h">参加者に URL を送る</h2>
      <ol class="flow-mini">
        <li class="on">
          <strong>幹事</strong> URL を送る
        </li>
        <li>
          <strong>参加者</strong> 回答して、回答コードを返す
        </li>
        <li>
          <strong>幹事</strong> 届いたメッセージを「取り込み」に貼る
        </li>
      </ol>
      <label class="field">
        <span class="label">共有 URL</span>
        <input type="text" readOnly value={url} class="mono" onFocus={(e) => (e.target as HTMLInputElement).select()} data-testid="share-url" />
        <small class="hint">
          {url.length} 文字。イベントの内容は URL の「#」より後ろに圧縮して入っていて、サーバーには送られません。
        </small>
      </label>
      <div class="btn-col">
        <LineButton class="btn btn-line btn-big" text={text} />
        <CopyButton class="btn" label="URL をコピー" text={url} done="URL をコピーしました" />
        <CopyButton class="btn" label="案内文ごとコピー" text={text} done="案内文をコピーしました" />
        <ShareButton title={rec.def.title} text={text} />
        <a class="btn" href={url} target="_blank" rel="noopener">
          参加者の画面を確認
        </a>
      </div>
      <details class="preview">
        <summary>案内文を見る</summary>
        <pre class="msg">{text}</pre>
      </details>
      {url && <Qr text={url} label={`「${rec.def.title}」の回答ページの QR コード`} fileName={fileName(rec.def.id, 'svg', '_qr')} />}
      <button type="button" class="btn btn-primary" onClick={onNext}>
        回答が届いたら「取り込み」へ
      </button>
    </div>
  );
}

// ---- 取り込み ----

function ImportTab({ rec, onChange, lastMerge }: { rec: EventRecord; onChange: (r: EventRecord) => void; lastMerge: MergeResult | null }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<(MergeResult & { bad: number; events: number }) | null>(lastMerge ? { ...lastMerge, bad: 0, events: 0 } : null);
  const [busy, setBusy] = useState(false);

  const run = async (src: string) => {
    const { answers: codes, events } = extractCodes(src);
    if (!codes.length) {
      setResult(null);
      toast(events.length ? 'これはイベントの URL です。参加者から届いた回答コードを貼ってください' : '回答コード（HB1. で始まる文字）が見つかりませんでした');
      return;
    }
    setBusy(true);
    const decoded: Answer[] = [];
    let bad = 0;
    for (const c of codes) {
      try {
        decoded.push(await decodeAnswer(c));
      } catch {
        bad++;
      }
    }
    const r = mergeAnswers(rec.answers, decoded, rec.def, rec.versions);
    if (r.added.length || r.updated.length) onChange({ ...rec, answers: r.answers });
    setResult({ ...r, bad, events: events.length });
    setText('');
    setBusy(false);
    toast(`${r.added.length} 人を追加、${r.updated.length} 人を更新しました`);
  };

  const paste = async () => {
    try {
      const s = await navigator.clipboard.readText();
      setText(s);
      if (s) run(s);
    } catch {
      toast('貼り付けを許可されませんでした。入力欄を長押しして貼り付けてください');
    }
  };

  const remove = (rid: string) => onChange({ ...rec, answers: rec.answers.filter((a) => a.rid !== rid) });

  return (
    <div>
      <h2 class="panel-h">回答の取り込み</h2>
      <p class="muted">参加者から届いたメッセージを、そのまま貼り付けてください。何人分をまとめて貼っても大丈夫です。同じ人の回答は新しいもので上書きします。</p>
      <label class="field">
        <span class="label">届いた回答（回答コード・回答 URL・LINE のメッセージ）</span>
        <textarea rows={5} value={text} placeholder={'例）\n【回答】忘年会\n佐藤\n回答コード: HB1.r…'} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      </label>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" disabled={busy || !text.trim()} onClick={() => run(text)}>
          取り込む
        </button>
        {'clipboard' in navigator && 'readText' in navigator.clipboard && (
          <button type="button" class="btn" onClick={paste}>
            クリップボードから貼り付け
          </button>
        )}
      </div>
      {result && (
        <div class="merge-result" aria-live="polite">
          <p>
            <strong>{result.added.length}</strong> 人を追加・<strong>{result.updated.length}</strong> 人を更新
            {result.skipped.length > 0 && `・${result.skipped.length} 件はそのまま`}
            {result.bad > 0 && `・${result.bad} 件は読めませんでした（途中で切れている可能性）`}
          </p>
          {result.skipped.length > 0 && (
            <ul class="muted small">
              {result.skipped.map((s, i) => (
                <li key={i}>
                  {s.name}: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <h3 class="sub-h">
        取り込んだ回答 <span class="count">{rec.answers.length} 人</span>
      </h3>
      {rec.answers.length ? (
        <ul class="answer-list">
          {rec.answers
            .slice()
            .sort((a, b) => b.t - a.t)
            .map((a) => (
              <li key={a.rid}>
                <span class="a-name">{a.name}</span>
                <span class="a-sum">{answerSummary(rec, a)}</span>
                <span class="a-time">{new Date(a.t * 1000).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                <button type="button" class="icon-btn small" aria-label={`${a.name} の回答を削除`} onClick={() => remove(a.rid)}>
                  ×
                </button>
              </li>
            ))}
        </ul>
      ) : (
        <Empty>まだ回答がありません。参加者に URL を送って、届いた回答コードを上に貼り付けてください。</Empty>
      )}
    </div>
  );
}

function answerSummary(rec: EventRecord, a: Answer): string {
  if (rec.def.kind === 'attendance') return a.status ? STATUS_LABEL[a.status] + (a.plus ? ` +${a.plus}` : '') : '－';
  return a.marks.map((m) => (m < 0 ? '－' : MARK_LABEL[m])).join(' ');
}

// ---- 集計 ----

function TallyTab({ rec, onDecide }: { rec: EventRecord; onDecide: (i: number) => void }) {
  const [mode, setMode] = useState<SortMode>('yes');
  const d = rec.def;
  if (d.kind === 'attendance') {
    const s = attendanceSummary(rec);
    return (
      <div>
        <h2 class="panel-h">出欠の集計</h2>
        <Stats items={[['参加', `${s.yes} 人`, 'yes'], ['同伴込み', `${s.heads} 人`, 'yes'], ['未定', `${s.maybe} 人`, 'maybe'], ['不参加', `${s.no} 人`, 'no']]} />
        <AnswerTable rec={rec} />
        <CopyButton class="btn" label="集計をテキストでコピー" text={() => summaryText(rec)} />
      </div>
    );
  }
  if (!rec.answers.length) return <Empty>回答を取り込むと、ここに集計表とおすすめの日が出ます。</Empty>;
  const r = ranking(d, rec.answers, mode);
  const best = new Set(bestCandidates(d, rec.answers, mode));
  return (
    <div>
      <h2 class="panel-h">集計とおすすめ</h2>
      <fieldset class="seg small-seg">
        <legend class="sr-only">おすすめの順番</legend>
        <label>
          <input type="radio" name="sort" checked={mode === 'yes'} onChange={() => setMode('yes')} />
          <span>○の数</span>
        </label>
        <label>
          <input type="radio" name="sort" checked={mode === 'score'} onChange={() => setMode('score')} />
          <span>点数（○2・△1）</span>
        </label>
      </fieldset>
      <ol class="rank" aria-label="おすすめ順">
        {r.slice(0, 3).map((s, i) => (
          <li key={s.index} class={best.has(s.index) ? 'best' : ''}>
            <span class="rank-n">{i + 1}</span>
            <span class="rank-body">
              <span class="rank-date">
                {candidateLabel(d.candidates[s.index])}
                {s.allYes && <span class="all-yes">全員 ○</span>}
              </span>
              <span class="rank-nums">
                <span class="n-yes">○ {s.yes}</span> <span class="n-maybe">△ {s.maybe}</span> <span class="n-no">× {s.no}</span> <span class="n-score">{s.score} 点</span>
              </span>
            </span>
            <button type="button" class="btn small" onClick={() => onDecide(s.index)} aria-label={`${rec.decided === s.index ? '決定済み' : 'この日に決定'}: ${candidateLabel(d.candidates[s.index])}`}>
              {rec.decided === s.index ? '決定済み' : 'この日に決定'}
            </button>
          </li>
        ))}
      </ol>
      <AnswerTable rec={rec} best={best} />
      <CopyButton class="btn" label="集計をテキストでコピー" text={() => summaryText(rec, mode)} />
    </div>
  );
}

function Stats({ items }: { items: Array<[string, string, string]> }) {
  return (
    <dl class="stats">
      {items.map(([k, v, c]) => (
        <div class={`stat st-${c}`} key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 参加者 × 候補の表（○ 緑・△ 黄・× 灰） */
function AnswerTable({ rec, best = new Set<number>() }: { rec: EventRecord; best?: Set<number> }) {
  const d = rec.def;
  const stats = useMemo(() => candidateStats(d, rec.answers), [d, rec.answers]);
  if (!rec.answers.length) return null;
  if (d.kind === 'attendance') {
    return (
      <div class="table-wrap" tabIndex={0} role="region" aria-label="出欠の一覧">
        <table class="grid">
          <thead>
            <tr>
              <th scope="col">名前</th>
              <th scope="col">出欠</th>
              {d.options.plus && <th scope="col">同伴</th>}
              {d.options.diet && <th scope="col">食事</th>}
              <th scope="col">コメント</th>
            </tr>
          </thead>
          <tbody>
            {rec.answers.map((a) => (
              <tr key={a.rid}>
                <th scope="row">{a.name}</th>
                <td class={`st st-${a.status}`}>{a.status ? STATUS_LABEL[a.status] : '－'}</td>
                {d.options.plus && <td>{a.plus}</td>}
                {d.options.diet && <td>{a.diet}</td>}
                <td>{a.comment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div class="table-wrap" tabIndex={0} role="region" aria-label="参加者 × 候補の表">
      <table class="grid marks-table" data-testid="tally-table">
        <thead>
          <tr>
            <th scope="col">名前</th>
            {d.candidates.map((c, i) => (
              <th scope="col" key={i} class={`${best.has(i) ? 'best' : ''}${rec.decided === i ? ' decided' : ''}`}>
                {candidateLabel(c)}
                {stats[i].allYes && <span class="all-yes">全員○</span>}
              </th>
            ))}
            <th scope="col">コメント</th>
          </tr>
        </thead>
        <tbody>
          {rec.answers.map((a) => (
            <tr key={a.rid}>
              <th scope="row">{a.name}</th>
              {d.candidates.map((_, i) => {
                const m = a.marks[i] ?? -1;
                return (
                  <td key={i} class={`mk mk${m}`}>
                    {m < 0 ? '－' : MARK_LABEL[m]}
                  </td>
                );
              })}
              <td class="cmt">{a.comment}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">○ / △ / ×</th>
            {stats.map((s) => (
              <td key={s.index} class="sum">
                {s.yes} / {s.maybe} / {s.no}
              </td>
            ))}
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// ---- 参加者（未回答・出欠・会費） ----

function PeopleTab({ rec, url, appsRoot, onChange }: { rec: EventRecord; url: string; appsRoot: string; onChange: (r: EventRecord) => void }) {
  const [list, setList] = useState(rec.invitees.join('\n'));
  const diff = inviteeDiff(rec.invitees, rec.answers);
  const reminder = reminderText(rec, url, diff.unanswered);
  const d = rec.def;
  const attendKnown = d.kind === 'attendance' || rec.decided !== null;
  const attendees = attendKnown ? rec.answers.filter((a) => attendanceOf(a, rec) === 'yes') : [];
  const summary = attendKnown ? attendanceSummary(rec) : null;
  const paidCount = attendees.filter((a) => rec.paid[a.rid]).length;
  const fee = d.options.fee;
  const diets = rec.answers.filter((a) => a.diet);

  return (
    <div>
      <h2 class="panel-h">参加予定者と未回答</h2>
      <label class="field">
        <span class="label">参加予定者（1 行に 1 人、または「、」区切り）</span>
        <textarea rows={4} value={list} onInput={(e) => setList((e.target as HTMLTextAreaElement).value)} />
      </label>
      <button type="button" class="btn" onClick={() => (onChange({ ...rec, invitees: parseInvitees(list) }), toast('参加予定者を保存しました'))}>
        参加予定者を保存
      </button>
      {rec.invitees.length > 0 && (
        <div class="diff">
          <p>
            回答済み <strong>{diff.answered.length}</strong> / {rec.invitees.length} 人
          </p>
          <h3 class="sub-h">まだ回答していない人</h3>
          {diff.unanswered.length ? (
            <ul class="chips-list" data-testid="unanswered">
              {diff.unanswered.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : (
            <p class="ok">全員が回答しました 🎉</p>
          )}
          {diff.extra.length > 0 && <p class="muted small">名簿にない回答者: {diff.extra.join('、')}</p>}
        </div>
      )}
      <h3 class="sub-h">リマインド</h3>
      <pre class="msg">{reminder}</pre>
      <div class="btn-row">
        <LineButton text={reminder} label="リマインドを LINE で送る" />
        <CopyButton label="リマインド文をコピー" text={reminder} />
      </div>

      <h2 class="panel-h">出欠・会費</h2>
      {!attendKnown ? (
        <Empty>日程を「決定」すると、その日の参加者・人数・会費の集金をここで管理できます。</Empty>
      ) : (
        <>
          <dl class="stats">
            <div class="stat st-yes">
              <dt>参加</dt>
              <dd>{summary!.yes} 人</dd>
            </div>
            <div class="stat st-yes">
              <dt>同伴込み</dt>
              <dd>{summary!.heads} 人</dd>
            </div>
            <div class="stat st-maybe">
              <dt>未定</dt>
              <dd>{summary!.maybe} 人</dd>
            </div>
            <div class="stat st-no">
              <dt>不参加</dt>
              <dd>{summary!.no} 人</dd>
            </div>
          </dl>
          {fee > 0 && attendees.length > 0 && (
            <fieldset class="field-block">
              <legend class="sub-h">
                会費の集金（{fee.toLocaleString('ja-JP')}円 × 人数）
              </legend>
              <ul class="fee-list">
                {attendees.map((a) => (
                  <li key={a.rid}>
                    <label>
                      <input type="checkbox" checked={!!rec.paid[a.rid]} onChange={(e) => onChange({ ...rec, paid: { ...rec.paid, [a.rid]: (e.target as HTMLInputElement).checked } })} />
                      {a.name}
                      {a.plus > 0 && `（+${a.plus} 人）`}
                      <span class="fee-amt">{(fee * (1 + a.plus)).toLocaleString('ja-JP')}円</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p data-testid="fee-total">
                集金済み {paidCount} / {attendees.length} 人・
                {attendees
                  .filter((a) => rec.paid[a.rid])
                  .reduce((s, a) => s + fee * (1 + a.plus), 0)
                  .toLocaleString('ja-JP')}
                円 / {attendees.reduce((s, a) => s + fee * (1 + a.plus), 0).toLocaleString('ja-JP')}円
              </p>
            </fieldset>
          )}
          <p class="note">
            立て替えたお店の代金を割り勘で精算するなら{' '}
            <a href={`${appsRoot}tatekae/`}>Tatekae（たてかえ）</a> で、誰が誰にいくら払うかを最少の送金回数で計算できます。
          </p>
        </>
      )}
      {d.options.diet && (
        <>
          <h3 class="sub-h">食事の希望・アレルギー</h3>
          {diets.length ? (
            <ul class="diet-list">
              {diets.map((a) => (
                <li key={a.rid}>
                  <strong>{a.name}</strong>: {a.diet}
                </li>
              ))}
            </ul>
          ) : (
            <p class="muted">まだありません。</p>
          )}
        </>
      )}
    </div>
  );
}

// ---- 決定・お知らせ ----

function DecideTab({ rec, url, onChange, onAttendance }: { rec: EventRecord; url: string; onChange: (r: EventRecord) => void; onAttendance: () => void }) {
  const d = rec.def;
  const idx = d.kind === 'attendance' ? 0 : rec.decided;
  const order = d.kind === 'schedule' ? ranking(d, rec.answers).map((s) => s.index) : [0];
  const text = idx !== null ? announceText(rec, idx, d.kind === 'attendance' ? url : undefined) : '';
  const ics = () => {
    if (idx === null) return;
    download(fileName(d.candidates[idx].date, 'ics'), buildIcs({ uid: `${d.id}-${idx}`, title: d.title, candidate: d.candidates[idx], place: d.place, description: d.memo }), 'text/calendar;charset=utf-8');
  };
  return (
    <div>
      <h2 class="panel-h">{d.kind === 'schedule' ? '日程を決めてお知らせ' : 'お知らせ'}</h2>
      {d.kind === 'schedule' && (
        <fieldset class="field-block">
          <legend class="sub-h">決定する日（おすすめ順）</legend>
          <ul class="decide-list">
            {order.map((i) => {
              const s = candidateStats(d, rec.answers)[i];
              return (
                <li key={i}>
                  <label>
                    <input type="radio" name="decide" checked={rec.decided === i} onChange={() => onChange({ ...rec, decided: i })} />
                    <span>{candidateLabel(d.candidates[i])}</span>
                    <span class="muted small">
                      ○{s.yes} △{s.maybe} ×{s.no}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {rec.decided !== null && (
            <button type="button" class="link-btn" onClick={() => onChange({ ...rec, decided: null })}>
              決定を取り消す
            </button>
          )}
        </fieldset>
      )}
      {idx === null ? (
        <Empty>日を選ぶと、お知らせ文とカレンダー（.ics）を作れます。</Empty>
      ) : (
        <>
          <p class="decided-big">
            <span class="muted">決定</span> {longJa(d.candidates[idx].date)} {d.candidates[idx].start && `${d.candidates[idx].start}〜${d.candidates[idx].end ?? ''}`}
          </p>
          <pre class="msg" data-testid="announce">
            {text}
          </pre>
          <div class="btn-col">
            <LineButton class="btn btn-line btn-big" text={text} label="お知らせを LINE で送る" />
            <CopyButton label="お知らせ文をコピー" text={text} />
            <button type="button" class="btn" onClick={ics}>
              カレンダーに追加（.ics）
            </button>
            {d.kind === 'schedule' && (
              <button type="button" class="btn" onClick={onAttendance}>
                この日で出欠確認を作る
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ---- 印刷用 ----

function PrintSheet({ rec }: { rec: EventRecord }) {
  const d = rec.def;
  return (
    <div class="print-only" aria-hidden="true">
      <h1>{d.title}</h1>
      <p>
        {d.kind === 'attendance' ? candidateLabel(d.candidates[0], true) : rec.decided !== null ? `決定: ${candidateLabel(d.candidates[rec.decided], true)}` : `候補 ${d.candidates.length} 件`}
        {d.place && ` ／ ${d.place}`} ／ 回答 {rec.answers.length} 人
      </p>
      <table>
        <thead>
          <tr>
            <th>名前</th>
            {d.kind === 'schedule' && d.candidates.map((c, i) => <th key={i}>{candidateLabel(c)}</th>)}
            {(d.kind === 'attendance' || rec.decided !== null) && <th>出欠</th>}
            {d.options.plus && <th>同伴</th>}
            {d.options.diet && <th>食事</th>}
            {d.options.fee > 0 && <th>会費</th>}
            <th>コメント</th>
          </tr>
        </thead>
        <tbody>
          {rec.answers.map((a) => {
            const st = attendanceOf(a, rec);
            return (
              <tr key={a.rid}>
                <td>{a.name}</td>
                {d.kind === 'schedule' && d.candidates.map((_, i) => <td key={i}>{(a.marks[i] ?? -1) < 0 ? '' : MARK_LABEL[a.marks[i]]}</td>)}
                {(d.kind === 'attendance' || rec.decided !== null) && <td>{st ? STATUS_LABEL[st] : ''}</td>}
                {d.options.plus && <td>{a.plus}</td>}
                {d.options.diet && <td>{a.diet}</td>}
                {d.options.fee > 0 && <td>{rec.paid[a.rid] ? '済' : '□'}</td>}
                <td>{a.comment}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
