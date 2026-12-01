import { TAIKYO_ITEMS, type TaikyoItemId } from '../core/config.ts';
import { stayCost, sumikae, tenantShare, toYen, type Current } from '../core/calc.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, M10_OPTIONS, Note, Select, YenInput, yen } from './ui.tsx';

type Item = { cost: number; ratio: number };
type F = Current & { years: number; target: string; moving: number; taikyo: number; lived: number; items: Record<TaikyoItemId, Item>; cleaning: number; shiki: number };
const DEF: F = {
  rent: 0,
  kanri: 0,
  koushinM10: 10,
  cycleY: 2,
  jimu: 0,
  hoshoRenew: 10000,
  kasai: 20000,
  nextIn: 12,
  years: 4,
  target: 'draft',
  moving: 60000,
  taikyo: 0,
  lived: 36,
  items: { cloth: { cost: 0, ratio: 100 }, carpet: { cost: 0, ratio: 100 }, cf: { cost: 0, ratio: 100 }, other: { cost: 0, ratio: 100 } },
  cleaning: 0,
  shiki: 0,
};
const fix = (v: Record<string, unknown>, d: F): F => {
  const n = (k: string, max: number, def: number) => (v[k] === undefined ? def : toYen(v[k], max));
  const it = (v.items && typeof v.items === 'object' ? v.items : {}) as Record<string, { cost?: unknown; ratio?: unknown }>;
  return {
    rent: n('rent', 10_000_000, 0),
    kanri: n('kanri', 10_000_000, 0),
    koushinM10: n('koushinM10', 240, d.koushinM10),
    cycleY: Math.max(1, n('cycleY', 10, d.cycleY)),
    jimu: n('jimu', 10_000_000, 0),
    hoshoRenew: n('hoshoRenew', 10_000_000, d.hoshoRenew),
    kasai: n('kasai', 10_000_000, d.kasai),
    nextIn: n('nextIn', 120, d.nextIn),
    years: Math.max(1, n('years', 30, d.years)),
    target: typeof v.target === 'string' ? v.target : d.target,
    moving: n('moving', 100_000_000, d.moving),
    taikyo: n('taikyo', 100_000_000, 0),
    lived: n('lived', 600, d.lived),
    items: Object.fromEntries(TAIKYO_ITEMS.map((x) => [x.id, { cost: toYen(it[x.id]?.cost, 10_000_000), ratio: it[x.id]?.ratio === undefined ? 100 : Math.min(100, toYen(it[x.id]?.ratio)) }])) as F['items'],
    cleaning: n('cleaning', 10_000_000, 0),
    shiki: n('shiki', 100_000_000, 0),
  };
};

