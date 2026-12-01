import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { calcResult, compareAll, reversePrice } from '../../core/calc';
import { FREE_HISTORY_LIMIT, MAX_PRICE } from '../../core/config';
import { addHistory, newId, removeHistory } from '../../core/history';
import { parseAmountInput } from '../../core/parsePrice';
import { canUse, isPro } from '../../core/plan';
import { presetsFor } from '../../core/platforms';
import type { CalcInput, HistoryEntry, PlatformId } from '../../core/types';
import { store } from '../../storage/browserStore';
import { useAppData } from '../../ui/useAppData';
import { openOptions, openUpgrade } from '../../ui/navigation';
import { downloadHistoryCsv } from '../../ui/download';
import { MoneyInput } from '../../components/MoneyInput';
import { PlatformTabs } from '../../components/PlatformTabs';
import { PriceTagCard } from '../../components/PriceTagCard';
import { HistoryList } from '../../components/HistoryList';
import { ComparePanel } from '../../components/ComparePanel';
import { ReversePanel } from '../../components/ReversePanel';
import { ProLock } from '../../components/ProLock';
import { UpgradeButton } from '../../components/UpgradeButton';
import { Logo } from '../../components/Logo';

type Mode = 'calc' | 'compare' | 'reverse';
const CUSTOM = 'custom';

/** ロック中に見せるダミーの見本（実際の計算結果は出さない） */
const DUMMY_COMPARE = (
  <ComparePanel
    rows={(['A', 'B', 'C'] as const).map((n, i) => ({
      platform: { id: 'mercari', name: `サービス${n}`, feePermille: 100, rounding: 'floor' },
      result: { fee: 0, shipping: 0, payout: 1000 + i * 100, profit: 500 + i * 100, marginPermille: 0, isLoss: false },
      best: i === 2,
    }))}
  />
);
const DUMMY_REVERSE = (
  <ReversePanel
    rows={(['A', 'B', 'C'] as const).map((n, i) => ({
      platform: { id: 'mercari', name: `サービス${n}`, feePermille: 100, rounding: 'floor' },
      price: 2000 + i * 100,
    }))}
  />
);

