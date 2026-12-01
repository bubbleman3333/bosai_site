import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { AUDIENCES, DEFAULT_KEISHOU, POLITENESS, PURPOSES, SLOT_LABEL, purposeById, type Audience, type Politeness, type Purpose, type SlotKey } from '../data/mail.ts';
import { SECTIONS, ZERO, bodyText, buildMail, fullText, missingSlots, subjectText, usedSlots, variantCount, type Built, type Section, type Seg as MSeg, type Values, type Variants } from '../lib/mail.ts';
import { checkText } from '../lib/check.ts';
import { KEYS, loadMail, newId, write } from '../lib/storage.ts';
import { CheckResult, Counter } from './CheckResult.tsx';
import { CopyBtn, FavBtn, Seg } from './ui.tsx';

const isPurpose = (x?: string): x is Purpose => !!x && PURPOSES.some((p) => p.id === x);
const isAud = (x?: string): x is Audience => !!x && AUDIENCES.some((a) => a.v === x);
const isLevel = (x?: string): x is Politeness => !!x && POLITENESS.some((a) => a.v === x);

const dropTask = (v: Values): Values => {
  const { youken: _y, nichiji: _n, ...rest } = v;
  void _y;
  void _n;
  return rest;
};

const SECTION_LABEL: Record<Section, string> = { subject: '件名', opening: '書き出し', body: '本文', closing: '結び' };

