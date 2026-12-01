/** イベントの作成・編集 */
import { useState } from 'preact/hooks';
import { LIMITS, randomId } from '../lib/codec.ts';
import { addDays, isHm, isYmd, todayJst } from '../lib/date.ts';
import { sortCandidates } from '../lib/event.ts';
import { parseInvitees } from '../lib/tally.ts';
import { TEMPLATES, templateById } from '../lib/templates.ts';
import type { Candidate, EventDef, EventKind, EventOptions, EventRecord } from '../lib/types.ts';
import { CandidatePicker } from './CandidatePicker.tsx';
import { Switch } from './ui.tsx';

type Props = {
  /** 編集するとき */
  record?: EventRecord;
  tpl?: string;
  onSave: (def: EventDef, invitees: string[]) => void;
  onCancel: () => void;
};

export function EventForm({ record, tpl, onSave, onCancel }: Props) {
  const init = record?.def;
  const t0 = templateById(tpl) ?? TEMPLATES[0];
  const [tplId, setTplId] = useState(init ? '' : t0.id);
  const [kind, setKind] = useState<EventKind>(init?.kind ?? t0.kind);
  const [title, setTitle] = useState(init?.title ?? t0.title);
  const [host, setHost] = useState(init?.host ?? '');
  const [place, setPlace] = useState(init?.place ?? '');
  const [memo, setMemo] = useState(init?.memo ?? t0.memo);
  const [deadline, setDeadline] = useState(init?.deadline ?? '');
  const [cands, setCands] = useState<Candidate[]>(init?.kind === 'schedule' ? init.candidates : []);
  const one = init?.kind === 'attendance' ? init.candidates[0] : undefined;
  const [date, setDate] = useState(one?.date ?? addDays(todayJst(), 14));
  const [start, setStart] = useState(one ? (one.start ?? '') : t0.start);
  const [end, setEnd] = useState(one ? (one.end ?? '') : t0.end);
  const [opts, setOpts] = useState<EventOptions>(init?.options ?? t0.options);
  const [fee, setFee] = useState(String(init?.options.fee || t0.options.fee || ''));
  const [invitees, setInvitees] = useState((record?.invitees ?? []).join('\n'));
  const [err, setErr] = useState('');

  const tplDefaults = templateById(tplId) ?? t0;

  const pickTemplate = (id: string) => {
    const t = templateById(id)!;
    setTplId(id);
    setKind(t.kind);
    setTitle(t.title);
    setMemo(t.memo);
    setStart(t.start);
    setEnd(t.end);
    setOpts(t.options);
    setFee(t.options.fee ? String(t.options.fee) : '');
  };

  const submit = (e: Event) => {
    e.preventDefault();
    const feeN = fee.trim() ? Number(fee.normalize('NFKC').replace(/[,円\s]/g, '')) : 0;
    let candidates: Candidate[];
    if (kind === 'schedule') candidates = sortCandidates(cands);
    else candidates = [start ? { date, start, ...(end ? { end } : {}) } : { date }];
    const problem = !title.trim()
      ? 'タイトルを入れてください'
      : kind === 'schedule' && !candidates.length
        ? '候補日を 1 つ以上選んでください（カレンダーの日付をタップ）'
        : kind === 'attendance' && !isYmd(date)
          ? '日付を入れてください'
          : kind === 'attendance' && ((start && !isHm(start)) || (end && !isHm(end)))
            ? '時刻の書き方を確かめてください（例 19:00）'
            : deadline && !isYmd(deadline)
              ? '締め切りの日付を確かめてください'
              : !Number.isSafeInteger(feeN) || feeN < 0 || feeN > LIMITS.fee
                ? '会費は 0〜1,000,000 円の整数で入れてください'
                : '';
    if (problem) {
      setErr(problem);
      requestAnimationFrame(() => document.getElementById('form-err')?.focus());
      return;
    }
    const def: EventDef = {
      id: init?.id ?? randomId(8),
      kind,
      title: title.trim().slice(0, LIMITS.title),
      host: host.trim().slice(0, LIMITS.host),
      place: place.trim().slice(0, LIMITS.place),
      memo: memo.trim().slice(0, LIMITS.memo),
      deadline,
      candidates,
      options: { ...opts, maybe: kind === 'schedule' ? opts.maybe : false, fee: feeN },
      createdAt: init?.createdAt ?? Date.now(),
    };
    onSave(def, parseInvitees(invitees));
  };

  return (
    <form class="card form" onSubmit={submit} noValidate>
      <h2 class="view-h">{init ? 'イベントを編集' : 'イベントを作る'}</h2>
      {init && <p class="note">候補日を変えたら、URL を送り直してください。取り込み済みの回答は日時で引き継ぎます。</p>}
      {!init && (
        <fieldset class="tpls">
          <legend>テンプレート</legend>
          <div class="tpl-grid">
            {TEMPLATES.map((t) => (
              <label class="tpl" key={t.id}>
                <input type="radio" name="tpl" value={t.id} checked={tplId === t.id} onChange={() => pickTemplate(t.id)} />
                <span class="tpl-emoji" aria-hidden="true">
                  {t.emoji}
                </span>
                <span>{t.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset class="seg-field">
        <legend>種類</legend>
        <div class="seg">
          <label>
            <input type="radio" name="kind" checked={kind === 'schedule'} onChange={() => setKind('schedule')} />
            <span>日程調整（候補日に ○△×）</span>
          </label>
          <label>
            <input type="radio" name="kind" checked={kind === 'attendance'} onChange={() => setKind('attendance')} />
            <span>出欠確認（日時は決定ずみ）</span>
          </label>
        </div>
      </fieldset>

      <label class="field">
        <span class="label">
          タイトル <span class="req">必須</span>
        </span>
        <input type="text" value={title} maxLength={LIMITS.title} onInput={(e) => setTitle((e.target as HTMLInputElement).value)} />
      </label>

      {kind === 'schedule' ? (
        <section class="field-block" aria-labelledby="cand-h">
          <h3 id="cand-h" class="sub-h">
            候補日 <span class="req">必須</span>
          </h3>
          <CandidatePicker value={cands} onChange={setCands} defaultStart={tplDefaults.start} defaultEnd={tplDefaults.end} />
        </section>
      ) : (
        <fieldset class="field-block">
          <legend class="sub-h">日時</legend>
          <div class="time-row">
            <label>
              日付
              <input type="date" value={date} onInput={(e) => setDate((e.target as HTMLInputElement).value)} />
            </label>
            <label>
              開始
              <input type="time" value={start} onInput={(e) => setStart((e.target as HTMLInputElement).value)} />
            </label>
            <label>
              終了
              <input type="time" value={end} onInput={(e) => setEnd((e.target as HTMLInputElement).value)} />
            </label>
          </div>
        </fieldset>
      )}

      <div class="two">
        <label class="field">
          <span class="label">場所（任意）</span>
          <input type="text" value={place} maxLength={LIMITS.place} onInput={(e) => setPlace((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span class="label">幹事の名前（任意）</span>
          <input type="text" value={host} maxLength={LIMITS.host} autoComplete="name" onInput={(e) => setHost((e.target as HTMLInputElement).value)} />
        </label>
      </div>
      <label class="field">
        <span class="label">参加者へのメッセージ（任意）</span>
        <textarea rows={3} value={memo} maxLength={LIMITS.memo} onInput={(e) => setMemo((e.target as HTMLTextAreaElement).value)} />
      </label>
      <div class="two">
        <label class="field">
          <span class="label">回答の締め切り（任意）</span>
          <input type="date" value={deadline} onInput={(e) => setDeadline((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span class="label">会費（1 人・円。任意）</span>
          <input type="text" inputMode="numeric" value={fee} placeholder="例 4000" onInput={(e) => setFee((e.target as HTMLInputElement).value)} />
        </label>
      </div>

      <fieldset class="field-block">
        <legend class="sub-h">参加者に聞くこと</legend>
        {kind === 'schedule' && <Switch label="△（調整すれば行ける）を使う" checked={opts.maybe} onChange={(v) => setOpts({ ...opts, maybe: v })} />}
        <Switch label="同伴の人数を聞く" hint="家族・友人を連れてくる人数" checked={opts.plus} onChange={(v) => setOpts({ ...opts, plus: v })} />
        <Switch label="食事の希望・アレルギーを聞く" checked={opts.diet} onChange={(v) => setOpts({ ...opts, diet: v })} />
      </fieldset>

      <label class="field">
        <span class="label">参加予定者（任意・この端末だけに保存）</span>
        <textarea rows={3} value={invitees} placeholder={'1 行に 1 人、または「、」区切り\n例: 佐藤、鈴木、高橋'} onInput={(e) => setInvitees((e.target as HTMLTextAreaElement).value)} />
        <small class="hint">入れておくと、まだ回答していない人の一覧が出ます。参加者には送られません。</small>
      </label>

      {err && (
        <p class="error" role="alert" id="form-err" tabIndex={-1}>
          {err}
        </p>
      )}
      <div class="actionbar">
        <button type="button" class="btn" onClick={onCancel}>
          やめる
        </button>
        <button type="submit" class="btn btn-primary">
          {init ? '保存する' : '作成して共有へ'}
        </button>
      </div>
    </form>
  );
}
