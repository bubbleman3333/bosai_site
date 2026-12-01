import { cheapest, chukaiFee, hoshoFee, initialCosts, m10Label, monthly, mulDiv, totalCost } from '../core/calc.ts';
import { useApp } from './ctx.ts';
import { Card, Note, Select, yen } from './ui.tsx';

export function Hikaku() {
  const { data, update, go, toast } = useApp();
  const list = data.list;
  const years = data.years;
  const months = years * 12;
  const best = cheapest(list, months);

  const edit = (id: string) => {
    const b = list.find((x) => x.id === id);
    if (!b) return;
    update((d) => ({ ...d, draft: { ...b } }));
    go('shoki', 'shoki-form');
  };
  const remove = (id: string) => {
    const idx = list.findIndex((x) => x.id === id);
    const b = list[idx];
    if (!b) return;
    update((d) => ({ ...d, list: d.list.filter((x) => x.id !== id) }));
    toast(`「${b.name}」を消しました`, () => update((d) => (d.list.some((x) => x.id === b.id) ? d : { ...d, list: [...d.list.slice(0, idx), b, ...d.list.slice(idx)] })));
  };
  const move = (id: string, dir: -1 | 1) =>
    update((d) => {
      const i = d.list.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.list.length) return d;
      const l = [...d.list];
      [l[i], l[j]] = [l[j], l[i]];
      return { ...d, list: l };
    });

  if (!list.length)
    return (
      <div class="panel-body">
        <Card title="物件の比較表" id="hikaku-table">
          <p class="empty">まだ保存した物件がありません。「初期費用」で物件の条件を入れて「比較表に保存」を押すと、ここに並びます。</p>
          <button type="button" class="btn primary" onClick={() => go('shoki', 'shoki-form')}>
            初期費用を入れる
          </button>
        </Card>
      </div>
    );

  const rows = list.map((b) => ({ b, init: initialCosts(b), t: totalCost(b, months) }));
  const R = (label: string, f: (r: (typeof rows)[number]) => string, cls = '') => (
    <tr class={cls}>
      <th scope="row">{label}</th>
      {rows.map((r) => (
        <td key={r.b.id} class={r.b.id === best ? 'best' : ''}>
          {f(r)}
        </td>
      ))}
    </tr>
  );

  return (
    <div class="panel-body">
      <Card title="物件の比較表" id="hikaku-table" lead="初期費用だけでなく、住む年数ぶんの家賃・更新料まで含めた総額で比べます。">
        <div class="hk-top">
          <Select label="住む年数" value={years} testid="years" options={Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: `${i + 1} 年（${(i + 1) * 12} か月）` }))} onChange={(y) => update((d) => ({ ...d, years: y }))} />
          <button type="button" class="btn" onClick={() => window.print()}>
            印刷
          </button>
        </div>
        <div class="table-wrap" role="region" aria-label="物件の比較表（横にスクロールできます）" tabindex={0}>
          <table class="compare" data-testid="compare">
            <caption class="sr-only">{years} 年住んだ場合の物件の比較</caption>
            <thead>
              <tr>
                <th scope="col">項目</th>
                {rows.map((r) => (
                  <th scope="col" key={r.b.id} class={r.b.id === best ? 'best' : ''}>
                    {r.b.name}
                    {r.b.id === best && rows.length > 1 && <span class="badge">いちばん安い</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {R('家賃＋管理費（月）', (r) => yen(monthly(r.b)))}
              {R('敷金 / 礼金', (r) => `${m10Label(r.b.shikiM10)} / ${m10Label(r.b.reikinM10)}`)}
              {R('仲介手数料', (r) => yen(chukaiFee(r.b)))}
              {R('保証料（初回）', (r) => yen(hoshoFee(r.b)))}
              {R('初期費用', (r) => yen(r.init.total), 'strong')}
              {R(`家賃の支払い（${years} 年）`, (r) => yen(r.t.rentPaid))}
              {R('更新料', (r) => `${yen(r.t.koushin)}（${r.t.renewals} 回）`)}
              {R('保証・保険の更新', (r) => yen(r.t.hosho + r.t.kasai))}
              {R(`${years} 年の総額`, (r) => yen(r.t.total), 'total')}
              {R('1 か月あたり', (r) => yen(r.t.perMonth), 'strong')}
              {R('いちばん安い物件との差', (r) => {
                const min = Math.min(...rows.map((x) => x.t.total));
                return r.t.total === min ? '—' : `+${yen(r.t.total - min)}`;
              })}
              <tr>
                <th scope="row">操作</th>
                {rows.map((r, i) => (
                  <td key={r.b.id} class="ops">
                    <button type="button" class="btn small" onClick={() => edit(r.b.id)} aria-label={`${r.b.name}を編集`}>
                      編集
                    </button>
                    <button type="button" class="btn small ghost" onClick={() => remove(r.b.id)} aria-label={`${r.b.name}を消す`}>
                      消す
                    </button>
                    <span class="mv">
                      <button type="button" class="btn small ghost" disabled={i === 0} onClick={() => move(r.b.id, -1)} aria-label={`${r.b.name}を左へ`}>
                        ←
                      </button>
                      <button type="button" class="btn small ghost" disabled={i === rows.length - 1} onClick={() => move(r.b.id, 1)} aria-label={`${r.b.name}を右へ`}>
                        →
                      </button>
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {rows.length > 1 && <Summary rows={rows.map((r) => ({ name: r.b.name, total: r.t.total, init: r.init.total, mon: monthly(r.b) }))} years={years} />}
        <Note>
          前家賃・日割りは初期費用に入れ、その後 {years * 12} か月ぶんの家賃を数えています。更新料はちょうど満了で退去すれば払わない数え方です。保証会社の更新は 1 年ごと、火災保険は 2 年ごとに同じ額で数えています。
        </Note>
      </Card>
    </div>
  );
}

/** 「初期費用は高いが月額が安い」ときの、何か月で逆転するか */
function Summary({ rows, years }: { rows: { name: string; total: number; init: number; mon: number }[]; years: number }) {
  const sorted = [...rows].sort((a, b) => a.total - b.total);
  const [a, b] = sorted;
  const lines: string[] = [`${years} 年住むなら「${a.name}」がいちばん安く、「${b.name}」より ${yen(b.total - a.total)} 少なくなります。`];
  // 月額が安い方が初期費用は高い場合、初期費用の差を月額の差で割った月数で逆転する
  const lo = rows.reduce((x, y) => (y.mon < x.mon ? y : x));
  const hiInit = rows.filter((x) => x !== lo && x.init < lo.init && x.mon > lo.mon);
  for (const x of hiInit.slice(0, 2)) {
    const m = Math.ceil((lo.init - x.init) / (x.mon - lo.mon));
    lines.push(`「${lo.name}」は初期費用が ${yen(lo.init - x.init)} 高いかわりに月額が ${yen(x.mon - lo.mon)} 安いので、約 ${m} か月（${mulDiv(m, 10, 12) / 10} 年）住むと「${x.name}」より安くなります（更新料などを除いた目安）。`);
  }
  return (
    <div class="summary" aria-live="polite" data-testid="compare-summary">
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
    </div>
  );
}
