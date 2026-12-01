import { useEffect, useMemo, useState } from 'preact/hooks';
import { namesOf } from '../lib/roster.ts';
import { addRung, generateAmida, trace, type Amida as AmidaT } from '../lib/amida.ts';
import { summarizeNames } from '../lib/record.ts';
import { blip, fanfare } from '../lib/sound.ts';
import { PALETTE } from '../lib/state.ts';
import { RosterEditor } from './Roster.tsx';
import { ResultBar, type ToolProps } from './ui.tsx';

export const AMIDA_MAX = 30;

/** 結果の並び（足りなければ「はずれ」で埋め、空なら 1, 2, 3…） */
export function amidaResults(text: string, n: number): string[] {
  const list = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, n);
  if (!list.length) return Array.from({ length: n }, (_, i) => String(i + 1));
  while (list.length < n) list.push('はずれ');
  return list;
}

type Game = { amida: AmidaT; names: string[]; results: string[] };

export function Amida(p: ToolProps) {
  const a = p.st.amida;
  const names = useMemo(() => namesOf(p.st.roster).slice(0, AMIDA_MAX), [p.st.roster]);
  const tooMany = namesOf(p.st.roster).length > AMIDA_MAX;
  const [game, setGame] = useState<Game | null>(null);
  const [opened, setOpened] = useState<number[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [recorded, setRecorded] = useState(false);

  const make = () => {
    if (names.length < 2) {
      p.toast('参加者を 2 人以上入れてください');
      return;
    }
    setGame({ amida: generateAmida(names.length, { density: a.density }), names, results: amidaResults(a.results, names.length) });
    setOpened([]);
    setActive(null);
    setRecorded(false);
    blip();
  };

  const finishRecord = (g: Game) => {
    if (recorded) return;
    setRecorded(true);
    void p.record({
      tool: 'amida',
      method: `あみだくじ（${g.names.length} 本・横線 ${g.amida.rungs.length} 本）`,
      input: `${summarizeNames(g.names, '参加者')} ／ ${summarizeNames(g.results, '結果')}`,
      items: [...g.names, '--', ...g.results, '--', ...g.amida.rungs.map((r) => `${r.level}:${r.gap}`)],
      result: g.names.map((nm, i) => `${nm} → ${g.results[trace(g.amida, i).end]}`),
    });
  };

  const open = (i: number) => {
    if (!game) return;
    setActive(i);
    const next = opened.includes(i) ? opened : [...opened, i];
    setOpened(next);
    fanfare();
    if (next.length === game.names.length) finishRecord(game);
  };
  const openAll = () => {
    if (!game) return;
    setOpened(game.names.map((_, i) => i));
    setActive(null);
    fanfare();
    finishRecord(game);
  };

  const primary = () => {
    if (!game) return make();
    const next = game.names.findIndex((_, i) => !opened.includes(i));
    if (next >= 0) open(next);
    else make();
  };
  useEffect(() => {
    p.bindPrimary(primary);
    return () => p.bindPrimary(null);
  });

  // 描画の寸法
  const n = game?.names.length ?? 0;
  const colW = n > 16 ? 44 : n > 10 ? 56 : 72;
  const W = Math.max(1, n) * colW;
  const top = 8;
  const levelH = 22;
  const H = game ? top * 2 + (game.amida.levels + 1) * levelH : 0;
  const x = (col: number) => colW / 2 + col * colW;
  const y = (level: number) => top + (level + 1) * levelH;
  const pathD = (i: number) => {
    if (!game) return '';
    const pts = trace(game.amida, i).path;
    return pts.map((pt, k) => `${k ? 'L' : 'M'} ${x(pt.col)} ${pt.level < 0 ? 0 : pt.level >= game.amida.levels ? H : y(pt.level)}`).join(' ');
  };
  const endOf = (i: number) => (game ? trace(game.amida, i).end : 0);
  const openedEnds = new Map(opened.map((i) => [endOf(i), i]));
  const allOpen = game && opened.length === game.names.length;
  const text = game ? game.names.map((nm, i) => `${nm} → ${game.results[endOf(i)]}`).join('\n') : '';

  return (
    <div class="tool-layout">
      <div class="tool-settings card">
        <RosterEditor text={p.st.roster} onChange={p.setRoster} toast={p.toast} columns={`参加者を 1 行に 1 人（${AMIDA_MAX} 人まで）。`} />
        {tooMany && <p class="warn">あみだくじは {AMIDA_MAX} 人までです。先頭の {AMIDA_MAX} 人で作ります。</p>}
        <div class="field">
          <label for="a-results">結果（1 行に 1 つ。任意）</label>
          <textarea id="a-results" rows={4} value={a.results} placeholder={'当たり\n掃除当番\n買い出し'} onInput={(e) => p.update('amida', { results: (e.currentTarget as HTMLTextAreaElement).value })} aria-describedby="a-results-h" />
          <p class="hint" id="a-results-h">
            人数より少ないときは「はずれ」で埋めます。空なら 1, 2, 3… の番号です。
          </p>
        </div>
        <div class="field">
          <label for="a-density">横線の多さ</label>
          <select id="a-density" value={String(a.density)} onChange={(e) => p.update('amida', { density: Number((e.currentTarget as HTMLSelectElement).value) })}>
            <option value="0.2">少なめ</option>
            <option value="0.4">ふつう</option>
            <option value="0.6">多め</option>
          </select>
        </div>
      </div>

      <section class="stage card" aria-labelledby="stage-amida-h">
        <h2 class="card-h" id="stage-amida-h">
          あみだくじ
        </h2>
        <div class="stage-actions">
          <button type="button" class="btn btn-primary btn-lg" onClick={make}>
            {game ? '作り直す' : 'あみだくじを作る'}
          </button>
          {game && opened.length === 0 && (
            <button
              type="button"
              class="btn"
              onClick={() => {
                setGame({ ...game, amida: addRung(game.amida) });
                blip();
              }}
            >
              横線を 1 本足す
            </button>
          )}
          {game && !allOpen && (
            <button type="button" class="btn" onClick={openAll}>
              全員の結果を見る
            </button>
          )}
        </div>
        {game ? (
          <>
            <p class="hint">名前を押すと、線をたどって結果が開きます。</p>
            <div class="amida-scroll" tabIndex={0} role="region" aria-label="あみだくじの図">
              <div class="amida" style={{ width: `${W}px` }}>
                <div class="amida-names" style={{ gridTemplateColumns: `repeat(${n}, ${colW}px)` }}>
                  {game.names.map((nm, i) => (
                    <button key={i} type="button" class={`amida-name${opened.includes(i) ? ' done' : ''}${active === i ? ' active' : ''}`} style={{ '--c': PALETTE[i % PALETTE.length] }} onClick={() => open(i)} aria-label={`${nm}のくじをたどる`}>
                      {nm}
                    </button>
                  ))}
                </div>
                <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} class="amida-svg" role="img" aria-label={`あみだくじ（縦線 ${n} 本・横線 ${game.amida.rungs.length} 本）`}>
                  {game.names.map((_, i) => (
                    <line key={`v${i}`} x1={x(i)} y1={0} x2={x(i)} y2={H} class="amida-line" />
                  ))}
                  {game.amida.rungs.map((r, i) => (
                    <line key={`h${i}`} x1={x(r.gap)} y1={y(r.level)} x2={x(r.gap + 1)} y2={y(r.level)} class="amida-line" />
                  ))}
                  {opened.map((i) => (
                    <path key={`p${i}`} d={pathD(i)} class={`amida-path${active === i && !p.reduced ? ' draw' : ''}`} style={{ stroke: PALETTE[i % PALETTE.length] }} />
                  ))}
                </svg>
                <div class="amida-results" style={{ gridTemplateColumns: `repeat(${n}, ${colW}px)` }}>
                  {game.results.map((r, j) => {
                    const who = openedEnds.get(j);
                    return (
                      <span key={j} class={`amida-res${who !== undefined ? ' open' : ''}`} style={who !== undefined ? { '--c': PALETTE[who % PALETTE.length] } : undefined}>
                        {who !== undefined ? r : '？'}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
            <div class="big-result small" aria-live="polite" data-testid="amida-current">
              {active !== null ? (
                <>
                  <span class="big-label">{game.names[active]}</span>
                  <span class="big-name pop" key={active}>
                    {game.results[endOf(active)]}
                  </span>
                </>
              ) : (
                <span class="big-wait">{allOpen ? '全員の結果が出ました' : '名前を押してください'}</span>
              )}
            </div>
            {allOpen && (
              <>
                <table class="result-table" data-testid="amida-table">
                  <caption>全員の結果</caption>
                  <thead>
                    <tr>
                      <th scope="col">参加者</th>
                      <th scope="col">結果</th>
                    </tr>
                  </thead>
                  <tbody>
                    {game.names.map((nm, i) => (
                      <tr key={i}>
                        <th scope="row">{nm}</th>
                        <td>{game.results[endOf(i)]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ResultBar text={`あみだくじの結果\n${text}`} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord} />
              </>
            )}
          </>
        ) : (
          <div class="big-result">
            <span class="big-wait">参加者と結果を入れて「あみだくじを作る」</span>
          </div>
        )}
      </section>
    </div>
  );
}
