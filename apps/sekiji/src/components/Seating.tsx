import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { DEFAULT_AUTO, attending, autoSeat, capacityReport, compactTable, findIssues, placeGuest, unseat } from '../lib/autoseat.ts';
import { FLOWER_NAMES, MAX_PER_TABLE, MAX_SEATS_SINGLE, MAX_TABLES, buildLayout, fitSeats, isSingle, normalizeVenue, seatOf } from '../lib/venue.ts';
import { SHAPE_LABEL, SIDE_LABEL, type Guest, type Shape, type Venue } from '../lib/types.ts';
import { Card, Check, Num, Seg } from './ui.tsx';
import { KamizaFigure, TableCards, VenueMap, type SeatHandlers } from './VenueMap.tsx';

export function Seating() {
  const { ev, update, notify, picked, setPicked, go } = useApp();
  const wedding = ev.kind === 'wedding';
  const [auto, setAuto] = useState({ ...DEFAULT_AUTO, sides: wedding });
  const [view, setView] = useState<'map' | 'cards'>(() => (typeof window !== 'undefined' && window.innerWidth < 720 ? 'cards' : 'map'));
  const [msg, setMsg] = useState<string[]>([]);
  const layout = useMemo(() => buildLayout(ev.venue), [ev.venue]);
  const byId = useMemo(() => new Map(ev.guests.map((g) => [g.id, g])), [ev.guests]);
  const issues = useMemo(() => findIssues(ev.guests, ev.seats, layout, wedding), [ev.guests, ev.seats, layout, wedding]);
  const issueIds = useMemo(() => new Set(issues.filter((i) => i.kind !== 'missing').flatMap((i) => i.ids)), [issues]);
  const cap = capacityReport(ev.guests, ev.venue);
  const seated = new Set(ev.seats.flat().filter(Boolean));
  const waiting = attending(ev.guests).filter((g) => !seated.has(g.id));
  const pickedGuest = picked ? byId.get(picked) : undefined;
  const single = isSingle(ev.venue.shape);
  const mainLabel = wedding ? `高砂（${[ev.groom, ev.bride].filter(Boolean).join('・') || '新郎新婦'}）` : 'メインテーブル';

  const setVenue = (p: Partial<Venue>) =>
    update((e) => {
      const venue = normalizeVenue({ ...e.venue, ...p });
      const f = fitSeats(e.seats, venue);
      if (f.removed.length) notify(`席が減ったため ${f.removed.length} 人が未着席に戻りました`);
      return { ...e, venue, seats: f.seats };
    }, `venue-${Object.keys(p).join()}`);

  const place = (id: string, t: number, s: number) => {
    const g = byId.get(id);
    if (!g) return;
    update((e) => ({ ...e, seats: placeGuest(e.seats, id, t, s) }));
    setPicked('');
    notify(`${g.name}さんを${layout.tables[t].name}卓に置きました`);
  };

  const h: SeatHandlers = {
    picked,
    issueIds,
    onSeat: (t, s) => {
      const cur = ev.seats[t]?.[s] ?? '';
      if (picked) {
        if (picked === cur) setPicked('');
        else place(picked, t, s);
        return;
      }
      if (cur) setPicked(cur);
    },
    onDropSeat: (id, t, s) => place(id, t, s),
  };

  const runAuto = (seed: number) => {
    const r = autoSeat(ev.guests, ev.venue, ev.seats, { ...auto, seed });
    update((e) => ({ ...e, seats: r.seats, seed }));
    setPicked('');
    setMsg(r.warnings);
    notify(`自動で配置しました（シード ${seed}）`);
  };

  const venueOpts = (Object.keys(SHAPE_LABEL) as Shape[]).map((v) => ({ v, label: SHAPE_LABEL[v] }));

  return (
    <div class="stack">
      <Card title="会場の形と卓" id="venue-h">
        <Seg label="会場の形" name="shape" value={ev.venue.shape} options={venueOpts} onChange={(v) => setVenue({ shape: v, perTable: isSingle(v) ? Math.max(ev.venue.perTable, 8) : Math.min(ev.venue.perTable, v === 'classroom' ? 4 : 8) })} />
        <div class="form-grid">
          {!single && <Num id="v-tables" label="テーブルの数" value={ev.venue.tables} min={1} max={MAX_TABLES} onChange={(n) => setVenue({ tables: n })} testId="v-tables" unit="卓" />}
          <Num
            id="v-per"
            label={single ? '全体の席の数' : ev.venue.shape === 'classroom' ? '1 列（机）の人数' : '1 卓の人数'}
            value={ev.venue.perTable}
            min={single ? 4 : 1}
            max={single ? MAX_SEATS_SINGLE : ev.venue.shape === 'classroom' ? 8 : MAX_PER_TABLE}
            onChange={(n) => setVenue({ perTable: n })}
            testId="v-per"
            unit="人"
          />
          {!single && ev.venue.shape !== 'kushi' && (
            <div class="field">
              <label for="v-cols">横に並べる数</label>
              <select id="v-cols" value={ev.venue.cols} onChange={(e) => setVenue({ cols: Number((e.target as HTMLSelectElement).value) })}>
                <option value={0}>自動</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} 列
                  </option>
                ))}
              </select>
            </div>
          )}
          <div class="field">
            <label for="v-naming">卓名</label>
            <select id="v-naming" value={ev.venue.naming} onChange={(e) => setVenue({ naming: (e.target as HTMLSelectElement).value as Venue['naming'] })}>
              <option value="alpha">A・B・C…</option>
              <option value="number">1・2・3…</option>
              <option value="flower">{FLOWER_NAMES.slice(0, 3).join('・')}…（花・木の名前）</option>
              <option value="custom">自由に付ける</option>
            </select>
          </div>
        </div>
        {ev.venue.naming === 'custom' && (
          <div class="field wide">
            <label for="v-custom">卓名（1 行に 1 つ、上から順に）</label>
            <textarea id="v-custom" rows={3} value={ev.venue.customNames.join('\n')} onInput={(e) => setVenue({ customNames: (e.target as HTMLTextAreaElement).value.split('\n').slice(0, 40) })} />
          </div>
        )}
        <Check label={wedding ? '高砂（新郎新婦の席）を置く' : 'メインテーブル（前の席）を置く'} checked={ev.venue.takasago} onChange={(v) => setVenue({ takasago: v })} />
        <p class={`cap ${cap.diff < 0 ? 'is-ng' : 'is-ok'}`} data-testid="capacity" role="status">
          出席・未定 <strong>{cap.attending}</strong> 人 ／ 席 <strong>{cap.seats}</strong> 席 →{' '}
          {cap.diff >= 0 ? `${cap.diff} 席の余り` : `${-cap.diff} 席の不足`}
          {(cap.children > 0 || cap.infants > 0) && `（子ども ${cap.children}・幼児 ${cap.infants} を含む）`}
          {!single && cap.diff < 0 && (
            <button type="button" class="btn small" onClick={() => setVenue({ tables: Math.min(MAX_TABLES, cap.tablesNeeded) })}>
              {cap.tablesNeeded} 卓にする
            </button>
          )}
        </p>
      </Card>

      <Card title="自動で配置" id="auto-h">
        <div class="checks">
          <Check label="グループ（職場・友人など）をまとめる" checked={auto.group} onChange={(v) => setAuto({ ...auto, group: v })} testId="auto-group" />
          {wedding && <Check label="新郎側・新婦側を分ける（向かって左が新郎側）" checked={auto.sides} onChange={(v) => setAuto({ ...auto, sides: v })} testId="auto-sides" />}
          <Check label="上座から格（肩書き）の順に" checked={auto.byRank} onChange={(v) => setAuto({ ...auto, byRank: v })} testId="auto-rank" />
          <Check label="「一緒にしない」組み合わせを守る" checked={auto.avoid} onChange={(v) => setAuto({ ...auto, avoid: v })} testId="auto-avoid" />
          <Check label="固定（📌）した人は動かさない" checked={auto.keepPinned} onChange={(v) => setAuto({ ...auto, keepPinned: v })} testId="auto-pin" />
        </div>
        <div class="actions">
          <button type="button" class="btn primary" onClick={() => runAuto(ev.seed)} disabled={!ev.guests.length} data-testid="auto-run">
            自動で配置する
          </button>
          <button type="button" class="btn" onClick={() => runAuto((ev.seed % 99999) + 1)} disabled={!ev.guests.length} data-testid="auto-next">
            別の案（シードを変える）
          </button>
          <div class="field inline">
            <label for="seed">シード</label>
            <input
              id="seed"
              type="number"
              min={1}
              max={99999}
              value={ev.seed}
              data-testid="seed"
              onChange={(e) => {
                const n = Math.round(Number((e.target as HTMLInputElement).value));
                if (n >= 1 && n <= 99999) update((x) => ({ ...x, seed: n }), 'seed');
              }}
            />
          </div>
        </div>
        <p class="small muted">同じシードなら、何度押しても同じ配置になります。気に入った配置のシードを控えておけば、あとで同じ配置に戻せます。</p>
        {msg.length > 0 && (
          <ul class="notes warn" data-testid="auto-warn">
            {msg.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="席の配置（手直し）"
        id="map-h"
        actions={<Seg label="表示" name="view" small hideLegend value={view} options={[{ v: 'map', label: '図' }, { v: 'cards', label: '卓ごとの一覧' }]} onChange={setView} />}
      >
        <p class="small">
          <strong>パソコン:</strong> 名前をドラッグして席へ。 <strong>スマホ・キーボード:</strong> 名前を押して（Enter）選び、置きたい席を押す。座っている人を押すと選べて、別の席に置くと入れ替わります。
        </p>
        <div class="picked-bar" role="status" data-testid="picked-bar">
          {pickedGuest ? (
            <>
              <span>
                選択中: <strong>{pickedGuest.name}</strong>
                {seatOf(ev.seats, pickedGuest.id) ? `（${layout.tables[seatOf(ev.seats, pickedGuest.id)!.t].name}卓）` : '（未着席）'} → 置きたい席を押してください
              </span>
              <span class="picked-acts">
                <button
                  type="button"
                  class="btn small"
                  onClick={() => update((e) => ({ ...e, guests: e.guests.map((g) => (g.id === pickedGuest.id ? { ...g, pinned: !g.pinned } : g)) }))}
                  data-testid="pin-toggle"
                >
                  {pickedGuest.pinned ? '固定を外す' : '📌 固定する'}
                </button>
                {seatOf(ev.seats, pickedGuest.id) && (
                  <button
                    type="button"
                    class="btn small"
                    onClick={() => {
                      update((e) => ({ ...e, seats: unseat(e.seats, pickedGuest.id) }));
                      setPicked('');
                    }}
                    data-testid="unseat"
                  >
                    席から外す
                  </button>
                )}
                <button type="button" class="btn small ghost" onClick={() => setPicked('')}>
                  やめる（Esc）
                </button>
              </span>
            </>
          ) : (
            <span class="muted">名前を選ぶと、ここに操作が出ます。</span>
          )}
        </div>
        <div class="seat-layout">
          <div
            class="waiting"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer?.getData('text/plain');
              if (id) update((x) => ({ ...x, seats: unseat(x.seats, id) }));
            }}
          >
            <h4>
              未着席 <span class="count-badge">{waiting.length}</span>
            </h4>
            {waiting.length === 0 ? (
              <p class="small muted">{ev.guests.length ? '出席・未定の人は全員座っています。' : '招待客がいません。'}</p>
            ) : (
              <ul class="waiting-list" data-testid="waiting">
                {waiting.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      class={`gchip side-${g.side}${picked === g.id ? ' is-picked' : ''}`}
                      draggable
                      onDragStart={(e) => e.dataTransfer?.setData('text/plain', g.id)}
                      onClick={() => setPicked(picked === g.id ? '' : g.id)}
                      aria-pressed={picked === g.id}
                    >
                      {g.name}
                      <small>{[wedding && g.side !== 'none' ? SIDE_LABEL[g.side] : '', g.group].filter(Boolean).join('・')}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!ev.guests.length && (
              <button type="button" class="btn small" onClick={() => go('guests')}>
                招待客を入れる
              </button>
            )}
          </div>
          <div class="seat-main">{view === 'map' ? <VenueMap ev={ev} layout={layout} byId={byId} h={h} mainLabel={mainLabel} /> : <TableCards ev={ev} layout={layout} byId={byId} h={h} />}</div>
        </div>
        <div class="actions">
          <button
            type="button"
            class="btn small"
            onClick={() => {
              let s = ev.seats;
              layout.tables.forEach((t) => (s = compactTable(s, layout, t.index, byId)));
              update((e) => ({ ...e, seats: s }));
              notify('各卓の中を格の順に並べ直しました');
            }}
          >
            卓の中を格の順に並べ直す
          </button>
          <button
            type="button"
            class="btn small ghost"
            onClick={() => {
              const keep = new Set(ev.guests.filter((g) => g.pinned).map((g) => g.id));
              update((e) => ({ ...e, seats: e.seats.map((r) => r.map((s) => (keep.has(s) ? s : ''))) }));
              notify('固定した人以外の席を空けました（元に戻せます）');
            }}
          >
            固定した人以外の席を空ける
          </button>
          <button
            type="button"
            class="btn small ghost"
            onClick={() => update((e) => ({ ...e, guests: e.guests.map((g: Guest) => (g.pinned ? { ...g, pinned: false } : g)) }))}
          >
            固定をすべて外す
          </button>
        </div>
        {issues.length > 0 ? (
          <ul class="notes warn" data-testid="issues">
            {issues.map((i, k) => (
              <li key={k}>{i.text}</li>
            ))}
          </ul>
        ) : (
          ev.guests.length > 0 && (
            <p class="notes ok" data-testid="issues-ok">
              ✓ 気になる点はありません（一緒にしない・側・欠席・未着席を確認しました）
            </p>
          )
        )}
      </Card>

      <Card title="上座・下座の考え方（一般的な一例）" id="kamiza-h">
        <div class="kamiza">
          <KamizaFigure kind={ev.kind} />
          <div class="small">
            {ev.kind === 'meeting' ? (
              <ul>
                <li>入口から遠い奥の席が上座、入口に近い席が下座とされることが多いです。</li>
                <li>議長席（短い辺）がある机では、議長席に近いほど上座と考えることがあります。</li>
                <li>窓・景色・エアコンの位置などで変えることもあります。社内の慣習があれば、それに合わせてください。</li>
              </ul>
            ) : (
              <ul>
                <li>高砂（新郎新婦の席）に近い卓ほど上座、入口に近い卓ほど下座とされることが多いです。</li>
                <li>高砂に向かって左が新郎側、右が新婦側にすることが多いです。</li>
                <li>主賓・上司など目上の方を上座に、親族・家族は入口に近い末席にすることが一般的です。</li>
                <li>卓の中でも、高砂に近い席を上座と考えることがあります。</li>
                <li>会場・地域・家の考え方で違います。迷ったら式場の担当者に確かめてください。</li>
              </ul>
            )}
            <p class="muted">この図の番号は、自動配置で使う「上座の順」と同じ考え方です。</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