export function App() {
  const { data, setData } = useAppData();
  const [mode, setMode] = useState<Mode>('calc');
  const [platformId, setPlatformId] = useState<PlatformId | null>(null);
  const [priceText, setPriceText] = useState('');
  const [costText, setCostText] = useState('');
  const [shippingSel, setShippingSel] = useState('none');
  const [shippingText, setShippingText] = useState('');
  const [otherText, setOtherText] = useState('');
  const [memo, setMemo] = useState('');
  const [buyerPays, setBuyerPays] = useState<boolean | null>(null);
  const [targetText, setTargetText] = useState('');
  const [notice, setNotice] = useState<'saved' | 'evicted' | null>(null);
  const priceRef = useRef<HTMLInputElement>(null);

  // 右クリックから渡された金額を反映し、バッジを消す
  useEffect(() => {
    void (async () => {
      const pending = await store.takePendingPrice();
      if (pending !== null) setPriceText(String(pending));
      try {
        await browser.action.setBadgeText({ text: '' });
      } catch {
        /* noop */
      }
    })();
  }, []);

  const ready = data !== null;
  useEffect(() => {
    if (ready) priceRef.current?.focus();
  }, [ready]);

  if (!data) return <div class="popup muted">読み込み中…</div>;

  const { settings, history } = data;
  const pro = isPro(settings.plan);
  const pid = platformId ?? settings.defaultPlatform;
  const platform = settings.platforms.find((p) => p.id === pid) ?? settings.platforms[0];
  const presets = presetsFor(settings.shippingPresets, pid);
  const sellerPays = buyerPays === null ? settings.sellerPaysShipping : !buyerPays;

  const price = priceText.trim() === '' ? Number.NaN : parseAmountInput(priceText, Number.NaN);
  const cost = parseAmountInput(costText, 0);
  const preset = presets.find((p) => p.id === shippingSel);
  const shipping = shippingSel === CUSTOM || !preset ? parseAmountInput(shippingText, 0) : preset.amount;
  const otherCost = parseAmountInput(otherText, 0);
  const input: CalcInput = { price, cost, shipping, otherCost, sellerPaysShipping: sellerPays };
  const result = calcResult(input, platform);

  const changePlatform = (id: PlatformId) => {
    const nextPresets = presetsFor(settings.shippingPresets, id);
    if (shippingSel !== CUSTOM && !nextPresets.some((p) => p.id === shippingSel)) {
      // 新しい出品先に同じプリセットがなければ、金額を保ったまま手入力に切り替える
      setShippingSel(CUSTOM);
      setShippingText(preset ? String(preset.amount) : '');
    }
    setPlatformId(id);
  };

  const save = async () => {
    if (!result) return;
    const entry: HistoryEntry = {
      id: newId(),
      savedAt: new Date().toISOString(),
      platform: pid,
      memo: memo.trim(),
      price,
      cost,
      shipping: result.shipping,
      otherCost,
      fee: result.fee,
      payout: result.payout,
      profit: result.profit,
      marginPermille: result.marginPermille,
    };
    const latest = await store.loadHistory();
    const r = addHistory(latest, entry, settings.plan);
    await store.saveHistory(r.history);
    setData({ ...data, history: r.history });
    setNotice(r.evicted ? 'evicted' : 'saved');
  };

  const remove = async (id: string) => {
    const next = removeHistory(await store.loadHistory(), id);
    await store.saveHistory(next);
    setData({ ...data, history: next });
  };

  const restore = (e: HistoryEntry) => {
    setMode('calc');
    setPlatformId(e.platform);
    setPriceText(String(e.price));
    setCostText(e.cost ? String(e.cost) : '');
    setOtherText(e.otherCost ? String(e.otherCost) : '');
    setMemo(e.memo);
    const match = presetsFor(settings.shippingPresets, e.platform).find((p) => p.amount === e.shipping);
    if (match) {
      setShippingSel(match.id);
      setShippingText('');
    } else {
      setShippingSel(CUSTOM);
      setShippingText(String(e.shipping));
    }
    setBuyerPays(e.shipping === 0 ? null : false);
    setNotice(null);
    priceRef.current?.focus();
  };

  const target = parseAmountInput(targetText, Number.NaN);
  const reverseRows =
    targetText.trim() !== '' && Number.isInteger(target)
      ? settings.platforms.map((p) => ({
          platform: p,
          price: reversePrice({ cost, shipping, otherCost, sellerPaysShipping: sellerPays, targetProfit: target }, p),
        }))
      : null;

  const priceInvalid = priceText.trim() !== '' && (!Number.isInteger(price) || price <= 0 || price > MAX_PRICE);

  return (
    <div class="popup">
      <header class="header">
        <h1 class="logo">
          <Logo size={22} />
          Tedori
        </h1>
        {pro && <span class="pro-badge" data-testid="pro-badge">PRO</span>}
        <span class="spacer" />
        <button type="button" class="icon-btn" aria-label="設定を開く" data-testid="open-options" onClick={() => void openOptions()}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </header>

      <div class="segment" role="tablist" aria-label="モード">
        {(
          [
            ['calc', '計算', null],
            ['compare', '比較', 'compare'],
            ['reverse', '逆算', 'reverse'],
          ] as const
        ).map(([m, label, feature]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            data-testid={`mode-${m}`}
            onClick={() => setMode(m)}
          >
            {label}
            {feature && !canUse(feature, settings.plan) && <span aria-label="（Pro 機能）"> 🔒</span>}
          </button>
        ))}
      </div>

      {mode === 'calc' && <PlatformTabs platforms={settings.platforms} value={pid} onChange={changePlatform} />}

      <div class="grid-2">
        {mode === 'reverse' ? (
          <div class="full">
            <MoneyInput id="target" label="ほしい利益" value={targetText} onInput={setTargetText} testId="target-input" placeholder="1000" inputRef={priceRef} />
          </div>
        ) : (
          <MoneyInput
            id="price"
            label="販売価格"
            value={priceText}
            onInput={setPriceText}
            invalid={priceInvalid}
            testId="price-input"
            placeholder="3000"
            inputRef={priceRef}
          />
        )}
        <MoneyInput id="cost" label="仕入れ値" value={costText} onInput={setCostText} testId="cost-input" />
        <div class="field">
          <label for="shipping">送料</label>
          <select
            id="shipping"
            class="select"
            data-testid="shipping-select"
            value={shippingSel}
            onChange={(e) => setShippingSel((e.currentTarget as HTMLSelectElement).value)}
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}（¥{p.amount.toLocaleString('ja-JP')}）
              </option>
            ))}
            <option value={CUSTOM}>手入力</option>
          </select>
        </div>
        {shippingSel === CUSTOM ? (
          <MoneyInput id="shipping-custom" label="送料（手入力）" value={shippingText} onInput={setShippingText} testId="shipping-input" />
        ) : (
          <MoneyInput id="other" label="梱包材などの経費" value={otherText} onInput={setOtherText} testId="other-input" />
        )}
        {shippingSel === CUSTOM && (
          <MoneyInput id="other" label="梱包材などの経費" value={otherText} onInput={setOtherText} testId="other-input" />
        )}
        {mode === 'calc' && (
          <div class={`field${shippingSel === CUSTOM ? '' : ' full'}`}>
            <label for="memo">メモ（商品名など）</label>
            <input id="memo" class="input" type="text" value={memo} maxLength={80} data-testid="memo-input" onInput={(e) => setMemo((e.currentTarget as HTMLInputElement).value)} />
          </div>
        )}
        <label class="check full">
          <input type="checkbox" checked={!sellerPays} data-testid="buyer-pays" onChange={(e) => setBuyerPays((e.currentTarget as HTMLInputElement).checked)} />
          送料は購入者負担（着払い）
        </label>
      </div>

      {mode === 'calc' && (
        <>
          <PriceTagCard platform={platform} price={result ? price : null} cost={cost} otherCost={otherCost} result={result} />
          <button type="button" class="btn btn-block" data-testid="save" disabled={!result} onClick={() => void save()}>
            履歴に保存
          </button>
          {notice === 'evicted' && (
            <div class="notice" role="status" data-testid="history-limit">
              <span>無料版は直近{FREE_HISTORY_LIMIT}件まで。Pro なら無制限</span>
              <UpgradeButton source="history" small label="Pro を見る" />
            </div>
          )}
          {notice === 'saved' && (
            <div class="notice notice-ok" role="status">
              <span>履歴に保存しました</span>
            </div>
          )}
          <section aria-label="履歴">
            <div class="history-head">
              <h2>
                履歴 <span class="muted small">{pro ? `${history.length}件` : `${history.length}/${FREE_HISTORY_LIMIT}件`}</span>
              </h2>
              {canUse('csv', settings.plan) ? (
                <button type="button" class="btn btn-ghost btn-sm" data-testid="csv-export" disabled={history.length === 0} onClick={() => downloadHistoryCsv(history, settings.platforms)}>
                  CSV 出力
                </button>
              ) : (
                <button type="button" class="btn btn-ghost btn-sm" data-testid="lock-csv" aria-disabled="true" aria-label="CSV 出力（Pro 機能。押すとアップグレード案内を開きます）" onClick={() => void openUpgrade('csv')}>
                  🔒 CSV 出力
                </button>
              )}
            </div>
            <HistoryList history={history} platforms={settings.platforms} onRestore={restore} onRemove={(id) => void remove(id)} />
          </section>
        </>
      )}

      {mode === 'compare' &&
        (canUse('compare', settings.plan) ? (
          <ComparePanel rows={compareAll(input, settings.platforms)} />
        ) : (
          <ProLock source="compare" title="全サービスの同時比較" description="3 サービスの手取りを並べて、いちばんお得な出品先がひと目で分かります。" preview={DUMMY_COMPARE} />
        ))}

      {mode === 'reverse' &&
        (canUse('reverse', settings.plan) ? (
          <ReversePanel rows={reverseRows} />
        ) : (
          <ProLock source="reverse" title="目標利益からの逆算" description="「利益◯円ほしい」から、各サービスで必要な販売価格を出します。" preview={DUMMY_REVERSE} />
        ))}

      <footer class="footer">
        <span class="muted small">料率・送料は目安です。公式情報をご確認ください。</span>
        {!pro && <UpgradeButton source="footer" small />}
      </footer>
    </div>
  );
}
