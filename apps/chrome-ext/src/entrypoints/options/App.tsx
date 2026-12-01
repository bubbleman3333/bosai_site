import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import {
  DEFAULTS_AS_OF,
  FREE_HISTORY_LIMIT,
  FREE_PRESET_LIMIT,
  MAX_PRICE,
  PRO_PRICE,
  WAITLIST_SOURCES,
  type WaitlistSource,
} from '../../core/config';
import { formatPermille } from '../../core/calc';
import { parseAmountInput } from '../../core/parsePrice';
import { canUse, customPresetLimit, isPro } from '../../core/plan';
import { RAKUMA_RATE_CHOICES } from '../../core/platforms';
import type { PlatformId, Rounding, Settings, ShippingPreset } from '../../core/types';
import { store } from '../../storage/browserStore';
import { useAppData } from '../../ui/useAppData';
import { downloadHistoryCsv } from '../../ui/download';
import { openWaitlistUrl } from '../../ui/navigation';
import { UpgradeButton } from '../../components/UpgradeButton';
import { Logo } from '../../components/Logo';

const ROUNDING_LABEL: Record<Rounding, string> = { floor: '切り捨て', round: '四捨五入', ceil: '切り上げ' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readSource(): WaitlistSource {
  const s = new URLSearchParams(location.search).get('source');
  return (WAITLIST_SOURCES as readonly string[]).includes(s ?? '') ? (s as WaitlistSource) : 'footer';
}

/** "8" / "4.5" → 千分率。不正なら null */
function percentToPermille(text: string): number | null {
  const t = text.trim().replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!/^\d{1,3}(\.\d)?$/.test(t)) return null;
  const v = Math.round(Number(t) * 10);
  return v >= 0 && v <= 1000 ? v : null;
}

/** テスト用ビルド（VITE_DEV_TOOLS=1）だけで出す開発者向け機能。ストア版には含めない。 */
const DEV_TOOLS = import.meta.env.VITE_DEV_TOOLS === '1';

