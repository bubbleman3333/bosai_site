import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { SIGN_CATEGORIES, SIGN_KIND_LABEL, SIGNS, type SignKind } from '../data/signs';
import { SIGN_PRESETS } from '../data/presets';
import { LANG_LABEL_JA, LANGS, signText, type Lang } from '../i18n';
import { fill } from '../lib/template';
import { previewZoom, printableArea, setPageSize, type Paper } from '../lib/paper';
import { CUSTOM_MAX, MAX_BLOCKS, MAX_SIGN_LANGS, templateBlock, type CustomBlock, type SignBlock, type SignDoc, type TemplateBlock } from '../lib/signDoc';
import type { StateProps } from '../lib/appTypes';
import { profileValue } from '../lib/signVars';
import { SignSheet } from './SignSheet';
import { SavedSigns } from './SavedSigns';
import { BatchSheet, type BatchJob } from './BatchSheet';
import { cellLayout } from '../lib/imposition';

const KINDS: SignKind[] = ['prohibit', 'caution', 'info', 'ok'];
const OPTIONAL_LANGS: Lang[] = LANGS.filter((l) => l !== 'ja');
/** 品質の不確かさが特に大きく、既定でオフにする言語 */
const EXTRA_LANGS: readonly string[] = ['th', 'vi'];

export function blockLabel(b: SignBlock): string {
  return b.type === 'template' ? fill(signText('ja', b.templateId).title) : `自由記入: ${b.text.ja ?? ''}`;
}

function TemplateEditor({ block, state, onChange }: { block: TemplateBlock; state: StateProps['state']; onChange: (b: TemplateBlock) => void }) {
  const sign = SIGNS.find((s) => s.id === block.templateId) ?? SIGNS[0];
  if (!sign.vars) return <p class="small">このテンプレートに差し込む内容はありません。</p>;
  return (
    <fieldset class="vars">
      <legend>差し込む内容（全言語に反映）</legend>
      {sign.vars.map((v) => {
        const fromProfile = profileValue(state.profile, v.profileKey);
        const own = block.vars[v.name] ?? '';
        return (
          <label key={v.name}>
            <span>{v.label}</span>
            <input
              type={v.type === 'time' ? 'time' : v.type === 'number' ? 'number' : 'text'}
              inputMode={v.type === 'number' ? 'numeric' : undefined}
              min={v.type === 'number' ? 0 : undefined}
              placeholder={fromProfile || v.placeholder}
              value={own}
              data-var={v.name}
              onInput={(e) => onChange({ ...block, vars: { ...block.vars, [v.name]: e.currentTarget.value } })}
            />
            {fromProfile && !own.trim() && <small class="from-profile">店舗情報の値（{fromProfile}）が入ります</small>}
          </label>
        );
      })}
      <p class="small">
        空欄のままにすると、<a href="#/shop">店舗情報</a>の値が入ります。店舗情報もなければ「＿＿」で印刷され、手書きで記入できます。
      </p>
      {sign.id === 'wifi' && (
        <label class="toggle">
          <input type="checkbox" checked={block.wifiQr === true} onChange={(e) => onChange({ ...block, wifiQr: e.currentTarget.checked })} data-testid="wifi-qr-toggle" />{' '}
          接続用 QR を入れる（カメラで読むと Wi-Fi に接続できます。暗号化方式は<a href="#/shop">店舗情報</a>で設定）
        </label>
      )}
    </fieldset>
  );
}

