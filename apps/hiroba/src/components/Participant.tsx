/** 参加者の画面: イベントの内容を見て回答し、回答コードを幹事に返す */
import { useEffect, useState } from 'preact/hooks';
import { answerUrl, candidatesVersion, encodeAnswer, LIMITS, randomId } from '../lib/codec.ts';
import { daysUntil, longJa } from '../lib/date.ts';
import { buildIcs, fileName } from '../lib/ics.ts';
import { answerReplyText, candidateLabel, MARK_LABEL, STATUS_LABEL } from '../lib/text.ts';
import type { Answer, EventDef, Mark, MyAnswer, Status } from '../lib/types.ts';
import { AdSlot } from './AdSlot.tsx';
import { CopyButton, LineButton, ShareButton, appRoot, download, toast } from './ui.tsx';

type Props = {
  def: EventDef;
  mine?: MyAnswer;
  lastName: string;
  isOwner: boolean;
  onOpenOwner: () => void;
  onAnswered: (a: Answer) => void;
  onImportOwn: (a: Answer) => void;
};

const MARKS: Array<{ v: Mark; label: string; aria: string }> = [
  { v: 2, label: '○', aria: '○ 参加できる' },
  { v: 1, label: '△', aria: '△ 調整すれば' },
  { v: 0, label: '×', aria: '× 参加できない' },
];

export function EventSummary({ def }: { def: EventDef }) {
  const left = def.deadline ? daysUntil(def.deadline) : null;
  return (
    <div class="ev-summary">
      <p class={`kind-badge ${def.kind}`}>{def.kind === 'schedule' ? '日程調整' : '出欠確認'}</p>
      <h2 class="view-h">{def.title}</h2>
      <dl class="facts">
        {def.kind === 'attendance' && (
          <div>
            <dt>日時</dt>
            <dd>{candidateLabel(def.candidates[0], true)}</dd>
          </div>
        )}
        {def.place && (
          <div>
            <dt>場所</dt>
            <dd>{def.place}</dd>
          </div>
        )}
        {def.host && (
          <div>
            <dt>幹事</dt>
            <dd>{def.host}</dd>
          </div>
        )}
        {def.options.fee > 0 && (
          <div>
            <dt>会費</dt>
            <dd>{def.options.fee.toLocaleString('ja-JP')}円</dd>
          </div>
        )}
        {def.deadline && (
          <div>
            <dt>締め切り</dt>
            <dd>
              {longJa(def.deadline)}
              {left !== null && <span class={`left${left < 0 ? ' over' : ''}`}>{left > 0 ? `あと ${left} 日` : left === 0 ? '今日まで' : '締め切りを過ぎています'}</span>}
            </dd>
          </div>
        )}
      </dl>
      {def.memo && <p class="memo">{def.memo}</p>}
    </div>
  );
}