export function App() {
  const { data, setData } = useAppData();
  const [status, setStatus] = useState('');
  const [resetNonce, setResetNonce] = useState(0);
  const [source, setSource] = useState<WaitlistSource>(readSource);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [newPreset, setNewPreset] = useState({ name: '', amount: '', platform: 'all' as PlatformId | 'all' });
  const [presetError, setPresetError] = useState('');

  useEffect(() => {
    const onSource = (e: Event) => setSource((e as CustomEvent<WaitlistSource>).detail);
    window.addEventListener('tedori:source', onSource);
    return () => window.removeEventListener('tedori:source', onSource);
  }, []);

  // #pro で開かれたら事前登録までスクロール
  const ready = data !== null;
  useEffect(() => {
    if (ready && location.hash === '#pro') document.getElementById('pro')?.scrollIntoView();
  }, [ready]);

  if (!data) return <main class="options muted">読み込み中…</main>;
  const { settings, history, waitlist } = data;
  const pro = isPro(settings.plan);

  const flash = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((s) => (s === msg ? '' : s)), 2000);
  };

  const update = async (patch: (s: Settings) => Settings, msg = '保存しました') => {
    const next = await store.updateSettings(patch);
    setData({ ...data, settings: next });
    flash(msg);
  };

  const setPlatform = (id: PlatformId, patch: { feePermille?: number; rounding?: Rounding }) =>
    update((s) => ({ ...s, platforms: s.platforms.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const setPreset = (id: string, patch: Partial<ShippingPreset>) =>
    update((s) => ({
      ...s,
      shippingPresets: s.shippingPresets.map((p) => (p.id === id ? { ...p, ...patch, unverified: false } : p)),
    }));

  const customCount = settings.shippingPresets.filter((p) => !p.builtin).length;
  const presetLimit = customPresetLimit(settings.plan);
  const atPresetLimit = customCount >= presetLimit;

  const addPreset = async (e: Event) => {
    e.preventDefault();
    if (atPresetLimit) return;
    const amount = parseAmountInput(newPreset.amount, Number.NaN);
    if (!newPreset.name.trim()) return setPresetError('名前を入れてください');
    if (!Number.isInteger(amount) || amount < 0 || amount > MAX_PRICE) return setPresetError('金額は 0 以上の整数で入れてください');
    setPresetError('');
    await update((s) => ({
      ...s,
      shippingPresets: [
        ...s.shippingPresets,
        { id: `custom-${Date.now().toString(36)}`, name: newPreset.name.trim(), amount, platform: newPreset.platform, builtin: false },
      ],
    }), '送料プリセットを追加しました');
    setNewPreset({ name: '', amount: '', platform: 'all' });
  };

  const register = async (e: Event) => {
    e.preventDefault();
    const v = email.trim();
    if (v && !EMAIL_RE.test(v)) return setEmailError('メールアドレスの形式を確認してください');
    setEmailError('');
    const w = { email: v, registeredAt: new Date().toISOString(), source };
    await store.saveWaitlist(w);
    setData({ ...data, waitlist: w });
    await openWaitlistUrl();
  };

  const clearHistory = async () => {
    if (!window.confirm('履歴をすべて削除します。よろしいですか？')) return;
    await store.saveHistory([]);
    setData({ ...data, history: [] });
    flash('履歴を削除しました');
  };

  const resetAll = async () => {
    if (!window.confirm('料率・送料プリセット・既定値を初期値に戻します（履歴と事前登録は残ります）。よろしいですか？')) return;
    const next = await store.resetSettings();
    setData({ ...data, settings: next });
    setResetNonce((n) => n + 1);
    flash('初期値に戻しました');
  };

  const platformName = (id: PlatformId | 'all') =>
    id === 'all' ? '共通' : settings.platforms.find((p) => p.id === id)?.name ?? id;

  return (
    <main class="options">
      <header class="opt-header">
        <h1 class="logo">
          <Logo size={30} />
          Tedori <span class="muted logo-sub">設定</span>
        </h1>
        {pro ? <span class="pro-badge">PRO</span> : <UpgradeButton source="footer" small />}
      </header>

      <div class="toast" role="status" aria-live="polite" data-testid="status">
        {status}
      </div>

      <section class="card" aria-labelledby="sec-rates">
        <h2 id="sec-rates">出品先の販売手数料</h2>
        <p class="muted small">初期値の基準日: {DEFAULTS_AS_OF}。料率は改定されることがあります。公式情報をご確認ください。</p>
        <div class="rate-grid" key={`rates-${resetNonce}`}>
          {settings.platforms.map((p) => (
            <div class="rate-row" key={p.id}>
              <span class="rate-name">{p.name}</span>
              <label class="rate-field">
                <span class="visually-hidden">{p.name}の料率（%）</span>
                <input
                  class="input num"
                  type="text"
                  inputMode="decimal"
                  list={p.id === 'rakuma' ? 'rakuma-rates' : undefined}
                  defaultValue={String(p.feePermille / 10)}
                  data-testid={`rate-${p.id}`}
                  onInput={(e) => {
                    const v = percentToPermille((e.currentTarget as HTMLInputElement).value);
                    if (v !== null && v !== p.feePermille) void setPlatform(p.id, { feePermille: v });
                  }}
                />
                <span aria-hidden="true">%</span>
              </label>
              <label class="rate-field">
                <span class="visually-hidden">{p.name}の端数処理</span>
                <select
                  class="select"
                  value={p.rounding}
                  data-testid={`rounding-${p.id}`}
                  onChange={(e) => {
                    const v = (e.currentTarget as HTMLSelectElement).value as Rounding;
                    void setPlatform(p.id, { rounding: v });
                  }}
                >
                  {(Object.keys(ROUNDING_LABEL) as Rounding[]).map((r) => (
                    <option key={r} value={r}>
                      {ROUNDING_LABEL[r]}
                    </option>
                  ))}
                </select>
              </label>
              <span class="muted small">現在 {formatPermille(p.feePermille)}</span>
            </div>
          ))}
          <datalist id="rakuma-rates">
            {RAKUMA_RATE_CHOICES.map((v) => (
              <option key={v} value={String(v / 10)} />
            ))}
          </datalist>
        </div>
        <p class="muted small">楽天ラクマは月の販売実績で 4.5〜10% に変わります（候補から選べます）。</p>
      </section>

      <section class="card" aria-labelledby="sec-presets">
        <h2 id="sec-presets">送料プリセット</h2>
        <p class="muted small">
          「要確認」の金額は公式ページで再確認できていない初期値です。お使いの配送方法の料金に合わせて直してください。
        </p>
        <table class="preset-table" key={`presets-${resetNonce}`}>
          <thead>
            <tr>
              <th scope="col">名前</th>
              <th scope="col">金額（円）</th>
              <th scope="col">対象</th>
              <th scope="col"><span class="visually-hidden">操作</span></th>
            </tr>
          </thead>
          <tbody>
            {settings.shippingPresets.map((p) => (
              <tr key={p.id} data-testid={p.builtin ? 'preset-row-builtin' : 'preset-row-custom'}>
                <td>
                  <input
                    class="input"
                    defaultValue={p.name}
                    aria-label="名前"
                    onChange={(e) => {
                      const v = (e.currentTarget as HTMLInputElement).value.trim();
                      if (v) void setPreset(p.id, { name: v });
                    }}
                  />
                  {p.unverified && <span class="chip">要確認</span>}
                </td>
                <td>
                  <input
                    class="input num"
                    inputMode="numeric"
                    defaultValue={String(p.amount)}
                    aria-label={`${p.name}の金額`}
                    onChange={(e) => {
                      const v = parseAmountInput((e.currentTarget as HTMLInputElement).value, Number.NaN);
                      if (Number.isInteger(v) && v >= 0 && v <= MAX_PRICE) void setPreset(p.id, { amount: v });
                    }}
                  />
                </td>
                <td class="small">{platformName(p.platform)}</td>
                <td>
                  {!p.builtin && (
                    <button
                      type="button"
                      class="icon-btn"
                      aria-label={`${p.name}を削除`}
                      onClick={() => void update((s) => ({ ...s, shippingPresets: s.shippingPresets.filter((x) => x.id !== p.id) }), '削除しました')}
                    >
                      ×
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 class="h3">
          自分のプリセットを追加{' '}
          <span class="muted small" data-testid="preset-count">
            {pro ? `${customCount}件` : `${customCount}/${FREE_PRESET_LIMIT}件`}
          </span>
        </h3>
        {atPresetLimit ? (
          <div class="notice" data-testid="preset-limit">
            <span>無料版で追加できる送料プリセットは {FREE_PRESET_LIMIT} 件までです。Pro なら無制限。</span>
            <UpgradeButton source="preset" small label="Pro を見る" />
          </div>
        ) : (
          <form class="preset-form" onSubmit={(e) => void addPreset(e)}>
            <input class="input" placeholder="例: クリックポスト" aria-label="新しいプリセットの名前" data-testid="preset-name" value={newPreset.name} onInput={(e) => setNewPreset({ ...newPreset, name: (e.currentTarget as HTMLInputElement).value })} />
            <input class="input num" placeholder="185" inputMode="numeric" aria-label="新しいプリセットの金額" data-testid="preset-amount" value={newPreset.amount} onInput={(e) => setNewPreset({ ...newPreset, amount: (e.currentTarget as HTMLInputElement).value })} />
            <select class="select" aria-label="対象の出品先" value={newPreset.platform} onChange={(e) => setNewPreset({ ...newPreset, platform: (e.currentTarget as HTMLSelectElement).value as PlatformId | 'all' })}>
              <option value="all">共通</option>
              {settings.platforms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button type="submit" class="btn" data-testid="preset-add">
              追加
            </button>
          </form>
        )}
        {presetError && <p class="error small" role="alert">{presetError}</p>}
      </section>

      <section class="card" aria-labelledby="sec-defaults">
        <h2 id="sec-defaults">既定値</h2>
        <div class="row-2">
          <label class="field">
            <span class="label">ポップアップを開いたときの出品先</span>
            <select class="select" value={settings.defaultPlatform} data-testid="default-platform" onChange={(e) => {
              const v = (e.currentTarget as HTMLSelectElement).value as PlatformId;
              void update((s) => ({ ...s, defaultPlatform: v }));
            }}>
              {settings.platforms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span class="label">送料の負担</span>
            <select class="select" value={settings.sellerPaysShipping ? 'seller' : 'buyer'} onChange={(e) => {
              const v = (e.currentTarget as HTMLSelectElement).value === 'seller';
              void update((s) => ({ ...s, sellerPaysShipping: v }));
            }}>
              <option value="seller">出品者（送料込み）</option>
              <option value="buyer">購入者（着払い）</option>
            </select>
          </label>
        </div>
      </section>

      <section class="card" aria-labelledby="sec-history">
        <h2 id="sec-history">履歴</h2>
        <p class="small">
          保存件数: <strong data-testid="history-count">{history.length}</strong> 件
          {!pro && <span class="muted">（無料版は直近 {FREE_HISTORY_LIMIT} 件まで）</span>}
        </p>
        <div class="btn-row">
          {canUse('csv', settings.plan) ? (
            <button type="button" class="btn btn-ghost" data-testid="csv-export" disabled={history.length === 0} onClick={() => downloadHistoryCsv(history, settings.platforms)}>
              CSV 出力
            </button>
          ) : (
            <UpgradeButton source="csv" label="🔒 CSV 出力（Pro）" />
          )}
          <button type="button" class="btn btn-danger" data-testid="history-clear" disabled={history.length === 0} onClick={() => void clearHistory()}>
            履歴をすべて削除
          </button>
        </div>
      </section>

      <section class="card card-pro" id="pro" aria-labelledby="sec-pro">
        <h2 id="sec-pro">
          Tedori Pro <span class="stamp">事前登録受付中</span>
        </h2>
        <ul class="pro-list">
          <li><strong>全サービスの同時比較</strong> — 手取りを横並びにして、いちばんお得な出品先にバッジ</li>
          <li><strong>目標利益から逆算</strong> — 「利益◯円ほしい」から必要な販売価格を各サービスで算出</li>
          <li><strong>履歴無制限＋CSV 出力</strong> — Excel でそのまま開ける帳簿に</li>
          <li><strong>送料プリセット無制限</strong></li>
        </ul>
        <p class="price-line">
          <strong>{PRO_PRICE.main}</strong>（{PRO_PRICE.early}）<br />
          <span class="muted small">{PRO_PRICE.alt}</span>
        </p>
        {waitlist ? (
          <div class="notice notice-ok" data-testid="waitlist-done" role="status">
            <span>
              登録済みです{waitlist.email ? `（${waitlist.email}）` : ''}。公開時にお知らせします。
            </span>
          </div>
        ) : (
          <form class="waitlist" onSubmit={(e) => void register(e)} noValidate>
            <label class="field">
              <span class="label">メールアドレス（任意）</span>
              <input class="input" type="email" autoComplete="email" placeholder="you@example.com" value={email} data-testid="waitlist-email" aria-invalid={emailError ? 'true' : undefined} onInput={(e) => setEmail((e.currentTarget as HTMLInputElement).value)} />
            </label>
            <button type="submit" class="btn btn-accent" data-testid="waitlist-submit">
              事前登録する
            </button>
            {emailError && <p class="error small" role="alert">{emailError}</p>}
          </form>
        )}
        <p class="muted small">
          決済はまだありません。入力したメールアドレスはこの端末のブラウザ内にだけ保存され、外部には送信されません。
        </p>
      </section>

      <section class="card" aria-labelledby="sec-other">
        <h2 id="sec-other">その他</h2>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" data-testid="reset-defaults" onClick={() => void resetAll()}>
            初期値に戻す
          </button>
        </div>
        {DEV_TOOLS && (
          <label class="dev-toggle">
            <input type="checkbox" checked={pro} data-testid="dev-pro" onChange={(e) => {
              const on = (e.currentTarget as HTMLInputElement).checked;
              void update((s) => ({ ...s, plan: on ? 'pro' : 'free' }), on ? 'Pro を有効にしました（開発者向け）' : '無料版に戻しました');
            }} />
            開発者向け: Pro を試す（テスト用ビルドのみ）
          </label>
        )}
        <p class="muted small">
          バージョン {browser.runtime.getManifest().version} ・ 料率・送料は改定されることがあります。公式情報をご確認ください。計算結果は目安です。
          Tedori は各フリマサービスとは関係のない非公式ツールです。
        </p>
      </section>
    </main>
  );
}