export function Sumi() {
  const { data, go } = useApp();
  const [f, set] = useForm<F>('sumi', DEF, fix);
  const months = f.years * 12;
  const stay = stayCost(f, months);
  const nb = f.target === 'draft' ? data.draft : (data.list.find((x) => x.id === f.target) ?? data.draft);
  const cmp = f.rent && nb.rent ? sumikae(f, nb, months, f.moving, f.taikyo) : null;

  const shares = TAIKYO_ITEMS.map((x) => ({ ...x, cost: f.items[x.id].cost, ratio: f.items[x.id].ratio, share: tenantShare(f.items[x.id].cost, x.years, f.lived, f.items[x.id].ratio) }));
  const taikyoTotal = shares.reduce((s, x) => s + x.share, 0) + f.cleaning;
  const setItem = (id: TaikyoItemId, p: Partial<Item>) => set({ items: { ...f.items, [id]: { ...f.items[id], ...p } } });

  return (
    <div class="panel-body">
      <Card title="住み続ける費用（更新料を含む）" id="koushin" lead="今の部屋にあと何年住むと、家賃と更新料でいくらかかるか。">
        <div class="grid2">
          <YenInput label="今の家賃（月）" value={f.rent} onChange={(rent) => set({ rent })} testid="c-rent" />
          <YenInput label="管理費・共益費（月）" value={f.kanri} onChange={(kanri) => set({ kanri })} testid="c-kanri" />
          <Select label="更新料" value={f.koushinM10} options={M10_OPTIONS} onChange={(koushinM10) => set({ koushinM10 })} testid="c-koushin" hint="家賃の何か月分か。更新料がない物件・地域もあります" />
          <Select label="更新の周期" value={f.cycleY} options={[1, 2, 3].map((v) => ({ value: v, label: `${v} 年ごと` }))} onChange={(cycleY) => set({ cycleY })} />
          <Select label="次の更新まで" value={f.nextIn} testid="c-next" options={Array.from({ length: 37 }, (_, i) => ({ value: i, label: i === 0 ? '今月' : `${i} か月後` }))} onChange={(nextIn) => set({ nextIn })} />
          <YenInput label="更新事務手数料" value={f.jimu} onChange={(jimu) => set({ jimu })} />
          <YenInput label="保証会社の更新料（1 年ごと）" value={f.hoshoRenew} onChange={(hoshoRenew) => set({ hoshoRenew })} />
          <YenInput label="火災保険（更新のたび）" value={f.kasai} onChange={(kasai) => set({ kasai })} />
          <Select label="住み続ける年数" value={f.years} testid="c-years" options={Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: `${i + 1} 年` }))} onChange={(years) => set({ years })} />
        </div>
        {f.rent ? (
          <div aria-live="polite">
            <Big label={`${f.years} 年住み続けた総額`} value={yen(stay.total)} testid="stay-total" sub={`家賃 ${yen(stay.rent)} ＋ 更新料 ${yen(stay.koushin)}（${stay.renewals} 回）＋ 保証・保険 ${yen(stay.hosho + stay.kasai)}`} />
          </div>
        ) : (
          <p class="empty">今の家賃を入れると、住み続けた総額が出ます。</p>
        )}
      </Card>

      <Card title="住み替えと比べる" id="sumikae" lead="新しい部屋の家賃が安くても、初期費用・引っ越し・退去の費用を取り戻すまでに時間がかかります。">
        <Select
          label="住み替え先"
          value={f.target}
          testid="c-target"
          onChange={(target) => set({ target })}
          options={[{ value: 'draft', label: `入力中の物件${data.draft.name ? `（${data.draft.name}）` : ''}` }, ...data.list.map((b) => ({ value: b.id, label: b.name }))]}
          hint={nb.rent ? `家賃＋管理費 ${yen(nb.rent + nb.kanri)}` : <>住み替え先の家賃がまだありません。<button type="button" class="link" onClick={() => go('shoki', 'shoki-form')}>初期費用で物件を入れる</button></>}
        />
        <div class="grid2">
          <YenInput label="引っ越し料金" value={f.moving} onChange={(moving) => set({ moving })} testid="c-moving" hint={<button type="button" class="link" onClick={() => go('hikkoshi')}>引っ越し費用の目安</button>} />
          <YenInput label="今の部屋の退去費用" value={f.taikyo} onChange={(taikyo) => set({ taikyo })} testid="c-taikyo" hint="敷金から引かれるぶんは除いて、追加で払う額" />
        </div>
        {cmp ? (
          <div class="vs" aria-live="polite" data-testid="sumikae-result">
            <div class="vs-grid">
              <Big label={`住み続ける（${f.years} 年）`} value={yen(cmp.stay.total)} tone={cmp.diff > 0 ? 'good' : 'main'} />
              <Big label={`住み替える（${f.years} 年）`} value={yen(cmp.moveTotal)} tone={cmp.diff < 0 ? 'good' : 'main'} sub={`一時的な費用 ${yen(cmp.oneTime)} を含む`} />
            </div>
            <p class="verdict" data-testid="sumikae-verdict">
              {cmp.diff < 0 ? `${f.years} 年なら住み替えたほうが ${yen(-cmp.diff)} 安くなる計算です。` : cmp.diff > 0 ? `${f.years} 年なら住み続けたほうが ${yen(cmp.diff)} 安くなる計算です。` : '同じ額です。'}
              {cmp.breakeven !== null ? ` 月額が ${yen(cmp.diffMonthly)} 下がるので、一時的な費用は約 ${cmp.breakeven} か月で取り戻せます（更新料などを除く）。` : ' 新しい部屋の月額が今より高いので、費用の面では取り戻せません。'}
            </p>
          </div>
        ) : null}
        <Note>お金だけでなく、通勤時間・広さ・住み心地も大切です。数字は判断の材料のひとつにしてください。</Note>
      </Card>

      <Card title="退去費用（原状回復）の考え方" id="taikyo" lead="国土交通省のガイドラインでは、ふつうに暮らしてできた傷み（日焼け・家具の跡など）や古くなったぶんは貸主の負担、わざと・不注意でつけた傷は借主の負担、が原則です。">
        <div class="grid2">
          <Select label="住んだ年数" value={f.lived} testid="lived" options={Array.from({ length: 21 }, (_, i) => ({ value: i * 6, label: i === 0 ? '半年未満' : `${i % 2 ? `${(i - 1) / 2} 年半` : `${i / 2} 年`}` }))} onChange={(lived) => set({ lived })} />
          <YenInput label="敷金（預けた額）" value={f.shiki} onChange={(shiki) => set({ shiki })} testid="t-shiki" />
        </div>
        <table class="breakdown taikyo-table" data-testid="taikyo-table">
          <caption>請求された（見積もりの）費用のうち、借主の負担の目安</caption>
          <thead>
            <tr>
              <th scope="col">項目</th>
              <th scope="col">費用</th>
              <th scope="col">負担の目安</th>
            </tr>
          </thead>
          <tbody>
            {shares.map((x) => (
              <tr key={x.id}>
                <th scope="row">
                  {x.label}
                  <small>{x.years ? `耐用年数 ${x.years} 年で考える` : '経過年数を考えない'}</small>
                </th>
                <td>
                  <YenInput label={`${x.label.replace(/（.*/, '')}の費用`} value={x.cost} onChange={(cost) => setItem(x.id, { cost })} testid={`t-${x.id}`} class="compact" />
                  <Select label="借主の故意・過失のぶん" value={x.ratio} options={[100, 50, 0].map((v) => ({ value: v, label: v === 100 ? '全部' : v === 50 ? '半分くらい' : 'なし（通常損耗）' }))} onChange={(ratio) => setItem(x.id, { ratio })} class="compact" />
                </td>
                <td data-testid={`share-${x.id}`}>{yen(x.share)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">
                ハウスクリーニング<small>契約書に借主負担の特約があるとき</small>
              </th>
              <td>
                <YenInput label="クリーニングの費用" value={f.cleaning} onChange={(cleaning) => set({ cleaning })} testid="t-cleaning" class="compact" />
              </td>
              <td>{yen(f.cleaning)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                借主の負担の目安
              </th>
              <td data-testid="taikyo-total">{yen(taikyoTotal)}</td>
            </tr>
            {f.shiki > 0 && (
              <tr>
                <th scope="row" colSpan={2}>
                  {f.shiki >= taikyoTotal ? '敷金から返ってくる目安' : '敷金を超えて払う目安'}
                </th>
                <td data-testid="shiki-back">{yen(Math.abs(f.shiki - taikyoTotal))}</td>
              </tr>
            )}
          </tfoot>
        </table>
        <Note>
          クロス・カーペット・クッションフロアは、耐用年数 6 年で価値が 1 円まで下がる直線で考えるとされています（6 年住めば、借主のせいの傷でも負担はごくわずか）。ただし、特約の内容や傷の程度・範囲で変わるため、この計算は考え方の目安です。納得できない請求は、見積もりの内訳と入居時の写真を確かめ、消費者ホットライン（188）などに相談できます。
        </Note>
        <p class="source">出典: 国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」（平成 23 年 8 月）、東京都「賃貸住宅トラブル防止ガイドライン」</p>
      </Card>
    </div>
  );
}
