import { useState } from 'preact/hooks';
import { CUE_NOTES } from '../core/sounds.ts';
import { clockQuery } from '../core/state.ts';
import { CHIME_EVERY, CITIES, chimeText, cityById, dayLabel, dayRelation, diffLabel, hm, isDst, localZone, nextChime, offsetMinutes, ymdJa, zonedParts } from '../core/zones.ts';
import { playNow } from '../audio.ts';
import type { Ctx } from './ctx.ts';
import { Toggle, fitStyle } from './ui.tsx';

export function BigClock({ now, h12, big = false }: { now: number; h12: boolean; big?: boolean }) {
  const p = zonedParts(localZone(), now);
  return (
    <div class={`big-clock${big ? ' is-big' : ''}`} data-testid="big-clock">
      <p class={big ? 'huge-num num' : 'big-num num'} style={big ? fitStyle(hm(p, h12, true), 40) : undefined}>
        {hm(p, h12, true)}
      </p>
      <p class="clock-date">{ymdJa(p)}</p>
    </div>
  );
}

const CHIME_LABEL: Record<number, string> = { 0: 'なし', 60: '毎正時（1 時間ごと）', 30: '30 分ごと', 15: '15 分ごと', 10: '10 分ごと', 5: '5 分ごと', 1: '1 分ごと' };

export function ClockView({ c }: { c: Ctx }) {
  const { s, now, settings } = c;
  const tz = localZone();
  const here = zonedParts(tz, now);
  const hereOff = offsetMinutes(tz, now);
  const [pick, setPick] = useState('');
  const setClock = (x: Partial<typeof s.clock>) => c.update((st) => ({ ...st, clock: { ...st.clock, ...x } }));
  const move = (i: number, d: number) => {
    const list = [...s.clock.cities];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setClock({ cities: list });
  };
  const next = s.clock.chime ? nextChime(now, s.clock.chime, tz) : null;
  const isJapan = hereOff === 540;
  return (
    <div class="view view-clock">
      <section class="card display-card" aria-labelledby="clock-h">
        <h2 id="clock-h" class="card-h">
          いまの時刻（この端末の時計）
        </h2>
        <BigClock now={now} h12={settings.h12} />
        <div class="actions">
          <button type="button" class="btn btn-ghost" onClick={() => c.openBig({ kind: 'clock' })}>
            全画面の時計
          </button>
          <button type="button" class="btn btn-ghost" onClick={() => c.setSettings({ h12: !settings.h12 })} aria-pressed={settings.h12}>
            {settings.h12 ? '24 時間制にする' : '12 時間制（午前・午後）にする'}
          </button>
        </div>
        <p class="hint" data-testid="tz-note">
          {isJapan ? '日本標準時（JST, UTC+9）で表示しています。' : `この端末のタイムゾーン（${tz}、UTC${diffLabel(hereOff).replace('時差なし', '±0')}）で表示しています。`}
          時刻はこの端末の時計がもとです。端末の時計がずれていると、表示もずれます。
        </p>
      </section>

      <section class="card" aria-labelledby="world-h" id="world" style={{ order: c.section === 'world' ? -2 : 0 }}>
        <h2 id="world-h" class="card-h">
          世界時計
        </h2>
        <ul class="world" data-testid="world">
          {s.clock.cities.map((id, i) => {
            const city = cityById(id)!;
            const p = zonedParts(city.tz, now);
            const off = offsetMinutes(city.tz, now);
            const rel = dayRelation(p, here);
            return (
              <li class="world-row" data-city={id}>
                <div class="world-name">
                  <span class="city">{city.name}</span>
                  <span class="country">
                    {city.country}
                    {isDst(city.tz, now) && <span class="tag">夏時間</span>}
                  </span>
                </div>
                <div class="world-time">
                  <span class="num world-hm">{hm(p, settings.h12)}</span>
                  <span class={`world-day${rel !== 0 ? ' is-diff' : ''}`}>
                    {p.mo}/{p.d}（{dayLabel(rel)}）
                  </span>
                </div>
                <span class="world-diff" data-testid="world-diff">
                  {diffLabel(off - hereOff)}
                </span>
                <span class="world-ops">
                  <button type="button" class="icon-btn" aria-label={`${city.name}を上へ`} onClick={() => move(i, -1)} disabled={i === 0}>
                    ↑
                  </button>
                  <button type="button" class="icon-btn" aria-label={`${city.name}を削除`} onClick={() => setClock({ cities: s.clock.cities.filter((x) => x !== id) })}>
                    ×
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
        <div class="inline-form">
          <label for="city-add">都市を追加</label>
          <select id="city-add" value={pick} onChange={(e) => setPick((e.currentTarget as HTMLSelectElement).value)}>
            <option value="">選んでください</option>
            {CITIES.filter((x) => !s.clock.cities.includes(x.id)).map((x) => (
              <option value={x.id}>
                {x.name}
                {x.country && x.country !== x.name ? `（${x.country}）` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            class="btn"
            disabled={!pick || s.clock.cities.length >= 20}
            onClick={() => {
              setClock({ cities: [...s.clock.cities, pick] });
              setPick('');
            }}
          >
            追加
          </button>
          <button type="button" class="btn btn-ghost" onClick={() => c.share(clockQuery(s.clock, 'world'), '世界時計')}>
            共有
          </button>
        </div>
        <p class="hint">時差は「いまこの瞬間」のもので、サマータイム（夏時間）も含みます。日付は、この端末の場所から見て前日・翌日かを表示します。</p>
      </section>

      <section class="card" aria-labelledby="jihou-h" id="jihou" style={{ order: c.section === 'jihou' ? -2 : 0 }}>
        <h2 id="jihou-h" class="card-h">
          時報
        </h2>
        <div class="inline-form">
          <label for="chime-every">鳴らす間隔</label>
          <select id="chime-every" data-testid="chime-every" value={String(s.clock.chime)} onChange={(e) => setClock({ chime: Number((e.currentTarget as HTMLSelectElement).value) })}>
            {[0, ...CHIME_EVERY].map((m) => (
              <option value={String(m)}>{CHIME_LABEL[m]}</option>
            ))}
          </select>
          <button type="button" class="btn" onClick={() => playNow([...CUE_NOTES.jihouPip, ...[1, 2].flatMap((k) => CUE_NOTES.jihouPip.map((n) => ({ ...n, t: n.t + k }))), ...CUE_NOTES.jihouLong.map((n) => ({ ...n, t: n.t + 3 }))], 'jihou-test')}>
            音を試す
          </button>
        </div>
        <Toggle id="chime-sound" label="音を鳴らす（ポッ・ポッ・ポッ・ポーン）" checked={s.clock.chimeSound} onChange={(v) => setClock({ chimeSound: v })} />
        {next !== null && (
          <p class="next-chime" data-testid="next-chime" aria-live="polite">
            次の時報: <strong class="num">{hm(zonedParts(tz, next), settings.h12)}</strong>（{chimeText(zonedParts(tz, next))}）
          </p>
        )}
        <p class="hint">時報はこのページを開いている間だけ鳴ります。スマホでは画面を消さない設定（設定タブ）をおすすめします。正確な時刻あわせには、端末の時計を「自動設定」にしてください。</p>
      </section>
    </div>
  );
}