function Segs({ segs }: { segs: MSeg[] }) {
  return (
    <>
      {segs.map((s, i) =>
        s.slot ? (
          <mark key={i} class={`slot${s.filled ? ' is-filled' : ''}`} data-slot={s.slot}>
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

function SlotField({ k, label, value, placeholder, onInput }: { k: SlotKey; label: string; value: string; placeholder: string; onInput: (v: string) => void }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <input id={id} type="text" value={value} placeholder={placeholder} autoComplete="off" data-testid={`slot-${k}`} onInput={(e) => onInput((e.target as HTMLInputElement).value)} />
    </div>
  );
}

export function Mail({ mode }: { mode?: string }) {
  const app = useApp();
  const saved = useMemo(() => loadMail(), []);
  const [purpose, setPurpose] = useState<Purpose>(isPurpose(mode) ? mode : isPurpose(saved.purpose) ? saved.purpose : 'orei');
  const [audience, setAudience] = useState<Audience>(isAud(saved.audience) ? saved.audience : 'gai');
  const [level, setLevel] = useState<Politeness>(isLevel(saved.level) ? saved.level : 'teinei');
  const [variants, setVariants] = useState<Variants>(ZERO);
  // 用件と日付は目的ごとに意味が変わるので、前回と違う目的で開いたときは引き継がない
  const [values, setValues] = useState<Values>(() => (purpose === saved.purpose ? (saved.values ?? {}) : dropTask(saved.values ?? {})));
  const [withSig, setWithSig] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const p = purposeById(purpose)!;
  const choice = { purpose, audience, level, variants };
  const vals: Values = { ...values, keishou: values.keishou ?? DEFAULT_KEISHOU[audience] };
  const built: Built = buildMail(choice, vals);
  const missing = missingSlots(built);
  const slots = usedSlots(choice);

  useEffect(() => {
    write(KEYS.mail, { purpose, audience, level, values });
  }, [purpose, audience, level, values]);

  useEffect(() => {
    if (editing !== null) editorRef.current?.focus();
  }, [editing !== null]);

  const setVal = (k: SlotKey, v: string) => setValues({ ...values, [k]: v });
  const changeAudience = (a: Audience) => {
    // 敬称を初期値のままにしていたら、相手に合わせて切りかえる
    if (values.keishou === undefined || values.keishou === DEFAULT_KEISHOU[audience]) {
      const { keishou: _drop, ...rest } = values;
      void _drop;
      setValues(rest);
    }
    setAudience(a);
    setVariants(ZERO);
  };
  const next = (s: Section) => setVariants({ ...variants, [s]: (variants[s] + 1) % variantCount(p, audience, s) });
  const nextAll = () => setVariants(Object.fromEntries(SECTIONS.map((s) => [s, (variants[s] + 1) % variantCount(p, audience, s)])) as Variants);

  const body = bodyText(built, withSig);
  const subject = subjectText(built);
  const all = `件名: ${subject}\n\n${body}`;
  const favName = `${p.label}のメール`;

  const placeholder = (k: SlotKey): string => {
    const ex: Partial<Record<SlotKey, string>> = {
      aiteKaisha: '例: 株式会社サンプル',
      aiteBusho: '例: 営業部（省略可）',
      aiteName: audience === 'gai' ? '例: 田中' : '例: 佐藤',
      keishou: audience === 'gai' ? '例: 様' : '例: さん、部長',
      jibunKaisha: '例: 株式会社テスト',
      jibunBusho: '例: 総務部（省略可）',
      jibunName: '例: 山田',
      youken: `例: ${p.youken.example}`,
      nichiji: `例: ${p.nichiji.example}`,
    };
    return ex[k] ?? '';
  };
  const label = (k: SlotKey) => (k === 'youken' ? p.youken.label : k === 'nichiji' ? p.nichiji.label : k === 'keishou' ? '敬称・役職' : SLOT_LABEL[k]);

  const block = (segs: MSeg[], s?: Section) => (
    <div class="mail-block" data-section={s}>
      <p class="mail-text">
        <Segs segs={segs} />
      </p>
      {s && variantCount(p, audience, s) > 1 && (
        <button type="button" class="link-btn alt-btn" onClick={() => next(s)} aria-label={`${SECTION_LABEL[s]}を別の言い方にする`}>
          ↻ 別の言い方
        </button>
      )}
    </div>
  );

  return (
    <div class="mail">
      <Seg<Purpose> label="目的" name="purpose" value={purpose} options={PURPOSES.map((x) => ({ v: x.id, label: x.label }))} onChange={(v) => (setPurpose(v), setValues(dropTask(values)), setVariants(ZERO), setEditing(null))} />
      <p class="hint small">{p.hint}</p>
      <div class="grid2">
        <Seg<Audience> label="相手" name="audience" value={audience} options={AUDIENCES} onChange={changeAudience} />
        <Seg<Politeness> label="丁寧さ" name="level" value={level} options={POLITENESS} onChange={setLevel} />
      </div>

      <details class="card slots" open>
        <summary>
          差し込み欄（名前・用件・日付）
          {missing.length > 0 && <span class="badge">未入力 {missing.length}</span>}
        </summary>
        <p class="small muted">入力した内容は文例にすぐ反映されます。自分の会社名と名前は端末に残るので、次からは入力不要です。</p>
        <div class="slot-grid">
          {slots.map((k) => (
            <SlotField key={k} k={k} label={label(k)} value={k === 'keishou' ? (vals.keishou ?? '') : (values[k] ?? '')} placeholder={placeholder(k)} onInput={(v) => setVal(k, v)} />
          ))}
        </div>
      </details>

      <section class="card mail-preview" aria-labelledby="mail-preview-h" data-testid="mail-preview">
        <div class="preview-head">
          <h3 id="mail-preview-h">
            {p.label}のメール（{AUDIENCES.find((a) => a.v === audience)!.label}・{POLITENESS.find((x) => x.v === level)!.label}）
          </h3>
          <button type="button" class="btn small ghost" onClick={nextAll} data-testid="mail-more">
            ↻ ほかの案
          </button>
        </div>
        {missing.length > 0 && (
          <p class="warn warn-warn small" data-testid="mail-missing">
            未入力: {missing.map((k) => label(k)).join('・')}（【】のまま残っています）
          </p>
        )}
        <div class="mail-subject">
          <span class="subject-label">件名</span>
          <span class="subject-text" data-testid="mail-subject">
            <Segs segs={built.subject} />
          </span>
          {variantCount(p, audience, 'subject') > 1 && (
            <button type="button" class="link-btn alt-btn" onClick={() => next('subject')} aria-label="件名を別の言い方にする">
              ↻ 別の言い方
            </button>
          )}
        </div>
        <div class="mail-body" data-testid="mail-body">
          {block(built.atena)}
          {block(built.opening, 'opening')}
          {block(built.body, 'body')}
          {block(built.closing, 'closing')}
          {withSig && block(built.signature)}
        </div>
        <label class="check">
          <input type="checkbox" checked={withSig} onChange={(e) => setWithSig((e.target as HTMLInputElement).checked)} />
          署名を入れる
        </label>
        <Counter text={body} testId="mail-count" />
        <div class="actions">
          <CopyBtn text={body} label="本文をコピー" primary small={false} testId="copy-body" />
          <CopyBtn text={subject} label="件名をコピー" testId="copy-subject" />
          <CopyBtn text={all} label="件名と本文をコピー" testId="copy-all" />
          <button type="button" class="btn small" onClick={() => setEditing(fullText(built, withSig))} data-testid="mail-edit">
            <span aria-hidden="true">✎</span> 編集して仕上げる
          </button>
          <FavBtn text={all} from={favName} name={favName} />
        </div>
      </section>

      {editing !== null && (
        <section class="card editor" aria-labelledby="mail-editor-h">
          <h3 id="mail-editor-h">編集して仕上げる</h3>
          <p class="small muted">自由に書きかえられます。敬語のチェックと文字数がその場で変わります。（上の条件を変えても、ここの文はそのままです）</p>
          <div class="field">
            <label for="mail-editor">メールの文</label>
            <textarea id="mail-editor" ref={editorRef} rows={14} value={editing} data-testid="mail-editor" onInput={(e) => setEditing((e.target as HTMLTextAreaElement).value)} />
          </div>
          <Counter text={editing} testId="editor-count" />
          <div class="actions">
            <CopyBtn text={editing} label="コピー" primary small={false} />
            <button
              type="button"
              class="btn"
              onClick={() => {
                app.saveDraft({ id: newId(), title: `${p.label}（${subjectText(built).slice(0, 20)}）`, text: editing, at: Date.now() });
                app.notify('「保存」タブに保存しました');
              }}
            >
              <span aria-hidden="true">💾</span> 保存
            </button>
            <button type="button" class="btn ghost" onClick={() => setEditing(null)}>
              閉じる
            </button>
          </div>
          <CheckResult text={editing} findings={checkText(editing)} onChange={setEditing} testId="editor-findings" />
        </section>
      )}
    </div>
  );
}