function CustomEditor({ block, langs, onChange }: { block: CustomBlock; langs: Lang[]; onChange: (b: CustomBlock) => void }) {
  return (
    <fieldset class="custom-editor">
      <legend>自由記入</legend>
      <p class="notice" role="note">
        <strong>自由記入は翻訳されません。</strong>入力した言語だけが掲示物に出ます（日本語は必須）。外国語は店舗が自分で入力してください。
      </p>
      <label class="custom-kind">
        <span>種類（枠の色）</span>
        <select value={block.kind} onChange={(e) => onChange({ ...block, kind: e.currentTarget.value as SignKind })} name="custom-kind">
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {SIGN_KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      {(['ja', ...langs] as Lang[]).map((l) => (
        <label key={l} class="custom-line">
          <span>
            {LANG_LABEL_JA[l]}
            {l === 'ja' && <em>必須</em>}
          </span>
          <input
            name={`custom-${l}`}
            lang={l}
            maxLength={CUSTOM_MAX}
            value={block.text[l] ?? ''}
            placeholder={l === 'ja' ? '例: 本日は貸切営業です' : '（空欄ならこの言語は出しません）'}
            onInput={(e) => onChange({ ...block, text: { ...block.text, [l]: e.currentTarget.value } })}
          />
        </label>
      ))}
    </fieldset>
  );
}

export function SignMaker({ state, setState }: StateProps) {
  const draft = state.draft;
  const [sel, setSel] = useState(0);
  const [query, setQuery] = useState('');
  const [job, setJob] = useState<BatchJob | null>(null);
  const index = Math.min(sel, draft.blocks.length - 1);
  const current = draft.blocks[index];

  // 用紙サイズは、一括印刷のプレビュー中はその設定、それ以外は編集中の掲示物に合わせる
  const batchFirst = job ? state.signDocs.find((d) => d.id === job.ids[0]) : undefined;
  const pagePaper = job && job.perSheet !== 1 ? 'A4' : (batchFirst?.paper ?? draft.paper);
  const pageOrient = job && job.perSheet !== 1 ? cellLayout(job.perSheet).pageOrientation : (batchFirst?.orientation ?? draft.orientation);
  useLayoutEffect(() => setPageSize(pagePaper, pageOrient), [pagePaper, pageOrient]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return SIGNS;
    return SIGNS.filter((x) => signText('ja', x.id).title.includes(q) || signText('en', x.id).title.toLowerCase().includes(q.toLowerCase()));
  }, [query]);

  const setDraft = (fn: (d: SignDoc) => SignDoc) => setState((st) => ({ ...st, draft: fn(st.draft) }));
  const setBlock = (i: number, b: SignBlock) => setDraft((d) => ({ ...d, blocks: d.blocks.map((x, j) => (j === i ? b : x)) }));
  const addBlock = (b: SignBlock) => {
    if (draft.blocks.length >= MAX_BLOCKS) return;
    setDraft((d) => ({ ...d, blocks: [...d.blocks, b] }));
    setSel(draft.blocks.length);
  };
  const removeBlock = (i: number) => {
    if (draft.blocks.length <= 1) return;
    setDraft((d) => ({ ...d, blocks: d.blocks.filter((_, j) => j !== i) }));
    setSel(Math.max(0, i - 1));
  };
  const moveBlock = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= draft.blocks.length) return;
    setDraft((d) => {
      const blocks = [...d.blocks];
      [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
      return { ...d, blocks };
    });
    setSel(j);
  };
  const chooseTemplate = (id: string) => setBlock(index, templateBlock(id));
  const applyPreset = (templates: string[]) => {
    setDraft((d) => ({ ...d, blocks: templates.map((t) => templateBlock(t)) }));
    setSel(0);
  };
  const toggleLang = (l: Lang) =>
    setDraft((d) => {
      if (d.langs.includes(l)) return { ...d, langs: d.langs.filter((x) => x !== l) };
      if (d.langs.length >= MAX_SIGN_LANGS) return d;
      return { ...d, langs: LANGS.filter((x) => x === l || d.langs.includes(x)) };
    });

  const area = printableArea(draft.paper, draft.orientation);
  const zoom = previewZoom(area.w, draft.orientation === 'portrait' ? 460 : 620);
  const selectedTemplate = current.type === 'template' ? current.templateId : '';
  const extraOn = draft.langs.some((l) => EXTRA_LANGS.includes(l));
  const currentKind = current.type === 'template' ? (SIGNS.find((s) => s.id === current.templateId)?.kind ?? 'info') : current.kind;

  return (
    <div class="sign-maker">
      <aside class="sign-list no-print" aria-labelledby="sign-list-title">
        <h2 id="sign-list-title" class="visually-hidden">
          テンプレート一覧
        </h2>
        <label class="search">
          <span class="visually-hidden">テンプレートを検索</span>
          <input type="search" placeholder="🔍 テンプレートを検索（例: 現金、Wi-Fi）" value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
        </label>
        <p class="small">
          {SIGNS.length} 種類。押すと、選択中のブロック（{index + 1}）が置き換わります。
        </p>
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
                      class={`sign-item kind-${x.kind} ${x.id === selectedTemplate ? 'selected' : ''}`}
                      aria-pressed={x.id === selectedTemplate}
                      data-sign-id={x.id}
                      onClick={() => chooseTemplate(x.id)}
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
          <h2>掲示物を作る</h2>
          <details class="presets">
            <summary>よく使う組み合わせから作る</summary>
            <div class="chips" role="group" aria-label="よく使う組み合わせ">
              {SIGN_PRESETS.map((p) => (
                <button key={p.id} type="button" class="btn btn-small" data-preset={p.id} onClick={() => applyPreset(p.templates)}>
                  {p.ja}
                </button>
              ))}
            </div>
          </details>

          <div class="blocks" role="group" aria-label="この掲示物のブロック">
            <p class="small">1 枚に最大 {MAX_BLOCKS} つまで積めます（区切り線で上下に並びます）。</p>
            <ol class="block-list">
              {draft.blocks.map((b, i) => (
                <li key={i} class={`block-item ${i === index ? 'selected' : ''}`} data-block-index={i}>
                  <button type="button" class="block-select" aria-pressed={i === index} onClick={() => setSel(i)}>
                    <span class="block-no">{i + 1}</span> {blockLabel(b)}
                  </button>
                  <button type="button" class="btn btn-small" disabled={i === 0} onClick={() => moveBlock(i, -1)} aria-label={`ブロック ${i + 1} を上へ`}>
                    ↑
                  </button>
                  <button type="button" class="btn btn-small" disabled={i === draft.blocks.length - 1} onClick={() => moveBlock(i, 1)} aria-label={`ブロック ${i + 1} を下へ`}>
                    ↓
                  </button>
                  <button type="button" class="btn btn-small btn-danger" disabled={draft.blocks.length <= 1} onClick={() => removeBlock(i)} aria-label={`ブロック ${i + 1} を削除`}>
                    削除
                  </button>
                </li>
              ))}
            </ol>
            <div class="row">
              <button type="button" class="btn btn-small" disabled={draft.blocks.length >= MAX_BLOCKS} onClick={() => addBlock(templateBlock('toilet'))} data-testid="add-block">
                ＋ 定型文のブロックを追加
              </button>
              <button
                type="button"
                class="btn btn-small"
                disabled={draft.blocks.length >= MAX_BLOCKS}
                onClick={() => addBlock({ type: 'custom', kind: 'info', text: { ja: '' } })}
                data-testid="add-custom"
              >
                ＋ 自由記入のブロックを追加
              </button>
            </div>
          </div>

          <h3 class="block-heading">
            ブロック {index + 1}: <span class={`kind-badge kind-${currentKind}`}>{SIGN_KIND_LABEL[currentKind]}</span>{' '}
            {current.type === 'template' ? fill(signText('ja', current.templateId).title) : '自由記入'}
          </h3>
          {current.type === 'template' ? (
            <TemplateEditor block={current} state={state} onChange={(b) => setBlock(index, b)} />
          ) : (
            <CustomEditor block={current} langs={draft.langs} onChange={(b) => setBlock(index, b)} />
          )}

          <fieldset class="langs">
            <legend>表示する言語（日本語に加えて最大 {MAX_SIGN_LANGS} 言語）</legend>
            <label>
              <input type="checkbox" checked disabled /> 日本語（常に表示）
            </label>
            {OPTIONAL_LANGS.map((l) => (
              <label key={l}>
                <input
                  type="checkbox"
                  checked={draft.langs.includes(l)}
                  disabled={!draft.langs.includes(l) && draft.langs.length >= MAX_SIGN_LANGS}
                  onChange={() => toggleLang(l)}
                  data-lang={l}
                />{' '}
                {LANG_LABEL_JA[l]}
                <span class="review-mark">要ネイティブ確認</span>
              </label>
            ))}
          </fieldset>
          {extraOn && (
            <p class="notice" role="note" data-testid="extra-lang-note">
              タイ語・ベトナム語は特に、掲示する前にその言語が分かる人の確認を受けてください。
            </p>
          )}

          <label class="toggle">
            <input
              type="checkbox"
              checked={draft.showShopName}
              onChange={(e) => setDraft((d) => ({ ...d, showShopName: e.currentTarget.checked }))}
              data-testid="show-shop-name"
            />{' '}
            下部に店名を入れる{!state.profile.name && !state.profile.nameEn && <span class="small">（<a href="#/shop">店舗情報</a>で店名を入力してください）</span>}
          </label>

          <div class="row">
            <fieldset class="seg">
              <legend>用紙</legend>
              {(['A4', 'A5'] as Paper[]).map((p) => (
                <label key={p}>
                  <input type="radio" name="paper" value={p} checked={draft.paper === p} onChange={() => setDraft((d) => ({ ...d, paper: p }))} /> {p}
                </label>
              ))}
            </fieldset>
            <fieldset class="seg">
              <legend>向き</legend>
              <label>
                <input type="radio" name="orient" value="portrait" checked={draft.orientation === 'portrait'} onChange={() => setDraft((d) => ({ ...d, orientation: 'portrait' }))} /> 縦
              </label>
              <label>
                <input type="radio" name="orient" value="landscape" checked={draft.orientation === 'landscape'} onChange={() => setDraft((d) => ({ ...d, orientation: 'landscape' }))} />{' '}
                横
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

        <SavedSigns state={state} setState={setState} onPreview={setJob} job={job} />

        <div class="preview-wrap">
          <p class="preview-label no-print">
            {job
              ? `一括印刷のプレビュー（${job.perSheet === 1 ? `${pagePaper}・${pageOrient === 'portrait' ? '縦' : '横'}` : `A4 に ${job.perSheet} 面`}）`
              : `印刷プレビュー（${draft.paper}・${draft.orientation === 'portrait' ? '縦' : '横'}）`}
          </p>
          <div class="preview-zoom" style={{ zoom: job ? 0.45 : zoom }}>
            {job ? (
              <div class="print-target print-batch">
                <BatchSheet job={job} docs={state.signDocs} profile={state.profile} />
              </div>
            ) : (
              <div class="print-target print-draft">
                <SignSheet doc={draft} profile={state.profile} showReviewMarks />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
