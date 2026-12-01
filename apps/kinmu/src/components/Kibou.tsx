import { useMemo, useState } from 'preact/hooks';
import { monthDays } from '../lib/calendar.ts';
import { applyReplies, makeRequest, parseReplies, replyText, requestHash, type KibouRequest } from '../lib/kibou.ts';
import type { Sheet } from '../lib/types.ts';
import { WEEK_JA } from '../lib/types.ts';
import { copyText, Section } from './ui.tsx';

type Props = { sheet: Sheet; onChange: (s: Sheet) => void; notify: (m: string) => void };

/** 作る人の画面: 受付 URL を作る・返信を取り込む・希望の一覧 */
export function Kibou({ sheet: s, onChange, notify }: Props) {
  const [memo, setMemo] = useState('');
  const [url, setUrl] = useState('');
  const [paste, setPaste] = useState('');
  const [result, setResult] = useState('');
  const pm = new Map(s.patterns.map((p) => [p.id, p]));

  const make = () => {
    const u = new URL(location.href);
    u.search = '';
    u.hash = requestHash(makeRequest(s, memo));
    setUrl(u.href);
  };
  const doImport = () => {
    const replies = parseReplies(paste);
    if (!replies.length) {
      setResult('読み取れる希望がありませんでした。返信用の文字列（KINMU1: で始まる行を含む）か、「山田 3,7,15」の形で貼り付けてください。');
      return;
    }
    const r = applyReplies(s, replies);
    onChange(r.sheet);
    const parts = [];
    if (r.applied.length) parts.push(`${r.applied.join('、')} さんの希望を取り込みました。`);
    if (r.unknown.length) parts.push(`メンバーにいない名前: ${r.unknown.join('、')}（「メンバー」の名前と同じにしてください）`);
    if (r.wrongMonth.length) parts.push(`別の月の希望なので取り込みませんでした: ${r.wrongMonth.join('、')}`);
    setResult(parts.join(' '));
    if (r.applied.length) setPaste('');
  };

  return (
    <>
      <Section
        title="1. 希望休の受付 URL を作る"
        id="kibou-url"
        desc="メンバーに送る URL を作ります。開いた人は自分の名前と希望日を選び、出てきた文字列を LINE やメールで返すだけです。URL には月とメンバー名だけが入り、サーバーには送られません（# より後ろはサーバーに届かない仕組みです）。"
      >
        <label class="field">
          <span>メンバーへのひとこと（締め切りなど。任意）</span>
          <input value={memo} maxLength={200} onInput={(e) => setMemo((e.currentTarget as HTMLInputElement).value)} placeholder="例: 12/20 までに返信してください" />
        </label>
        <button type="button" class="btn primary" onClick={make} disabled={!s.members.length}>
          受付 URL を作る
        </button>
        {url && (
          <div class="url-box">
            <label class="field">
              <span>受付 URL</span>
              <input readOnly value={url} onFocus={(e) => (e.currentTarget as HTMLInputElement).select()} />
            </label>
            <div class="auto-row">
              <button type="button" class="btn" onClick={async () => notify((await copyText(url)) ? 'URL をコピーしました' : 'コピーできませんでした。URL を長押ししてコピーしてください')}>
                URL をコピー
              </button>
              <a class="btn" href={url} target="_blank" rel="noopener">
                受付画面を開いて確かめる
              </a>
            </div>
          </div>
        )}
      </Section>

      <Section title="2. 返ってきた希望を取り込む" id="kibou-import" desc="メンバーから返ってきた文字列を、何人分でもまとめて貼り付けてください。手書きの「山田 3,7,15」「佐藤: 10-12」（休み希望の日）の形も読み取れます。">
        <label class="field">
          <span>返ってきた希望</span>
          <textarea rows={6} value={paste} onInput={(e) => setPaste((e.currentTarget as HTMLTextAreaElement).value)} placeholder={'【希望】2027年1月 山田\n休み希望: 3, 7, 15\nKINMU1:…'} />
        </label>
        <button type="button" class="btn primary" onClick={doImport} disabled={!paste.trim()}>
          取り込む
        </button>
        {result && (
          <p class="note" role="status">
            {result}
          </p>
        )}
      </Section>

      <Section
        title="3. いまの希望"
        id="kibou-list"
        desc="シフト表のマスを選んで K キー（または「希望休」ボタン）でも入れられます。希望休の日は自動作成で勤務になりません。"
        actions={
          <button
            type="button"
            class="btn sm"
            onClick={() => {
              if (confirm('すべての希望を消しますか？')) onChange({ ...s, wishes: Object.fromEntries(s.members.map((m) => [m.id, s.wishes[m.id].map(() => '')])) });
            }}
          >
            希望をすべて消す
          </button>
        }
      >
        <ul class="wish-list">
          {s.members.map((m) => {
            const offs = s.wishes[m.id].map((w, i) => (w === 'off' ? i + 1 : 0)).filter(Boolean);
            const shifts = s.wishes[m.id].map((w, i) => (w && w !== 'off' ? `${i + 1}日 ${pm.get(w)?.name ?? ''}` : '')).filter(Boolean);
            return (
              <li key={m.id}>
                <strong>{m.name}</strong>：休み希望 {offs.length ? offs.map((d) => `${d}日`).join('、') : 'なし'}
                {shifts.length > 0 && <>　勤務の希望 {shifts.join('、')}</>}
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}

/** メンバー側の画面（受付 URL を開いたとき） */
export function KibouForm({ req, base }: { req: KibouRequest; base: string }) {
  const days = useMemo(() => monthDays(req.y, req.m), [req.y, req.m]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('off');
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [comment, setComment] = useState('');
  const [copied, setCopied] = useState('');
  const first = days[0].dow;
  const toggle = (d: number) => setMarks((m) => ({ ...m, [d]: m[d] === kind ? '' : kind }));
  const off = Object.entries(marks).filter(([, v]) => v === 'off').map(([d]) => Number(d));
  const shifts: Record<string, number[]> = {};
  for (const [d, v] of Object.entries(marks)) if (v && v !== 'off') (shifts[v] ??= []).push(Number(d));
  const text = name ? replyText({ v: 1, y: req.y, m: req.m, n: name, o: off.sort((a, b) => a - b), s: shifts, c: comment || undefined }) : '';
  const label = (v: string) => (v === 'off' ? '休' : v);

  return (
    <div class="kibou-form">
      <Section title={`${req.y}年${req.m}月の希望を出す`} id="kf" desc={`「${req.t}」の希望の受付です。入力した内容はこの端末の中だけで使い、送信はされません。最後に出てくる文字列をコピーして、シフトを作る人に送ってください。`}>
        {req.memo && <p class="note">お知らせ: {req.memo}</p>}
        <label class="field">
          <span>あなたの名前</span>
          <select value={name} onChange={(e) => setName((e.currentTarget as HTMLSelectElement).value)}>
            <option value="">選んでください</option>
            {req.n.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <fieldset class="kf-kind">
          <legend>カレンダーで選ぶもの</legend>
          <label class="check">
            <input type="radio" name="kf-kind" checked={kind === 'off'} onChange={() => setKind('off')} />
            休み希望
          </label>
          {req.p.map(([short, pname]) => (
            <label class="check" key={short}>
              <input type="radio" name="kf-kind" checked={kind === short} onChange={() => setKind(short)} />
              {pname}の希望
            </label>
          ))}
        </fieldset>
        <div class="kf-cal" role="group" aria-label={`${req.y}年${req.m}月のカレンダー`}>
          {WEEK_JA.map((w, i) => (
            <span key={w} class={`kf-w dow-${i}`} aria-hidden="true">
              {w}
            </span>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <span key={`b${i}`} aria-hidden="true" />
          ))}
          {days.map((d) => {
            const v = marks[d.day] ?? '';
            return (
              <button
                type="button"
                key={d.day}
                class={`kf-d dow-${d.dow} ${d.holiday ? 'hol' : ''} ${v ? 'on' : ''}`}
                aria-pressed={!!v}
                onClick={() => toggle(d.day)}
              >
                <span class="sr">{req.m}月</span>
                <span class="kf-n">{d.day}</span>
                <span class="sr">
                  日（{WEEK_JA[d.dow]}
                  {d.holiday ? `・${d.holiday}` : ''}）
                </span>
                {v && <span class="kf-m">{label(v)}</span>}
                {v && <span class="sr">{v === 'off' ? 'み希望' : 'の希望'}</span>}
              </button>
            );
          })}
        </div>
        <label class="field">
          <span>ひとこと（任意）</span>
          <input value={comment} maxLength={100} onInput={(e) => setComment((e.currentTarget as HTMLInputElement).value)} placeholder="例: 午前だけなら入れます" />
        </label>
        {name ? (
          <div class="reply">
            <label class="field">
              <span>返信用の文字列（これをコピーして送ってください）</span>
              <textarea readOnly rows={5} value={text} />
            </label>
            <button
              type="button"
              class="btn primary"
              onClick={async () => setCopied((await copyText(text)) ? 'コピーしました。LINE やメールに貼り付けて送ってください。' : 'コピーできませんでした。上の文字列を長押しして選んでください。')}
            >
              返信用の文字列をコピー
            </button>
            <p role="status" class="note">
              {copied}
            </p>
          </div>
        ) : (
          <p class="note">名前を選ぶと、返信用の文字列が出ます。</p>
        )}
        <p class="small">
          <a href={base}>シフト表を自分でも作る（Kinmu のトップへ）</a>
        </p>
      </Section>
    </div>
  );
}
