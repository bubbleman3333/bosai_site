import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { SIGN_CATEGORIES, SIGN_KIND_LABEL, SIGNS } from '../data/signs';
import { FOREIGN_LANGS, LANG_LABEL_JA, isLang, signText, type Lang } from '../i18n';
import { fill } from '../lib/template';
import { previewZoom, printableArea, setPageSize, type Orientation, type Paper } from '../lib/paper';
import { KEYS, load, save } from '../lib/storage';
import { SignSheet } from './SignSheet';

interface SignSettings {
  signId: string;
  vars: Record<string, Record<string, string>>; // signId -> 変数名 -> 値
  langs: Lang[]; // 日本語以外で表示する言語
  paper: Paper;
  orient: Orientation;
}

const DEFAULTS: SignSettings = { signId: 'no-shoes', vars: {}, langs: [...FOREIGN_LANGS], paper: 'A4', orient: 'portrait' };

function validateSettings(v: unknown): SignSettings | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Partial<SignSettings>;
  const signId = SIGNS.some((s) => s.id === o.signId) ? o.signId! : DEFAULTS.signId;
  const langs = Array.isArray(o.langs) ? FOREIGN_LANGS.filter((l) => o.langs!.some((x) => isLang(x) && x === l)) : DEFAULTS.langs;
  const vars = typeof o.vars === 'object' && o.vars !== null ? (o.vars as SignSettings['vars']) : {};
  return {
    signId,
    vars,
    langs,
    paper: o.paper === 'A5' ? 'A5' : 'A4',
    orient: o.orient === 'landscape' ? 'landscape' : 'portrait',
  };
}

export function SignMaker() {
  const [s, setS] = useState<SignSettings>(() => load(KEYS.sign, DEFAULTS, validateSettings));
  const [query, setQuery] = useState('');
  const sign = SIGNS.find((x) => x.id === s.signId) ?? SIGNS[0];
  const vars = s.vars[sign.id] ?? {};
  const langs: Lang[] = ['ja', ...FOREIGN_LANGS.filter((l) => s.langs.includes(l))];

  useEffect(() => save(KEYS.sign, s), [s]);
  useLayoutEffect(() => setPageSize(s.paper, s.orient), [s.paper, s.orient]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return SIGNS;
    return SIGNS.filter((x) => signText('ja', x.id).title.includes(q) || signText('en', x.id).title.toLowerCase().includes(q.toLowerCase()));
  }, [query]);

  const update = (patch: Partial<SignSettings>) => setS((prev) => ({ ...prev, ...patch }));
  const setVar = (name: string, value: string) =>
    setS((prev) => ({ ...prev, vars: { ...prev.vars, [sign.id]: { ...(prev.vars[sign.id] ?? {}), [name]: value } } }));
  const toggleLang = (l: Lang) =>
    setS((prev) => ({ ...prev, langs: prev.langs.includes(l) ? prev.langs.filter((x) => x !== l) : [...prev.langs, l] }));

  const area = printableArea(s.paper, s.orient);
  const zoom = previewZoom(area.w, s.orient === 'portrait' ? 460 : 620);

  return (
    <div class="sign-maker">
      <aside class="sign-list no-print" aria-label="テンプレート一覧">
        <label class="search">
          <span class="visually-hidden">テンプレートを検索</span>
          <input type="search" placeholder="🔍 テンプレートを検索（例: 現金、Wi-Fi）" value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
        </label>
        <p class="small">{SIGNS.length} 種類のテンプレート</p>
        {SIGN_CATEGORIES.map((cat) => {
          const items = filtered.filter((x) => x.category === cat.id);
          if (items.length === 0) return null;
          return (
            <section key={cat.id}>
              <h3>{cat.ja}</h3>
              <ul>
                {items.map((x) => (
                  <li key={x.id}>
                    <button
                      type="button"
                      class={`sign-item kind-${x.kind} ${x.id === sign.id ? 'selected' : ''}`}
                      aria-pressed={x.id === sign.id}
                      data-sign-id={x.id}
                      onClick={() => update({ signId: x.id })}
                    >
                      <span aria-hidden="true">{x.icon}</span>
                      <span>{fill(signText('ja', x.id).title)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {filtered.length === 0 && <p class="small">該当するテンプレートがありません。</p>}
      </aside>

      <section class="sign-editor">
        <div class="panel no-print">
          <h2>
            <span class={`kind-badge kind-${sign.kind}`}>{SIGN_KIND_LABEL[sign.kind]}</span> {fill(signText('ja', sign.id).title)}
          </h2>

          {sign.vars && (
            <fieldset class="vars">
              <legend>差し込む内容（全言語に反映）</legend>
              {sign.vars.map((v) => (
                <label key={v.name}>
                  <span>{v.label}</span>
                  <input
                    type={v.type === 'time' ? 'time' : v.type === 'number' ? 'number' : 'text'}
                    inputMode={v.type === 'number' ? 'numeric' : undefined}
                    min={v.type === 'number' ? 0 : undefined}
                    placeholder={v.placeholder}
                    value={vars[v.name] ?? ''}
                    data-var={v.name}
                    onInput={(e) => setVar(v.name, e.currentTarget.value)}
                  />
                </label>
              ))}
              <p class="small">空欄のままにすると「＿＿」で印刷され、手書きで記入できます。</p>
            </fieldset>
          )}

          <fieldset class="langs">
            <legend>表示する言語</legend>
            <label>
              <input type="checkbox" checked disabled /> 日本語（常に表示）
            </label>
            {FOREIGN_LANGS.map((l) => (
              <label key={l}>
                <input type="checkbox" checked={s.langs.includes(l)} onChange={() => toggleLang(l)} data-lang={l} /> {LANG_LABEL_JA[l]}
                <span class="review-mark">要ネイティブ確認</span>
              </label>
            ))}
          </fieldset>

          <div class="row">
            <fieldset class="seg">
              <legend>用紙</legend>
              {(['A4', 'A5'] as Paper[]).map((p) => (
                <label key={p}>
                  <input type="radio" name="paper" value={p} checked={s.paper === p} onChange={() => update({ paper: p })} /> {p}
                </label>
              ))}
            </fieldset>
            <fieldset class="seg">
              <legend>向き</legend>
              <label>
                <input type="radio" name="orient" value="portrait" checked={s.orient === 'portrait'} onChange={() => update({ orient: 'portrait' })} /> 縦
              </label>
              <label>
                <input type="radio" name="orient" value="landscape" checked={s.orient === 'landscape'} onChange={() => update({ orient: 'landscape' })} /> 横
              </label>
            </fieldset>
            <button type="button" class="btn btn-primary print-btn" onClick={() => window.print()}>
              🖨 印刷する
            </button>
          </div>
          <p class="small">
            「要ネイティブ確認」の印は画面だけに出て、印刷物には出ません。ブラウザの印刷設定で「余白: デフォルト」「倍率: 100%」にしてください。
          </p>
        </div>

        <div class="preview-wrap">
          <p class="preview-label no-print">
            印刷プレビュー（{s.paper}・{s.orient === 'portrait' ? '縦' : '横'}）
          </p>
          <div class="preview-zoom" style={{ zoom }}>
            <div class="print-target">
              <SignSheet sign={sign} vars={vars} langs={langs} paper={s.paper} orient={s.orient} showReviewMarks />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
