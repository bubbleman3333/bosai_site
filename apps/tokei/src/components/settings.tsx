import { useState } from 'preact/hooks';
import type { SoundId } from '../core/clockwork.ts';
import { ALARM_LENGTHS, SOUNDS, SOUND_CHOICES, expand } from '../core/sounds.ts';
import type { Theme } from '../core/state.ts';
import { playNow } from '../audio.ts';
import { notifyPermission, requestNotify, wakeLockSupported } from '../device.ts';
import type { Ctx } from './ctx.ts';
import { Toggle } from './ui.tsx';

export const SHORTCUTS: [string, string][] = [
  ['Space', 'スタート／一時停止（いま開いている画面。タイマーは一番上）'],
  ['R', 'リセット'],
  ['L', 'ラップ（ストップウォッチ）'],
  ['F', '全画面の表示'],
  ['Esc', '全画面・一覧を閉じる／鳴っている音を止める'],
  ['1〜6', '画面の切り替え（タイマー・ストップウォッチ・インターバル・プレゼン・時計・設定）'],
  ['N', '新しいタイマーの時間の欄へ'],
  ['?', 'この一覧'],
];

export function KeyList() {
  return (
    <dl class="keys">
      {SHORTCUTS.map(([k, v]) => (
        <div class="key-row">
          <dt>
            <kbd>{k}</kbd>
          </dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SettingsView({ c, onClearAll }: { c: Ctx; onClearAll: () => void }) {
  const { settings: st } = c;
  const [perm, setPerm] = useState(notifyPermission());
  const [confirm, setConfirm] = useState(false);
  const themes: [Theme, string][] = [
    ['system', '端末に合わせる'],
    ['light', 'ライト'],
    ['dark', 'ダーク'],
  ];
  return (
    <div class="view view-settings">
      <section class="card" aria-labelledby="set-sound-h">
        <h2 id="set-sound-h" class="card-h">
          音
        </h2>
        <div class="form-grid">
          <div class="field">
            <label for="set-sound">終了の音（新しいタイマーの既定）</label>
            <select id="set-sound" value={st.sound} onChange={(e) => c.setSettings({ sound: (e.currentTarget as HTMLSelectElement).value as SoundId })}>
              {SOUND_CHOICES.map((id) => (
                <option value={id}>{SOUNDS[id].name}</option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="set-len">鳴らす長さ</label>
            <select id="set-len" value={String(st.alarmLen)} onChange={(e) => c.setSettings({ alarmLen: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {ALARM_LENGTHS.map((n) => (
                <option value={String(n)}>{n === 0 ? '1 回だけ' : `${n} 秒`}</option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="set-vol">音量（{Math.round(st.volume * 100)}%）</label>
            <input id="set-vol" type="range" min={0} max={100} step={5} value={Math.round(st.volume * 100)} onInput={(e) => c.setSettings({ volume: Number((e.currentTarget as HTMLInputElement).value) / 100 })} />
          </div>
        </div>
        <div class="actions">
          <button type="button" class="btn" data-testid="sound-test" onClick={() => playNow(expand(st.sound, 0))}>
            音を試す
          </button>
        </div>
        <p class="hint">音はこの端末の中で作っています（音声ファイルの読み込みはありません）。マナーモードや端末の音量が 0 だと鳴らないことがあります。</p>
      </section>

      <section class="card" aria-labelledby="set-dev-h">
        <h2 id="set-dev-h" class="card-h">
          お知らせ・画面
        </h2>
        <Toggle
          id="set-notify"
          label="終わったら通知する"
          checked={st.notify && perm === 'granted'}
          disabled={perm === 'unsupported' || perm === 'denied'}
          hint={
            perm === 'unsupported'
              ? 'このブラウザは通知に対応していません。'
              : perm === 'denied'
                ? '通知がブロックされています。ブラウザのサイト設定で許可すると使えます。'
                : '別のタブやアプリを見ているときに、終わったことを通知でお知らせします。オンにするとブラウザが許可を確認します。'
          }
          onChange={async (v) => {
            if (v && perm !== 'granted') {
              const r = await requestNotify();
              setPerm(r);
              c.setSettings({ notify: r === 'granted' });
              if (r !== 'granted') c.toast('通知は許可されませんでした');
            } else c.setSettings({ notify: v });
          }}
        />
        <Toggle
          id="set-wake"
          label="計測中は画面を消さない"
          checked={st.wakeLock}
          disabled={!wakeLockSupported()}
          hint={wakeLockSupported() ? 'タイマー・ストップウォッチなどが動いている間と全画面のときに、画面が暗くならないようにします。' : 'このブラウザは画面を消さない機能（Wake Lock）に対応していません。'}
          onChange={(v) => c.setSettings({ wakeLock: v })}
        />
        <Toggle id="set-vib" label="終わったら振動する（対応する端末）" checked={st.vibrate} onChange={(v) => c.setSettings({ vibrate: v })} />
        <Toggle id="set-title" label="タブの名前に残り時間を出す" checked={st.titleTime} onChange={(v) => c.setSettings({ titleTime: v })} />
        <Toggle id="set-h12" label="時計を 12 時間制（午前・午後）で表示" checked={st.h12} onChange={(v) => c.setSettings({ h12: v })} />
      </section>

      <section class="card" aria-labelledby="set-theme-h">
        <h2 id="set-theme-h" class="card-h">
          表示
        </h2>
        <div class="chips" role="radiogroup" aria-label="テーマ">
          {themes.map(([v, label]) => (
            <button type="button" role="radio" aria-checked={st.theme === v} class={`chip${st.theme === v ? ' is-on' : ''}`} onClick={() => c.setSettings({ theme: v })}>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section class="card" aria-labelledby="set-keys-h">
        <h2 id="set-keys-h" class="card-h">
          キーボード操作
        </h2>
        <KeyList />
      </section>

      <section class="card" aria-labelledby="set-data-h">
        <h2 id="set-data-h" class="card-h">
          データ
        </h2>
        <p>タイマー・記録・よく使う設定・世界時計の都市・設定は、この端末のブラウザ（localStorage）にだけ保存しています。外部には送信しません。</p>
        {confirm ? (
          <div class="actions">
            <button
              type="button"
              class="btn btn-alert"
              onClick={() => {
                onClearAll();
                setConfirm(false);
              }}
            >
              本当にすべて消す
            </button>
            <button type="button" class="btn" onClick={() => setConfirm(false)}>
              やめる
            </button>
          </div>
        ) : (
          <div class="actions">
            <button type="button" class="btn" onClick={() => setConfirm(true)}>
              すべてのデータを消す
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
