import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { SIGN_CATEGORIES, SIGN_KIND_LABEL, SIGNS } from '../data/signs';
import { FOREIGN_LANGS, LANG_LABEL_JA, signText, type Lang } from '../i18n';
import { fill } from '../lib/template';
import { previewZoom, printableArea, setPageSize, type Orientation, type Paper } from '../lib/paper';
import { templateBlock, type SignDoc } from '../lib/signDoc';
import type { StateProps } from '../lib/appTypes';
import { profileValue } from '../lib/signVars';
import { SignSheet } from './SignSheet';

interface SignSettings {
  signId: string;
  langs: Lang[]; // 日本語以外で表示する言語
  paper: Paper;
  orient: Orientation;
}

export function SignMaker({ state, setState }: StateProps) {
  const draft = state.draft;
  const first = draft.blocks[0];
  const block = first.type === 'template' ? first : templateBlock('no-shoes');
  const s: SignSettings = { signId: block.templateId, langs: draft.langs, paper: draft.paper, orient: draft.orientation };
  const [query, setQuery] = useState('');
  const sign = SIGNS.find((x) => x.id === s.signId) ?? SIGNS[0];
  const vars = block.vars;

  useLayoutEffect(() => setPageSize(s.paper, s.orient), [s.paper, s.orient]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return SIGNS;
    return SIGNS.filter((x) => signText('ja', x.id).title.includes(q) || signText('en', x.id).title.toLowerCase().includes(q.toLowerCase()));
  }, [query]);

  const setDraft = (fn: (d: SignDoc) => SignDoc) => setState((st) => ({ ...st, draft: fn(st.draft) }));
  const update = (patch: Partial<SignSettings>) =>
    setDraft((d) => ({
      ...d,
      blocks: patch.signId ? [templateBlock(patch.signId)] : d.blocks,
      paper: patch.paper ?? d.paper,
      orientation: patch.orient ?? d.orientation,
    }));
  const setVar = (name: string, value: string) =>
    setDraft((d) => {
      const b = d.blocks[0];
      if (b.type !== 'template') return d;
      return { ...d, blocks: [{ ...b, vars: { ...b.vars, [name]: value } }, ...d.blocks.slice(1)] };
    });
  const setWifiQr = (on: boolean) =>
    setDraft((d) => {
      const b = d.blocks[0];
      if (b.type !== 'template') return d;
      return { ...d, blocks: [{ ...b, wifiQr: on }, ...d.blocks.slice(1)] };
    });
  const toggleLang = (l: Lang) =>
    setDraft((d) => ({ ...d, langs: d.langs.includes(l) ? d.langs.filter((x) => x !== l) : [...d.langs, l] }));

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
                    placeholder={profileValue(state.profile, v.profileKey) || v.placeholder}
                    value={vars[v.name] ?? ''}
                    data-var={v.name}
                    onInput={(e) => setVar(v.name, e.currentTarget.value)}
                  />
                  {v.profileKey && profileValue(state.profile, v.profileKey) && !(vars[v.name] ?? '').trim() && (
                    <small class="from-profile">店舗情報の値（{profileValue(state.profile, v.profileKey)}）が入ります</small>
                  )}
                </label>
              ))}
              <p class="small">
                空欄のままにすると、<a href="#/shop">店舗情報</a>の値が入ります。店舗情報もなければ「＿＿」で印刷され、手書きで記入できます。
              </p>
              {sign.id === 'wifi' && (
                <label class="toggle">
                  <input type="checkbox" checked={block.wifiQr === true} onChange={(e) => setWifiQr(e.currentTarget.checked)} data-testid="wifi-qr-toggle" /> 接続用 QR
                  を入れる（カメラで読むと Wi-Fi に接続できます。暗号化方式は<a href="#/shop">店舗情報</a>で設定）
                </label>
              )}
            </fieldset>
          )}

          <label class="toggle">
            <input type="checkbox" checked={draft.showShopName} onChange={(e) => setDraft((d) => ({ ...d, showShopName: e.currentTarget.checked }))} data-testid="show-shop-name" />{' '}
            下部に店名を入れる{!state.profile.name && !state.profile.nameEn && <span class="small">（<a href="#/shop">店舗情報</a>で店名を入力してください）</span>}
          </label>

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
              <SignSheet doc={draft} profile={state.profile} showReviewMarks />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
