import type { Layout } from '../lib/venue.ts';
import type { Guest, SekijiEvent } from '../lib/types.ts';

export type SeatHandlers = {
  onSeat: (t: number, s: number) => void;
  onDropSeat: (id: string, t: number, s: number) => void;
  picked: string;
  issueIds: Set<string>;
};

const surname = (n: string) => n.split(/[ 　]/)[0].slice(0, 4);

/** 会場の図（席はボタン。ドラッグでも、選んでから押しても置ける） */
export function VenueMap(p: { ev: SekijiEvent; layout: Layout; byId: Map<string, Guest>; h: SeatHandlers; mainLabel: string }) {
  const { layout: L, ev, byId, h } = p;
  const pct = (x: number, total: number) => `${(x / total) * 100}%`;
  return (
    <div class="venue-scroll">
      <div class={`venue shape-${ev.venue.shape}`} style={{ aspectRatio: `${L.width} / ${L.height}` }} data-testid="venue-map">
        {L.takasago && (
          <div
            class="takasago"
            style={{ left: pct(L.takasago.cx - L.takasago.w / 2, L.width), top: pct(L.takasago.cy - L.takasago.h / 2, L.height), width: pct(L.takasago.w, L.width), height: pct(L.takasago.h, L.height) }}
          >
            {p.mainLabel}
          </div>
        )}
        {!L.takasago && <div class="front-label">↑ 前（奥・上座側）</div>}
        <div class="door-label">入口 ↓</div>
        {L.tables.map((t) => (
          <div key={t.index}>
            <div
              class={`vtable kind-${t.kind} vside-${t.side}`}
              style={{ left: pct(t.cx - t.w / 2, L.width), top: pct(t.cy - t.h / 2, L.height), width: pct(t.w, L.width), height: pct(t.h, L.height) }}
              aria-hidden="true"
            >
              <span>{t.name}</span>
            </div>
            {t.seats.map((s, k) => {
              const id = ev.seats[t.index]?.[k] ?? '';
              const g = id ? byId.get(id) : undefined;
              const label = `${g ? `${g.name}${g.pinned ? '（固定）' : ''}` : '空席'}・${t.name}卓 ${k + 1}番の席（上座から ${s.rank + 1} 番目）`;
              return (
                <button
                  key={k}
                  type="button"
                  class={`vseat${g ? ` filled side-${g.side}` : ''}${id && id === h.picked ? ' is-picked' : ''}${id && h.issueIds.has(id) ? ' has-issue' : ''}`}
                  style={{ left: pct(s.x, L.width), top: pct(s.y, L.height) }}
                  aria-label={label}
                  title={g ? `${g.name}（${g.title || g.group || ''}）` : `${t.name}卓 空席`}
                  draggable={!!g}
                  onDragStart={(e) => g && e.dataTransfer?.setData('text/plain', g.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const gid = e.dataTransfer?.getData('text/plain');
                    if (gid) h.onDropSeat(gid, t.index, k);
                  }}
                  onClick={() => h.onSeat(t.index, k)}
                  data-seat={`${t.index}-${k}`}
                  data-guest={g?.name}
                >
                  {g ? surname(g.name) : ''}
                  {g?.pinned && <span class="pin" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 卓ごとの一覧（スマホでも押しやすい） */
export function TableCards(p: { ev: SekijiEvent; layout: Layout; byId: Map<string, Guest>; h: SeatHandlers }) {
  const { layout: L, ev, byId, h } = p;
  const order = L.tables.slice().sort((a, b) => a.index - b.index);
  return (
    <div class="table-cards" data-testid="table-cards">
      {order.map((t) => {
        const seats = t.seats.map((s, k) => ({ s, k })).sort((a, b) => a.s.rank - b.s.rank);
        const filled = (ev.seats[t.index] ?? []).filter(Boolean).length;
        return (
          <section key={t.index} class={`tcard vside-${t.side}`} aria-label={`${t.name}卓`}>
            <h4>
              {t.name}
              <small>
                {filled}/{t.seats.length} 人・上座から {t.rank + 1} 番目の卓
              </small>
            </h4>
            <ol>
              {seats.map(({ s, k }) => {
                const id = ev.seats[t.index]?.[k] ?? '';
                const g = id ? byId.get(id) : undefined;
                return (
                  <li key={k}>
                    <button
                      type="button"
                      class={`tseat${g ? ` filled side-${g.side}` : ''}${id && id === h.picked ? ' is-picked' : ''}${id && h.issueIds.has(id) ? ' has-issue' : ''}`}
                      aria-label={`${g ? `${g.name}${g.title || g.group ? ` ${g.title || g.group}` : ''}${g.pinned ? '（固定）' : ''}` : '空席'}・${t.name}卓 ${k + 1}番の席（上座から ${s.rank + 1} 番目）`}
                      draggable={!!g}
                      onDragStart={(e) => g && e.dataTransfer?.setData('text/plain', g.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const gid = e.dataTransfer?.getData('text/plain');
                        if (gid) h.onDropSeat(gid, t.index, k);
                      }}
                      onClick={() => h.onSeat(t.index, k)}
                      data-seat={`${t.index}-${k}`}
                  data-guest={g?.name}
                    >
                      <span class="tseat-no" aria-hidden="true" data-n={s.rank + 1} />
                      {g ? (
                        <span class="tseat-name">
                          {g.name}
                          {g.pinned && <span class="pin-mark" aria-hidden="true" />}
                          <small>{g.title || g.group}</small>
                        </span>
                      ) : (
                        <span class="tseat-empty">空席</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** 上座・下座の考え方の図（一般的な一例） */
export function KamizaFigure({ kind }: { kind: SekijiEvent['kind'] }) {
  if (kind === 'meeting')
    return (
      <svg viewBox="0 0 320 200" class="kamiza-fig" role="img" aria-label="会議室の上座・下座の一例: 入口から遠い奥の席が上座、入口に近い席が下座">
        <rect x="10" y="10" width="300" height="180" rx="8" class="fig-room" />
        <rect x="110" y="55" width="100" height="100" rx="4" class="fig-table" />
        <circle cx="160" cy="38" r="13" class="fig-seat s1" />
        <text x="160" y="43" class="fig-num">1</text>
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <circle cx="92" cy={75 + i * 30} r="13" class="fig-seat" />
            <text x="92" y={80 + i * 30} class="fig-num">
              {2 + i * 2}
            </text>
            <circle cx="228" cy={75 + i * 30} r="13" class="fig-seat" />
            <text x="228" y={80 + i * 30} class="fig-num">
              {3 + i * 2}
            </text>
          </g>
        ))}
        <rect x="140" y="183" width="40" height="8" class="fig-door" />
        <text x="160" y="178" class="fig-cap">入口</text>
        <text x="160" y="24" class="fig-cap">奥（議長席）</text>
      </svg>
    );
  return (
    <svg viewBox="0 0 320 210" class="kamiza-fig" role="img" aria-label="披露宴の上座・下座の一例: 高砂に近い卓ほど上座、入口に近い卓ほど下座。高砂に向かって左が新郎側、右が新婦側">
      <rect x="10" y="10" width="300" height="190" rx="8" class="fig-room" />
      <rect x="110" y="20" width="100" height="22" rx="4" class="fig-table" />
      <text x="160" y="36" class="fig-cap">高砂</text>
      {[
        [70, 80, 2],
        [160, 80, 1],
        [250, 80, 3],
        [70, 150, 5],
        [160, 150, 4],
        [250, 150, 6],
      ].map(([x, y, n]) => (
        <g key={n}>
          <circle cx={x} cy={y} r="24" class={`fig-seat${n === 1 ? ' s1' : ''}`} />
          <text x={x} y={y + 6} class="fig-num">
            {n}
          </text>
        </g>
      ))}
      <text x="70" y="120" class="fig-cap">新郎側</text>
      <text x="250" y="120" class="fig-cap">新婦側</text>
      <rect x="140" y="193" width="40" height="8" class="fig-door" />
      <text x="160" y="188" class="fig-cap">入口</text>
    </svg>
  );
}
