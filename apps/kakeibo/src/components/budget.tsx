import { useEffect, useState } from 'preact/hooks';
import { periodOf, shiftPeriod } from '../core/date.ts';
import { BUDGET_GUIDE, SAVING_GUIDE_RATE } from '../core/defaults.ts';
import { ceil1000, pct, yen } from '../core/money.ts';
import { budgetSummary, byCategory, monthReview, sakidori, suggestBudgets } from '../core/stats.ts';
import { useApp } from './ctx.ts';
import { SummaryCard } from './home.tsx';
import { Meter, Section, YenInput, levelText } from './ui.tsx';

function Review() {
  const { book, today, store, update, updateBook, toast } = useApp();
  const ms = book.settings.monthStart;
  const cur = periodOf(today, ms);
  const s = budgetSummary(book, today);
  // 月末の 3 日間は今月、それ以外は先月をふりかえる
  const target = s.daysLeft <= 3 ? cur : shiftPeriod(cur, -1, ms);
  const r = monthReview(book, target, store.habit.days);
  const sug = suggestBudgets(book, target);
  useEffect(() => {
    if (r.spent > 0 && store.habit.reviewed !== target.key) update((st) => ({ ...st, habit: { ...st.habit, reviewed: target.key } }));
  }, [target.key, r.spent]);
  const apply = () => {
    const catBudget: Record<string, number> = { ...book.settings.catBudget };
    for (const x of sug.rows) catBudget[x.cat.id] = x.suggested;
    const total = Object.values(catBudget).reduce((a, b) => a + b, 0);
    updateBook((b) => ({ ...b, settings: { ...b.settings, catBudget, budget: Math.max(b.settings.budget, total) } }));
    toast('提案した額をカテゴリの予算に入れました');
  };
  return (
    <Section title={`ふりかえり（${target.label}）`} id="review">
      {r.spent === 0 && r.income === 0 ? (
        <p class="empty">この月の記録がまだありません。記録がたまると、使いすぎたカテゴリと来月の予算の提案が出ます。</p>
      ) : (
        <>
          <ul class="review-list" data-testid="review">
            <li>
              支出 <strong>{yen(r.spent)}</strong>
              {r.budget > 0 && (r.spent <= r.budget ? `（予算より ${yen(r.budget - r.spent)} 少なく、やりくりできました）` : `（予算を ${yen(r.spent - r.budget)} 超えました）`)}
            </li>
            {r.prevSpent > 0 && <li>前の月より {r.spent >= r.prevSpent ? `${yen(r.spent - r.prevSpent)} 多い` : `${yen(r.prevSpent - r.spent)} 少ない`}</li>}
            {r.savingRate !== null && <li>貯金率 {pct(r.savingRate)}（収入 {yen(r.income)}）</li>}
            <li>記録した日 {r.daysLogged} 日</li>
            {r.top.length > 0 && <li>多かったカテゴリ: {r.top.map((t) => `${t.cat.name} ${yen(t.spent)}`).join('、')}</li>}
            {r.over.length > 0 ? (
              <li class="lv-text lv-over">使いすぎたカテゴリ: {r.over.map((t) => `${t.cat.name}（${yen(-t.remaining)} 超過）`).join('、')}</li>
            ) : (
              Object.keys(book.settings.catBudget).length > 0 && <li>カテゴリの予算はすべて守れました。</li>
            )}
          </ul>
          {sug.rows.length > 0 && (
            <>
              <h3 class="sub-h">来月の予算の提案</h3>
              <p class="muted small">直近 3 か月の平均をもとに、1,000 円単位で。予算を超えたカテゴリは、平均と今の予算の間にしています。</p>
              <table class="tbl" data-testid="suggest">
                <thead>
                  <tr>
                    <th scope="col">カテゴリ</th>
                    <th scope="col">3か月平均</th>
                    <th scope="col">提案</th>
                  </tr>
                </thead>
                <tbody>
                  {sug.rows.map((x) => (
                    <tr key={x.cat.id}>
                      <th scope="row">
                        {x.cat.icon} {x.cat.name}
                      </th>
                      <td class="num">{yen(x.avg)}</td>
                      <td class="num">{yen(x.suggested)}</td>
                    </tr>
                  ))}
                  <tr class="total">
                    <th scope="row">合計</th>
                    <td />
                    <td class="num">{yen(sug.total)}</td>
                  </tr>
                </tbody>
              </table>
              <button type="button" class="btn" onClick={apply}>
                提案をカテゴリの予算に入れる
              </button>
            </>
          )}
        </>
      )}
    </Section>
  );
}

