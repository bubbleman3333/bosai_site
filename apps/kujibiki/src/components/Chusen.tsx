import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { nameKey, parseRoster } from '../lib/roster.ts';
import { parsePrizes } from '../lib/misc.ts';
import { randInt, sampleIndices } from '../lib/rng.ts';
import { summarizeNames } from '../lib/record.ts';
import { drumroll, fanfare } from '../lib/sound.ts';
import { RosterEditor } from './Roster.tsx';
import { Check, NumField, ResultBar, Segmented, wait, type ToolProps } from './ui.tsx';

type Win = { label: string; name: string; alt: boolean };

const PAST_KEY = 'kujibiki:v1:past';
const loadPast = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(PAST_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const savePast = (v: string[]) => {
  try {
    localStorage.setItem(PAST_KEY, JSON.stringify(v));
  } catch {
    /* 保存できなくても続ける */
  }
};

export function Chusen(p: ToolProps) {
  const c = p.st.chusen;
  const set = (v: Partial<typeof c>) => p.update('chusen', v);
  const parsed = useMemo(() => parseRoster(p.st.roster), [p.st.roster]);
  const [past, setPast] = useState<string[]>(loadPast);
  const pastSet = new Set(past);
  const pool = c.excludePast ? parsed.members.filter((m) => !pastSet.has(nameKey(m.name))) : parsed.members;
  const prizes = useMemo(() => parsePrizes(c.prizes), [c.prizes]);
  const total = c.usePrizes ? prizes.reduce((s, x) => s + x.count, 0) : c.count;

  const [seq, setSeq] = useState<Win[]>([]);
  const [shown, setShown] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const rolling = useRef(false);
  const [, force] = useState(0);

  const reveal = async (n: number) => {
    if (rolling.current || !seq.length) return;
    rolling.current = true;
    force((x) => x + 1);
    const names = pool.length ? pool.map((m) => m.name) : seq.map((w) => w.name);
    if (!p.reduced) {
      drumroll(n > 1 ? 1 : 1.2);
      const end = performance.now() + (n > 1 ? 1000 : 1200);
      while (performance.now() < end) {
        setFlash(names[randInt(names.length)]);
        await wait(70);
      }
    }
    setFlash(null);
    setShown((s) => Math.min(seq.length, s + n));
    fanfare();
    rolling.current = false;
    force((x) => x + 1);
  };

  const draw = async () => {
    if (rolling.current) return;
    if (!parsed.members.length) {
      p.toast('名簿に名前を入れてください');
      return;
    }
    if (!pool.length) {
      p.toast('抽選できる人がいません（当選済みをリセットするか、「前回までの当選者を除く」をオフに）');
      return;
    }
    if (total < 1) {
      p.toast('当選人数（景品の数）を入れてください');
      return;
    }
    if (total > pool.length) {
      p.toast(`当選 ${total} 人に対して、抽選できる人が ${pool.length} 人しかいません`);
      return;
    }
    const need = Math.min(pool.length, total + c.alternates);
    const useW = c.useWeight && parsed.hasWeight;
    const idx = sampleIndices(pool.length, need, useW ? pool.map((m) => m.weight) : undefined);
    const picked = idx.map((i) => pool[i].name);
    // 先に引いた人から 1 等・2 等…（景品なしは当選 1・2…）
    const labels: Array<[string, number]> = [];
    if (c.usePrizes) prizes.forEach((pz, g) => { for (let k = 0; k < pz.count; k++) labels.push([pz.count > 1 ? `${pz.name}（${k + 1}）` : pz.name, g]); });
    else for (let k = 0; k < total; k++) labels.push([total > 1 ? `当選 ${k + 1}` : '当選', 0]);
    const wins: Win[] = picked.slice(0, total).map((name, i) => ({ label: labels[i][0], name, alt: false }));
    const alts: Win[] = picked.slice(total).map((name, i) => ({ label: `補欠 ${i + 1}`, name, alt: true }));
    // 下の賞から発表: 賞の順だけ逆にする（同じ賞の中は (1)(2)… の順）
    const order = c.usePrizes && c.lowFirst ? wins.map((w, i) => ({ w, g: labels[i][1], i })).sort((a, b) => b.g - a.g || a.i - b.i).map((x) => x.w) : wins;
    const nextSeq = [...order, ...alts];
    setSeq(nextSeq);
    setShown(0);
    const nextPast = [...new Set([...past, ...wins.map((w) => nameKey(w.name))])];
    setPast(nextPast);
    savePast(nextPast);
    void p.record({
      tool: 'chusen',
      method: `${pool.length} 人から${c.usePrizes ? `景品 ${prizes.length} 種・計 ${total} 人` : ` ${total} 人`}を重複なしで抽選${alts.length ? `（補欠 ${alts.length} 人）` : ''}${useW ? '・口数（重み）あり' : ''}${c.excludePast && past.length ? `・当選済み ${parsed.members.length - pool.length} 人を除外` : ''}`,
      input: summarizeNames(pool.map((m) => m.name), '候補'),
      items: pool.map((m) => (useW ? `${m.name}\t${m.weight}` : m.name)),
      result: [...wins, ...alts].map((w) => `${w.label}: ${w.name}`),
    });
    if (c.reveal === 'all') {
      // 状態の反映を待ってからまとめて発表
      setTimeout(() => void revealAllNow(nextSeq.length), 0);
    }
  };
  const revealAllNow = async (n: number) => {
    rolling.current = true;
    force((x) => x + 1);
    if (!p.reduced) {
      drumroll(1);
      const names = pool.map((m) => m.name);
      const end = performance.now() + 1000;
      while (performance.now() < end) {
        setFlash(names[randInt(names.length)]);
        await wait(70);
      }
    }
    setFlash(null);
    setShown(n);
    fanfare();
    rolling.current = false;
    force((x) => x + 1);
  };

  const pending = seq.length > 0 && shown < seq.length;
  const primary = () => (pending ? void reveal(1) : void draw());
  useEffect(() => {
    p.bindPrimary(primary);
    return () => p.bindPrimary(null);
  });

  const visible = seq.slice(0, shown);
  const current = flash ?? (shown > 0 ? seq[shown - 1] : null);
  const resultText = visible.map((w) => `${w.label}: ${w.name}`).join('\n');

  return (
    <div class="tool-layout">
      <div class="tool-settings card">
        <RosterEditor text={p.st.roster} onChange={p.setRoster} toast={p.toast} columns="列は「名前, グループ, 経験, 口数」。口数（応募数）を使うときは 4 列目に数字を入れます。" />
        <Check id="c-prizes" label="景品ごとに抽選する" checked={c.usePrizes} onChange={(v) => set({ usePrizes: v })} />
        {c.usePrizes ? (
          <div class="field">
            <label for="c-prize-text">景品（1 行に 1 つ。「x2」で 2 人）</label>
            <textarea id="c-prize-text" rows={4} value={c.prizes} onInput={(e) => set({ prizes: (e.currentTarget as HTMLTextAreaElement).value })} aria-describedby="c-prize-h" />
            <p class="hint" id="c-prize-h">
              上から 1 等・2 等…の順に書きます。合計 {total} 人。
            </p>
            <Check id="c-low" label="下の賞から順に発表する" checked={c.lowFirst} onChange={(v) => set({ lowFirst: v })} />
          </div>
        ) : (
          <NumField id="c-count" label="当選人数" value={c.count} min={1} max={1000} suffix="人" onChange={(v) => set({ count: v })} />
        )}
        <NumField id="c-alt" label="補欠の人数" value={c.alternates} min={0} max={100} suffix="人" onChange={(v) => set({ alternates: v })} />
        <Check
          id="c-past"
          label="前回までの当選者を除く"
          checked={c.excludePast}
          onChange={(v) => set({ excludePast: v })}
          hint={past.length ? `当選済み ${past.length} 人（この端末に記録）` : '続けて抽選しても、同じ人が当たらないようにします'}
        />
        {past.length > 0 && (
          <button
            type="button"
            class="btn btn-sm btn-ghost"
            onClick={() => {
              setPast([]);
              savePast([]);
              p.toast('当選済みの記録をリセットしました');
            }}
          >
            当選済みをリセット
          </button>
        )}
        <Check id="c-weight" label="口数（重み）を使う" checked={c.useWeight} disabled={!parsed.hasWeight} onChange={(v) => set({ useWeight: v })} hint={parsed.hasWeight ? '口数が多い人ほど当たりやすくなります' : '名簿の 4 列目に口数を入れると使えます'} />
        <Segmented
          name="c-reveal"
          legend="発表のしかた"
          value={c.reveal}
          options={[
            ['one', '1 人ずつ'],
            ['all', 'まとめて'],
          ]}
          onChange={(v) => set({ reveal: v })}
        />
      </div>

      <section class="stage card" aria-labelledby="stage-chusen-h">
        <h2 class="card-h" id="stage-chusen-h">
          抽選
        </h2>
        <p class="stage-meta">
          候補 {pool.length} 人{parsed.members.length > pool.length ? `（当選済み ${parsed.members.length - pool.length} 人を除く）` : ''} ・ 当選 {total} 人{c.alternates ? ` ・ 補欠 ${c.alternates} 人` : ''}
        </p>
        <div class={`big-result${flash ? ' rolling' : ''}`} aria-live="polite" aria-busy={!!flash} data-testid="chusen-current">
          {current ? (
            typeof current === 'string' ? (
              <span class="big-name flicker">{current}</span>
            ) : (
              <>
                <span class="big-label">{current.label}</span>
                <span class="big-name pop" key={shown}>
                  {current.name}
                </span>
              </>
            )
          ) : (
            <span class="big-wait">{seq.length ? '「発表する」を押してください' : '「抽選する」を押してください'}</span>
          )}
        </div>
        <div class="stage-actions">
          {pending ? (
            <>
              <button type="button" class="btn btn-primary btn-lg" onClick={() => void reveal(1)} disabled={rolling.current}>
                {shown === 0 ? '発表する' : '次を発表'}（{shown + 1}/{seq.length}）
              </button>
              <button type="button" class="btn" onClick={() => void reveal(seq.length - shown)} disabled={rolling.current}>
                残りをまとめて発表
              </button>
            </>
          ) : (
            <button type="button" class="btn btn-primary btn-lg" onClick={() => void draw()} disabled={rolling.current}>
              {seq.length ? 'もう一度抽選する' : '抽選する'}
            </button>
          )}
        </div>
        <p class="key-hint">スペースキーでも抽選・発表できます</p>
        {visible.length > 0 && (
          <>
            <ol class="win-list" data-testid="chusen-list">
              {visible.map((w, i) => (
                <li key={i} class={w.alt ? 'alt' : ''}>
                  <span class="win-label">{w.label}</span>
                  <span class="win-name">{w.name}</span>
                </li>
              ))}
            </ol>
            {!pending && <ResultBar text={`抽選の結果\n${resultText}`} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord} />}
          </>
        )}
      </section>
    </div>
  );
}