export function Participant({ def, mine, lastName, isOwner, onOpenOwner, onAnswered, onImportOwn }: Props) {
  const prev = mine?.answer;
  const n = def.kind === 'schedule' ? def.candidates.length : 0;
  const [name, setName] = useState(prev?.name ?? lastName);
  const [marks, setMarks] = useState<Mark[]>(() => Array.from({ length: n }, (_, i) => prev?.marks[i] ?? -1));
  const [status, setStatus] = useState<Status | null>(prev?.status ?? null);
  const [plus, setPlus] = useState(prev?.plus ?? 0);
  const [diet, setDiet] = useState(prev?.diet ?? '');
  const [comment, setComment] = useState(prev?.comment ?? '');
  const [done, setDone] = useState<{ a: Answer; code: string } | null>(null);
  const [editing, setEditing] = useState(!prev);
  const [err, setErr] = useState('');

  // 回答済みなら最初は結果（回答コード）を出す
  useEffect(() => {
    if (prev && !done) encodeAnswer(prev).then((code) => setDone({ a: prev, code }));
  }, []);

  const setMark = (i: number, v: Mark) => setMarks(marks.map((m, k) => (k === i ? v : m)));
  const setAll = (v: Mark) => setMarks(marks.map(() => v));

  const submit = async (e: Event) => {
    e.preventDefault();
    const nm = name.trim();
    const problem = !nm
      ? '名前を入れてください'
      : def.kind === 'schedule' && marks.every((m) => m < 0)
        ? '候補に ○△× をつけてください'
        : def.kind === 'attendance' && !status
          ? '参加・不参加・未定から選んでください'
          : '';
    if (problem) {
      setErr(problem);
      requestAnimationFrame(() => document.getElementById('answer-err')?.focus());
      return;
    }
    setErr('');
    // 同じ名前で回答し直すときは同じ回答者 ID（幹事側で上書きされる）
    const rid = prev && prev.name === nm ? prev.rid : randomId(6);
    const a: Answer = {
      eventId: def.id,
      rid,
      name: nm.slice(0, LIMITS.name),
      marks: def.kind === 'schedule' ? marks : [],
      status: def.kind === 'attendance' ? status : null,
      plus: def.options.plus ? plus : 0,
      diet: def.options.diet ? diet.trim().slice(0, LIMITS.diet) : '',
      comment: comment.trim().slice(0, LIMITS.comment),
      t: Math.floor(Date.now() / 1000),
      cv: def.kind === 'schedule' ? candidatesVersion(def.candidates) : '',
    };
    const code = await encodeAnswer(a);
    onAnswered(a);
    setDone({ a, code });
    setEditing(false);
    requestAnimationFrame(() => document.getElementById('done-h')?.focus());
  };

  const page = appRoot();
  const icsFor = () => {
    const c = def.candidates[0];
    download(fileName(def.candidates[0].date, 'ics'), buildIcs({ uid: def.id, title: def.title, candidate: c, place: def.place, description: def.memo, url: page }), 'text/calendar;charset=utf-8');
  };

  return (
    <div class="view participant">
      <section class="card">
        <EventSummary def={def} />
        {isOwner && (
          <p class="note owner-note">
            あなたが幹事のイベントです。{' '}
            <button type="button" class="link-btn" onClick={onOpenOwner}>
              幹事の画面を開く
            </button>
          </p>
        )}
      </section>

      {!editing && !done ? (
        <p class="card muted">読み込んでいます…</p>
      ) : done && !editing ? (
        <section class="card done" aria-labelledby="done-h">
          <h2 id="done-h" class="view-h" tabIndex={-1}>
            回答できました。幹事さんに送ってください
          </h2>
          <ol class="mini-steps">
            <li>下の「LINE で幹事に送る」を押す</li>
            <li>幹事さん（またはグループ）を選んで送信</li>
          </ol>
          <p class="muted">サーバーを使わない仕組みなので、送るまで幹事さんには届きません。</p>
          <div class="code-box">
            <span class="code-label">回答コード</span>
            <code data-testid="answer-code">{done.code}</code>
          </div>
          <div class="btn-col">
            <LineButton class="btn btn-line btn-big" label="LINE で幹事に送る" text={answerReplyText(def, done.a, done.code, answerUrl(page, done.code))} />
            <CopyButton class="btn" label="メッセージをコピー" text={answerReplyText(def, done.a, done.code, answerUrl(page, done.code))} done="回答のメッセージをコピーしました" />
            <CopyButton class="btn" label="回答コードだけコピー" text={done.code} done="回答コードをコピーしました" />
            <ShareButton title={`【回答】${def.title}`} text={answerReplyText(def, done.a, done.code, answerUrl(page, done.code))} />
          </div>
          <MyAnswerTable def={def} a={done.a} />
          <div class="btn-row">
            <button type="button" class="btn" onClick={() => setEditing(true)}>
              回答を修正する
            </button>
            {def.kind === 'attendance' && (
              <button type="button" class="btn" onClick={icsFor}>
                カレンダーに追加（.ics）
              </button>
            )}
            {isOwner && (
              <button type="button" class="btn" onClick={() => (onImportOwn(done.a), toast('自分の回答を取り込みました'))}>
                自分のイベントに取り込む
              </button>
            )}
          </div>
          <AdSlot />
        </section>
      ) : (
        <form class="card form" onSubmit={submit} noValidate aria-labelledby="answer-h">
          <h2 id="answer-h" class="view-h">
            回答する
          </h2>
          <label class="field">
            <span class="label">
              お名前 <span class="req">必須</span>
            </span>
            <input type="text" value={name} maxLength={LIMITS.name} autoComplete="name" onInput={(e) => setName((e.target as HTMLInputElement).value)} />
          </label>

          {def.kind === 'schedule' ? (
            <fieldset class="field-block">
              <legend class="sub-h">都合を選んでください</legend>
              <div class="all-row">
                <button type="button" class="link-btn" onClick={() => setAll(2)}>
                  すべて ○
                </button>
                <button type="button" class="link-btn" onClick={() => setAll(0)}>
                  すべて ×
                </button>
              </div>
              <ul class="mark-list">
                {def.candidates.map((c, i) => (
                  <li key={i} class={`mark-row m${marks[i]}`}>
                    <span class="mark-date" id={`cand-${i}`}>
                      {candidateLabel(c)}
                    </span>
                    <span class="marks" role="radiogroup" aria-labelledby={`cand-${i}`}>
                      {MARKS.filter((m) => m.v !== 1 || def.options.maybe).map((m) => (
                        <label class={`mark mark-${m.v}`} key={m.v}>
                          <input type="radio" name={`m${i}`} checked={marks[i] === m.v} onChange={() => setMark(i, m.v)} aria-label={`${candidateLabel(c)}: ${m.aria}`} />
                          <span aria-hidden="true">{m.label}</span>
                        </label>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : (
            <fieldset class="field-block">
              <legend class="sub-h">出欠</legend>
              <div class="status-row">
                {(['yes', 'maybe', 'no'] as Status[]).map((s) => (
                  <label class={`status st-${s}`} key={s}>
                    <input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} />
                    <span>{STATUS_LABEL[s]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {def.options.plus && (
            <div class="field">
              <span class="label" id="plus-l">
                同伴の人数（自分以外）
              </span>
              <div class="stepper" role="group" aria-labelledby="plus-l">
                <button type="button" class="icon-btn" aria-label="1 人減らす" onClick={() => setPlus(Math.max(0, plus - 1))}>
                  −
                </button>
                <output aria-live="polite">{plus} 人</output>
                <button type="button" class="icon-btn" aria-label="1 人増やす" onClick={() => setPlus(Math.min(LIMITS.plus, plus + 1))}>
                  ＋
                </button>
              </div>
            </div>
          )}
          {def.options.diet && (
            <label class="field">
              <span class="label">食事の希望・アレルギー（任意）</span>
              <input type="text" value={diet} maxLength={LIMITS.diet} placeholder="例 えびアレルギー、お酒は飲めません" onInput={(e) => setDiet((e.target as HTMLInputElement).value)} />
            </label>
          )}
          <label class="field">
            <span class="label">コメント（任意）</span>
            <input type="text" value={comment} maxLength={LIMITS.comment} onInput={(e) => setComment((e.target as HTMLInputElement).value)} />
          </label>
          {err && (
            <p class="error" role="alert" id="answer-err" tabIndex={-1}>
              {err}
            </p>
          )}
          <div class="actionbar">
            {done && (
              <button type="button" class="btn" onClick={() => setEditing(false)}>
                やめる
              </button>
            )}
            <button type="submit" class="btn btn-primary">
              {prev ? '回答を更新する' : '回答する'}
            </button>
          </div>
          <p class="muted small">入力した内容はサーバーに送られません。次の画面の「回答コード」を幹事さんに送ると届きます。</p>
        </form>
      )}
    </div>
  );
}

function MyAnswerTable({ def, a }: { def: EventDef; a: Answer }) {
  return (
    <details class="my-answer">
      <summary>回答の内容</summary>
      <ul>
        {def.kind === 'schedule'
          ? def.candidates.map((c, i) => (
              <li key={i}>
                <span class={`mk mk${a.marks[i]}`}>{(a.marks[i] ?? -1) < 0 ? '－' : MARK_LABEL[a.marks[i]]}</span> {candidateLabel(c)}
              </li>
            ))
          : a.status && <li>{STATUS_LABEL[a.status]}</li>}
        {a.plus > 0 && <li>同伴 {a.plus} 人</li>}
        {a.diet && <li>食事: {a.diet}</li>}
        {a.comment && <li>コメント: {a.comment}</li>}
      </ul>
    </details>
  );
}
