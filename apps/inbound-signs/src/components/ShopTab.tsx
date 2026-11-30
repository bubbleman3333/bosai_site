import { LIMITS } from '../lib/menu';
import { PROFILE_LIMITS, type ShopProfile } from '../lib/profile';
import type { StateProps } from '../lib/appTypes';

/** 店舗情報。掲示物の差し込み値とメニューの店名に使う */
export function ShopTab({ state, setState }: StateProps) {
  const p = state.profile;
  const set = (patch: Partial<ShopProfile>) => setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }));

  return (
    <div class="shop-tab">
      <div class="panel">
        <h2>店舗情報</h2>
        <p class="small">ここに入れた値は、掲示物（営業時間・ラストオーダー・Wi-Fi・お通し代など）とメニューの店名に自動で入ります。</p>
        <div class="item-fields">
          <label>
            <span>店名</span>
            <input name="shop" value={p.name} maxLength={LIMITS.shop} placeholder="例: 居酒屋さくら" onInput={(e) => set({ name: e.currentTarget.value })} />
          </label>
          <label>
            <span>店名の英語・ローマ字表記</span>
            <input name="shopEn" value={p.nameEn} maxLength={LIMITS.shopEn} placeholder="例: Izakaya Sakura" onInput={(e) => set({ nameEn: e.currentTarget.value })} />
          </label>
        </div>
      </div>

      <div class="panel">
        <h2>営業時間</h2>
        <div class="item-fields">
          <label>
            <span>開店</span>
            <input name="open" type="time" value={p.open} onInput={(e) => set({ open: e.currentTarget.value })} />
          </label>
          <label>
            <span>閉店</span>
            <input name="close" type="time" value={p.close} onInput={(e) => set({ close: e.currentTarget.value })} />
          </label>
          <label>
            <span>ラストオーダー</span>
            <input name="lastOrder" type="time" value={p.lastOrder} onInput={(e) => set({ lastOrder: e.currentTarget.value })} />
          </label>
          <label>
            <span>お通し代（円・税込・1 人あたり）</span>
            <input
              name="tableCharge"
              type="number"
              inputMode="numeric"
              min={0}
              max={PROFILE_LIMITS.tableCharge}
              value={p.tableCharge ?? ''}
              onInput={(e) => {
                const v = e.currentTarget.value;
                const n = Number(v);
                set({ tableCharge: v === '' || !Number.isInteger(n) || n < 0 || n > PROFILE_LIMITS.tableCharge ? null : n });
              }}
            />
          </label>
        </div>
      </div>

      <div class="panel">
        <h2>Wi-Fi</h2>
        <div class="item-fields">
          <label>
            <span>ネットワーク名（SSID）</span>
            <input name="wifiSsid" value={p.wifiSsid} maxLength={PROFILE_LIMITS.wifiSsid} autoComplete="off" onInput={(e) => set({ wifiSsid: e.currentTarget.value })} />
          </label>
          <label>
            <span>パスワード</span>
            <input
              name="wifiPassword"
              value={p.wifiPassword}
              maxLength={PROFILE_LIMITS.wifiPassword}
              autoComplete="off"
              disabled={p.wifiSecurity === 'nopass'}
              onInput={(e) => set({ wifiPassword: e.currentTarget.value })}
            />
          </label>
          <fieldset class="seg">
            <legend>暗号化</legend>
            <label>
              <input type="radio" name="wifiSecurity" value="WPA" checked={p.wifiSecurity === 'WPA'} onChange={() => set({ wifiSecurity: 'WPA' })} /> WPA/WPA2/WPA3
            </label>
            <label>
              <input type="radio" name="wifiSecurity" value="nopass" checked={p.wifiSecurity === 'nopass'} onChange={() => set({ wifiSecurity: 'nopass' })} /> パスワードなし
            </label>
          </fieldset>
        </div>
        <p class="small">
          Wi-Fi のパスワードは、掲示物に印刷して客に見せる前提の情報として扱います。このブラウザの中に保存され、バックアップファイルにも含まれます。
        </p>
      </div>
    </div>
  );
}
