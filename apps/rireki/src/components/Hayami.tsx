import { useEffect, useState } from 'preact/hooks';
import { COURSES, isHayaumare, normalizeAdjust, schoolEvents, schoolYearOf, type Adjust } from '../core/gakureki.ts';
import type { Resume, Row } from '../core/types.ts';
import { warekiYear } from '../core/wareki.ts';
import { Select, TextField } from './ui.tsx';

const NUMS = (n: number, from = 0) => Array.from({ length: n - from + 1 }, (_, i) => ({ v: String(i + from), t: `${i + from} 年` }));

/** 学歴の早見表（生年月日 → 入学・卒業の年月）。選んだ行を履歴書の学歴欄に入れる */
export function Hayami({ r, set, onInserted }: { r: Resume; set: (patch: Partial<Resume>) => void; onInserted: () => void }) {
  const a = normalizeAdjust(r.adjust);
  const setA = (patch: Partial<Adjust>) => set({ adjust: normalizeAdjust({ ...a, ...patch }) });
  const events = schoolEvents(r.birth, a);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  // 既定: 中学校卒業から（義務教育の卒業から書くのが一般的）
  useEffect(() => {
    setPicked(new Set(events.filter((e) => e.id !== 'elem-in' && e.id !== 'elem-out' && e.id !== 'junior-in').map((e) => e.id)));
  }, [r.birth, a.course, a.ronin, a.delayJunior, a.delayHigh, a.delayCollege, a.senmonYears, a.masterYears, a.doctorYears]);
  const [mode, setMode] = useState<'replace' | 'append'>('replace');

  const insert = () => {
    const rows: Row[] = events.filter((e) => picked.has(e.id)).map((e) => ({ y: e.y, m: e.m, text: e.label }));
    if (!rows.length) return;
    set({ edu: mode === 'replace' ? rows : [...r.edu, ...rows].sort((x, y) => x.y * 100 + x.m - (y.y * 100 + y.m)) });
    onInserted();
  };
  const sy = schoolYearOf(r.birth);
  return (
    <div class="hayami" data-testid="hayami">
      <div class="grid3">
        <TextField label="生年月日" type="date" value={r.birth} field="hayami-birth" onInput={(birth) => set({ birth })} />
        <Select label="最終学歴" value={a.course} onChange={(course) => setA({ course })} options={COURSES.map((c) => ({ v: c.id, t: c.label }))} field="hayami-course" />
        {a.course === 'senmon' && <Select label="専門学校の年数" value={String(a.senmonYears)} onChange={(v) => setA({ senmonYears: +v })} options={NUMS(4, 1)} />}
        {a.course !== 'high' && <Select label="浪人" value={String(a.ronin)} onChange={(v) => setA({ ronin: +v })} options={NUMS(5)} field="hayami-ronin" hint="高校卒業から次の学校の入学まで" />}
        <Select label="中学までの留年・留学" value={String(a.delayJunior)} onChange={(v) => setA({ delayJunior: +v })} options={NUMS(3)} />
        <Select label="高校の留年・休学・留学" value={String(a.delayHigh)} onChange={(v) => setA({ delayHigh: +v })} options={NUMS(3)} field="hayami-delay-high" />
        {a.course !== 'high' && <Select label="大学・専門・短大の留年・休学・留学" value={String(a.delayCollege)} onChange={(v) => setA({ delayCollege: +v })} options={NUMS(5)} field="hayami-delay-college" />}
        {(a.course === 'master' || a.course === 'doctor') && <Select label="修士の年数" value={String(a.masterYears)} onChange={(v) => setA({ masterYears: +v })} options={NUMS(4, 1)} />}
      </div>
      {!r.birth && <p class="hint">生年月日を入れると、入学・卒業の年月が出ます。</p>}
      {r.birth && sy !== null && (
        <p class="hayami-note" data-testid="hayami-note">
          {isHayaumare(r.birth)
            ? `早生まれ（1/1〜4/1 生まれ）なので、${sy} 年 4 月 2 日〜${sy + 1} 年 4 月 1 日生まれの学年です。`
            : `${sy} 年 4 月 2 日〜${sy + 1} 年 4 月 1 日生まれの学年です。`}
        </p>
      )}
      {events.length > 0 && (
        <>
          <div class="tbl-wrap" role="region" aria-label="入学・卒業の年月" tabIndex={0}>
            <table class="tbl" data-testid="hayami-table">
              <thead>
                <tr>
                  <th scope="col">入れる</th>
                  <th scope="col">できごと</th>
                  <th scope="col">西暦</th>
                  <th scope="col">和暦</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id} data-ev={e.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`${e.label.replace(/【　】/g, '')}を学歴欄に入れる`}
                        checked={picked.has(e.id)}
                        onChange={(ev) => {
                          const s = new Set(picked);
                          if (ev.currentTarget.checked) s.add(e.id);
                          else s.delete(e.id);
                          setPicked(s);
                        }}
                      />
                    </td>
                    <th scope="row">{e.label.replace(/【　】/g, '').replace(/\s+/g, ' ').trim()}</th>
                    <td class="num">
                      {e.y}年{e.m}月
                    </td>
                    <td class="num">
                      {warekiYear(e.y, e.m, 1)}
                      {e.m}月
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div class="hayami-actions">
            <fieldset class="seg compact">
              <legend>入れ方</legend>
              <div class="seg-row">
                <label class={`seg-opt${mode === 'replace' ? ' on' : ''}`}>
                  <input type="radio" name="hmode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                  <span>学歴欄を置き換える</span>
                </label>
                <label class={`seg-opt${mode === 'append' ? ' on' : ''}`}>
                  <input type="radio" name="hmode" checked={mode === 'append'} onChange={() => setMode('append')} />
                  <span>今の学歴に足す</span>
                </label>
              </div>
            </fieldset>
            <button type="button" class="btn primary" onClick={insert} data-testid="hayami-insert" disabled={!picked.size}>
              選んだ {picked.size} 行を学歴欄に入れる
            </button>
          </div>
          <p class="hint">学校名の【　】は、入れたあとで正式な名前に書き換えてください（「チェック」で残っている所を知らせます）。9 月入学・編入・飛び級などは、年月を手で直してください。</p>
        </>
      )}
    </div>
  );
}