function Sakidori() {
  const { book, updateBook, toast } = useApp();
  const [take, setTake] = useState(0);
  const [rate, setRate] = useState(15);
  const [bonus, setBonus] = useState(0);
  const [bonusRate, setBonusRate] = useState(30);
  const r = sakidori(take, rate, bonus, bonusRate);
  return (
    <Section title="先取り貯金の計算" id="saving" desc="給料が入ったらすぐ、決めた額を別の口座へ。残りで暮らすと、貯金が「余ったら」ではなく確実にできます。">
      <div class="form-grid">
        <YenInput id="sk-take" label="毎月の手取り" value={take} onChange={setTake} testid="sk-take" />
        <div class="field">
          <label for="sk-rate">貯金にまわす割合: {rate}%</label>
          <input id="sk-rate" type="range" min={0} max={50} step={1} value={rate} onInput={(e) => setRate(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
        <YenInput id="sk-bonus" label="賞与（1回の手取り。なければ 0）" value={bonus} onChange={setBonus} />
        <div class="field">
          <label for="sk-brate">賞与から貯金する割合: {bonusRate}%</label>
          <input id="sk-brate" type="range" min={0} max={100} step={5} value={bonusRate} onInput={(e) => setBonusRate(Number((e.currentTarget as HTMLInputElement).value))} />
        </div>
      </div>
      {take > 0 && (
        <>
          <dl class="kpis" data-testid="sk-result">
            <div>
              <dt>毎月の先取り貯金</dt>
              <dd>{yen(r.perMonth)}</dd>
            </div>
            <div>
              <dt>1年で</dt>
              <dd>{yen(r.yearly)}</dd>
              <dd class="kpi-sub">5年で {yen(r.fiveYears)}・10年で {yen(r.tenYears)}</dd>
            </div>
            <div>
              <dt>使えるお金（月）</dt>
              <dd>{yen(r.usable)}</dd>
              <dd class="kpi-sub">1日あたり約 {yen(r.perDay)}</dd>
            </div>
          </dl>
          <button
            type="button"
            class="btn"
            onClick={() => {
              updateBook((b) => ({ ...b, settings: { ...b.settings, saving: r.perMonth, budget: ceil1000(r.usable) === r.usable ? r.usable : Math.floor(r.usable / 1000) * 1000 } }));
              toast(`先取り貯金 ${yen(r.perMonth)}、月の予算 ${yen(Math.floor(r.usable / 1000) * 1000)} にしました`);
            }}
          >
            この内容で月の予算を決める
          </button>
          <p class="muted small">月の予算は「使えるお金」を 1,000 円単位で切り下げた額にします。利息は含めていません。</p>
        </>
      )}
      {book.settings.saving > 0 && <p>いまの先取り貯金: 毎月 {yen(book.settings.saving)}</p>}
    </Section>
  );
}

function Guide() {
  const { updateBook, toast } = useApp();
  const [take, setTake] = useState(200000);
  const rows = BUDGET_GUIDE.map((g) => ({ ...g, amount: Math.round((take * g.rate) / 1000) * 1000 }));
  const saving = Math.round((take * SAVING_GUIDE_RATE) / 1000) * 1000;
  return (
    <Section title="予算の目安（手取りから）" id="guide" desc="はじめての予算づくりに。手取りに対する一般的な割合です。住んでいる地域や暮らし方で変わるので、あとで自由に直してください。">
      <YenInput id="gd-take" label="毎月の手取り" value={take} onChange={setTake} />
      <table class="tbl" data-testid="guide">
        <thead>
          <tr>
            <th scope="col">カテゴリ</th>
            <th scope="col">割合</th>
            <th scope="col">目安</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.id}>
              <th scope="row">{g.name}</th>
              <td class="num">{pct(g.rate)}</td>
              <td class="num">{yen(g.amount)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">先取り貯金</th>
            <td class="num">{pct(SAVING_GUIDE_RATE)}</td>
            <td class="num">{yen(saving)}</td>
          </tr>
        </tbody>
      </table>
      <button
        type="button"
        class="btn"
        disabled={!take}
        onClick={() => {
          const catBudget: Record<string, number> = {};
          for (const g of rows) catBudget[g.id] = g.amount;
          updateBook((b) => ({ ...b, settings: { ...b.settings, catBudget, saving, budget: rows.reduce((a, g) => a + g.amount, 0) } }));
          toast('目安をカテゴリの予算に入れました');
        }}
      >
        この目安を予算に入れる
      </button>
    </Section>
  );
}

export function BudgetView() {
  const { book, today, updateBook, section } = useApp();
  const s = budgetSummary(book, today);
  const rows = byCategory(book, s.period, 'expense', s.elapsed);
  const shown = new Set(rows.map((r) => r.cat.id));
  const rest = book.categories.filter((c) => c.kind === 'expense' && !c.hidden && !shown.has(c.id));
  const catSum = Object.values(book.settings.catBudget).reduce((a, b) => a + b, 0);
  const setCat = (id: string, n: number) =>
    updateBook((b) => {
      const catBudget = { ...b.settings.catBudget };
      if (n > 0) catBudget[id] = n;
      else delete catBudget[id];
      return { ...b, settings: { ...b.settings, catBudget } };
    });
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView();
  }, []);
  return (
    <div class="view-budget">
      <SummaryCard s={s} compact />
      <Section title="月の予算" id="month-budget">
        <div class="form-grid">
          <YenInput
            id="budget"
            label="1か月に使う額（支出の合計）"
            value={book.settings.budget}
            testid="budget-input"
            onChange={(n) => updateBook((b) => ({ ...b, settings: { ...b.settings, budget: n } }))}
            hint={catSum ? `カテゴリ別の予算の合計: ${yen(catSum)}` : '固定費（家賃など）も含めた額です'}
          />
          <div class="field" id="start">
            <label for="month-start">月の始まり（給料日）</label>
            <select id="month-start" data-testid="month-start" value={String(book.settings.monthStart)} onChange={(e) => updateBook((b) => ({ ...b, settings: { ...b.settings, monthStart: Number((e.currentTarget as HTMLSelectElement).value) } }))}>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option value={String(d)} key={d}>
                  {d === 1 ? '1日（ふつうの月）' : `${d}日から`}
                </option>
              ))}
              <option value="31">月末から</option>
            </select>
            <p class="hint">給料日が 25 日なら「25日から」に。今月は {s.period.label} です。土日で給料日がずれる月は、記録の日付で調整してください。</p>
          </div>
        </div>
      </Section>
      <Section title="カテゴリ別の予算" id="cat-budget" desc="使いすぎやすいカテゴリだけ決めても大丈夫。80% を超えると「注意」、超えると「使いすぎ」になります。">
        <ul class="cat-budgets" data-testid="cat-budgets">
          {rows.map((r) => (
            <li key={r.cat.id} class={`lv-${r.level}`} data-cat={r.cat.id}>
              <div class="cb-head">
                <span class="cb-name">
                  {r.cat.icon} {r.cat.name}
                </span>
                <span class="cb-nums">
                  {yen(r.spent)}
                  {r.budget > 0 && ` / ${yen(r.budget)}`}
                  {r.level !== 'none' && <strong class={`lv-text lv-${r.level}`}> {levelText(r.level)}</strong>}
                </span>
              </div>
              {r.budget > 0 && <Meter spent={r.spent} budget={r.budget} level={r.level} label={`${r.cat.name}の予算の使用率`} />}
              {r.budget > 0 && <p class="cb-left small">{r.remaining >= 0 ? `残り ${yen(r.remaining)}` : `${yen(-r.remaining)} 超過`}</p>}
              <YenInput id={`cb-${r.cat.id}`} label={`${r.cat.name}の予算`} value={r.budget} onChange={(n) => setCat(r.cat.id, n)} />
            </li>
          ))}
        </ul>
        {rest.length > 0 && (
          <details class="more">
            <summary>ほかのカテゴリにも予算を決める</summary>
            <ul class="cat-budgets">
              {rest.map((c) => (
                <li key={c.id}>
                  <YenInput id={`cb-${c.id}`} label={`${c.icon} ${c.name}の予算`} value={book.settings.catBudget[c.id] ?? 0} onChange={(n) => setCat(c.id, n)} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </Section>
      <Review />
      <Sakidori />
      <Guide />
    </div>
  );
}
