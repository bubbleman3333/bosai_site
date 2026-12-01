import { formatJa, fromSerial, isValid, toSerial, weekday, WEEKDAYS } from '../lib/date.ts';
import { ERAS, eraYearLabel, fromWareki, parseWarekiText, toWareki, yearToWareki } from '../lib/wareki.ts';
import { eto } from '../lib/age.ts';
import { Chips, Facts, Note, ResultCard } from '../components/ui.tsx';
import type { ToolDef, ToolProps } from './types.ts';

type Out = { label: string; big: string; wd?: number; summary: string; warning?: string; year: number; serial?: number };

function convert(q: string): Out | { error: string } | null {
  if (!q.trim()) return null;
  const r = parseWarekiText(q);
  if (!r) return { error: '読み取れませんでした。「令和6年」「R6.4.1」「平成元年1月8日」「1989」「2024/4/1」のように入力してください' };
  if (r.western) {
    if (r.year < 1868 || r.year > 2200) return { error: '西暦 1868 年（明治元年）以降で入力してください' };
    if (r.m !== undefined && r.d !== undefined) {
      if (!isValid(r.year, r.m, r.d)) return { error: `${r.year}年${r.m}月${r.d}日という日付はありません` };
      const s = toSerial(r.year, r.m, r.d);
      const w = toWareki(s);
      if (!w) return { error: '明治より前の日付です' };
      return { label: `西暦 ${formatJa(s)}`, big: w.text, wd: weekday(s), summary: `${formatJa(s, { weekday: false })} = ${w.text}`, year: r.year, serial: s };
    }
    if (r.m !== undefined) {
      const s = toSerial(r.year, r.m, 1);
      const w = toWareki(s)!;
      return { label: `西暦 ${r.year}年${r.m}月`, big: `${w.era.name}${eraYearLabel(w.year)}年${r.m}月`, summary: `${r.year}年${r.m}月 = ${w.era.name}${eraYearLabel(w.year)}年${r.m}月`, year: r.year };
    }
    const list = yearToWareki(r.year);
    const big = list.map((x) => x.label).join('／');
    return { label: `西暦 ${r.year}年`, big, summary: `${r.year}年 = ${big}`, year: r.year };
  }
  const res = fromWareki(r.era!, r.year, r.m, r.d);
  if (!res.ok) return { error: res.error };
  const label = `${r.era}${eraYearLabel(r.year)}年${r.m ? `${r.m}月` : ''}${r.d ? `${r.d}日` : ''}`;
  if (res.serial !== undefined) return { label, big: formatJa(res.serial, { weekday: false }), wd: weekday(res.serial), summary: `${label} = ${formatJa(res.serial, { weekday: false })}`, warning: res.warning, year: res.y, serial: res.serial };
  const big = `${res.y}年${r.m ? `${r.m}月` : ''}`;
  return { label, big, summary: `${label} = ${big}`, warning: res.warning, year: res.y };
}

function View({ p, set, today, base }: ToolProps) {
  const q = p.q ?? '';
  const out = convert(q);
  const thisYear = fromSerial(today).y;
  const append = (t: string) => set({ q: t });
  let body = null;
  if (out && 'error' in out) body = <Note tone="warn">{out.error}</Note>;
  else if (out) {
    const e = eto(out.year);
    const age = thisYear - out.year;
    const equivalents = ERAS.filter((era) => out.year >= fromSerial(era.start).y).map((era) => {
      const n = out.year - era.offset;
      const real = yearToWareki(out.year).some((x) => x.era === era);
      return `${era.name}${eraYearLabel(n)}年${real ? '' : '相当'}`;
    });
    body = (
      <ResultCard
        label={out.label}
        big={
          <>
            <span class="big-num">{out.big}</span>
            {out.wd !== undefined && <span class={`big-wd wd-${out.wd}`}>（{WEEKDAYS[out.wd]}）</span>}
          </>
        }
        sub={out.warning ? undefined : out.serial !== undefined ? toWareki(out.serial)?.short : undefined}
        summary={out.summary}
        peek={out.big}
      >
        {out.warning && <Note tone="warn">{out.warning}</Note>}
        <Facts
          items={[
            ['干支', `${e.emoji} ${e.label}・${e.kanshi}（${e.kanshiReading}）`],
            age >= 0 && [`${thisYear}年の満年齢`, `${age}歳（この年生まれで、誕生日後）`],
            ['西暦', `${out.year}年`, String(out.year)],
            ['ほかの元号で数えると', equivalents.join('・')],
          ]}
        />
      </ResultCard>
    );
  }
  return (
    <div class="tool-grid">
      <div class="inputs card">
        <div class="field">
          <label class="field-label" for="wareki-q">
            和暦または西暦
          </label>
          <input id="wareki-q" class="big-input" type="text" autoComplete="off" spellcheck={false} value={q} placeholder="令和8年・R8.12.1・1989・2019/5/1" onInput={(e) => set({ q: (e.target as HTMLInputElement).value })} />
          <p class="hint">元号は漢字・1 文字（令）・アルファベット（R H S T M）で。「元年」も使えます。</p>
        </div>
        <Chips
          label="元号を入力"
          items={ERAS.slice()
            .reverse()
            .map((e) => ({ label: `${e.name}（${e.alpha}）`, onClick: () => append(`${e.name}${/^\d/.test(q.replace(/^\D+/, '')) ? q.replace(/^\D+/, '') : ''}`) }))}
        />
        <Chips
          label="例"
          items={['令和元年5月1日', '平成31年4月30日', 'S64.1.7', '1989', String(thisYear), '平成32年'].map((x) => ({ label: x, onClick: () => set({ q: x }) }))}
        />
      </div>
      <div class="output">
        {body ?? (
          <section class="result tone-muted" data-testid="result">
            <p class="result-label">和暦⇔西暦</p>
            <p class="result-empty">和暦か西暦を入力すると、変換結果が表示されます。</p>
          </section>
        )}
        <section class="card" aria-labelledby="eras-h">
          <h2 id="eras-h" class="card-h">元号の始まりと計算式</h2>
          <table class="simple">
            <thead>
              <tr>
                <th scope="col">元号</th>
                <th scope="col">始まり</th>
                <th scope="col">西暦 →</th>
              </tr>
            </thead>
            <tbody>
              {ERAS.slice()
                .reverse()
                .map((e) => (
                  <tr key={e.name}>
                    <th scope="row">
                      {e.name}（{e.alpha}）
                    </th>
                    <td>{formatJa(e.start, { weekday: false })}</td>
                    <td>西暦 − {e.offset}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p class="small muted">
            一覧は <a href={`${base}wareki-hayamihyou/`}>和暦早見表</a> へ。
          </p>
        </section>
      </div>
    </div>
  );
}

export const wareki: ToolDef = {
  id: 'wareki',
  defaults: (today) => ({ q: toWareki(today)?.text ?? '' }),
  View,
};
