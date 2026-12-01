import { useEffect } from 'preact/hooks';
import { LIVING_ITEMS, SAVING_PCT } from '../core/config.ts';
import { livingDefaults, mulDiv, needIncome, rentFromLiving, rentFromNenshu, rentFromTedori, toYen, type Household } from '../core/calc.ts';
import { useApp, useForm } from './ctx.ts';
import { Bar, Big, Card, Note, Seg, YenInput, man, yen } from './ui.tsx';

type Mode = 'tedori' | 'nenshu' | 'living' | 'reverse';
type Area = 'city' | 'local';
type F = { mode: Mode; tedori: number; nenshu: number; allowance: number; household: Household; area: Area; living: Record<string, number>; saving: number; savingSet: boolean; target: number };

const DEF: F = { mode: 'tedori', tedori: 0, nenshu: 0, allowance: 0, household: 'one', area: 'city', living: livingDefaults('one'), saving: 0, savingSet: false, target: 0 };

const fix = (v: Record<string, unknown>, d: F): F => {
  const household: Household = v.household === 'one' || v.household === 'two' || v.household === 'family' ? v.household : d.household;
  const lv = (v.living && typeof v.living === 'object' ? v.living : {}) as Record<string, unknown>;
  const base = livingDefaults(household);
  return {
    mode: (['tedori', 'nenshu', 'living', 'reverse'] as const).includes(v.mode as Mode) ? (v.mode as Mode) : d.mode,
    tedori: toYen(v.tedori, 100_000_000),
    nenshu: toYen(v.nenshu, 1_000_000_000),
    allowance: toYen(v.allowance, 10_000_000),
    household,
    area: v.area === 'local' ? 'local' : 'city',
    living: Object.fromEntries(LIVING_ITEMS.map((i) => [i.id, lv[i.id] === undefined ? base[i.id] : toYen(lv[i.id], 10_000_000)])),
    saving: toYen(v.saving, 100_000_000),
    savingSet: v.savingSet === true,
    target: toYen(v.target, 10_000_000),
  };
};

const HOUSE_NOTE: Record<Household, string> = {
  one: '一人暮らしは、ワンルーム〜1K・1DK が中心です。家賃は管理費・共益費を含めて考えると、毎月の負担がわかりやすくなります。',
  two: '二人暮らし（同棲・夫婦）は、1LDK〜2DK が中心です。収入を合わせて考えるときは、どちらかの収入だけでも払えるか（片方が働けなくなったとき）も確かめると安心です。入居審査では、契約者の収入で見られることが多いです。',
  family: '子どもがいる家族は、広さ・学区・保育園への近さで家賃が上がりがちです。教育費や将来の貯金のぶんを先に取っておくと、無理のない家賃がわかります。',
};
const AREA_NOTE: Record<Area, string> = {
  city: '都市部（東京・大阪の中心など）は家賃の相場が高く、手取りの 3 分の 1 では希望の部屋が見つからないこともあります。駅からの距離・築年数・広さのどれを譲るかを決めておくと探しやすくなります。',
  local: '地方は家賃が下がるかわりに、車の維持費（駐車場・ガソリン・保険）がかかることが多いです。生活費の内訳から逆算する方法で、交通費を多めにして確かめてください。',
};

export function Meyasu() {
  const { preset, appsRoot } = useApp();
  const presetDef: F = preset === 'nenshu' ? { ...DEF, mode: 'nenshu' } : preset === 'two' ? { ...DEF, household: 'two', living: livingDefaults('two') } : DEF;
  const [f, set] = useForm<F>('meyasu', presetDef, fix);
  // ランディングの指定（年収から・二人暮らし）は、保存した入力より優先して最初に 1 回だけ当てる
  useEffect(() => {
    if (preset === 'nenshu' && f.mode !== 'nenshu') set({ mode: 'nenshu' });
    if (preset === 'two' && f.household !== 'two') set({ household: 'two', living: livingDefaults('two') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const saving = f.savingSet ? f.saving : mulDiv(f.tedori, SAVING_PCT, 100);
  const setHouse = (h: Household) => set({ household: h, living: livingDefaults(h) });

  return (
    <div class="panel-body">
      <Card title="家賃の目安を計算する" id="meyasu-calc" lead="手取り・年収・生活費のどれからでも計算できます。家賃は管理費・共益費を含めた額で考えます。">
        <Seg
          label="計算のしかた"
          testid="meyasu-mode"
          value={f.mode}
          onChange={(mode) => set({ mode })}
          options={[
            { value: 'tedori', label: '手取りから' },
            { value: 'nenshu', label: '年収から' },
            { value: 'living', label: '生活費から逆算' },
            { value: 'reverse', label: '家賃から必要な収入' },
          ]}
        />
        <Seg
          label="暮らす人"
          testid="household"
          value={f.household}
          onChange={setHouse}
          options={[
            { value: 'one', label: '一人暮らし' },
            { value: 'two', label: '二人暮らし' },
            { value: 'family', label: '子どもがいる家族' },
          ]}
        />
        <div class="grid2">
          {f.mode === 'nenshu' ? (
            <YenInput label="年収（額面・税込み）" value={f.nenshu} onChange={(nenshu) => set({ nenshu })} testid="nenshu" hint="源泉徴収票の「支払金額」。二人の収入を合わせるときは合計で" />
          ) : f.mode === 'reverse' ? (
            <YenInput label="住みたい部屋の家賃（管理費込み）" value={f.target} onChange={(target) => set({ target })} testid="target" />
          ) : (
            <YenInput label="手取りの月収" value={f.tedori} onChange={(tedori) => set({ tedori })} testid="tedori" hint={<>振り込まれる額（税金・社会保険料を引いたあと）。わからないときは <a href={`${appsRoot}sanyo/tedori/`}>手取りの計算</a> で</>} />
          )}
          {f.mode !== 'reverse' && <YenInput label="住宅手当・家賃補助（月）" value={f.allowance} onChange={(allowance) => set({ allowance })} testid="allowance" hint="会社から出るぶん。なければ 0" />}
        </div>
        {f.mode === 'living' && <Living f={f} saving={saving} set={set} />}
        <Result f={f} saving={saving} />
      </Card>

      <Card title="暮らし方・地域で変わること" id="meyasu-note">
        <Seg label="住む地域" value={f.area} onChange={(area) => set({ area })} options={[{ value: 'city', label: '都市部' }, { value: 'local', label: '地方' }]} />
        <p>{HOUSE_NOTE[f.household]}</p>
        <p>{AREA_NOTE[f.area]}</p>
        <Note>ここでの割合（手取りの 25%〜3 分の 1、年収の 20〜30% など）は、出典のない一般的な目安です。貯金や借入れ、通勤費などで無理のない額は変わります。</Note>
      </Card>
    </div>
  );
}

function Living({ f, saving, set }: { f: F; saving: number; set: (p: Partial<F>) => void }) {
  return (
    <details class="living" open>
      <summary>生活費の内訳（初期値は一般的な目安。自分の額に直してください）</summary>
      <div class="grid3">
        {LIVING_ITEMS.map((i) => (
          <YenInput key={i.id} label={i.label} value={f.living[i.id]} onChange={(v) => set({ living: { ...f.living, [i.id]: v } })} testid={`lv-${i.id}`} />
        ))}
        <YenInput label={`貯金（初期値は手取りの ${SAVING_PCT}%）`} value={saving} onChange={(v) => set({ saving: v, savingSet: true })} testid="lv-saving" />
      </div>
    </details>
  );
}

function Result({ f, saving }: { f: F; saving: number }) {
  if (f.mode === 'reverse') {
    if (!f.target) return <p class="empty">家賃を入れると、必要な収入の目安が出ます。</p>;
    const n = needIncome(f.target);
    return (
      <div class="results" aria-live="polite" data-testid="meyasu-result">
        <Big label="手取りの月収の目安（家賃が 3 分の 1）" value={yen(n.tedoriThird)} testid="need-tedori" sub={`余裕をもつなら（25%）${yen(n.tedoriQuarter)}`} />
        <Big label="入居審査でよく言われる年収の目安（家賃の 36 倍）" value={yen(n.nenshuShinsa)} testid="need-nenshu" sub="額面の年収。保証会社・管理会社によって違います" />
      </div>
    );
  }
  if (f.mode === 'living') {
    if (!f.tedori) return <p class="empty">手取りを入れると、生活費を引いた残りが出ます。</p>;
    const r = rentFromLiving(f.tedori, f.living, saving, f.allowance);
    const total = f.tedori + f.allowance;
    return (
      <div class="results" aria-live="polite" data-testid="meyasu-result">
        <Big label="家賃にあてられる上限（管理費込み）" value={r.ok ? yen(r.rest) : '足りません'} testid="living-rest" tone={r.ok ? 'main' : 'warn'} sub={r.ok ? `手取り${f.allowance ? '＋住宅手当' : ''} ${yen(total)} − 生活費 ${yen(r.living)} − 貯金 ${yen(saving)}` : `生活費と貯金で ${yen(-r.rest)} 足りません。内訳を見直してください`} />
        {r.ok && (
          <p class="ratio">
            手取りに対して <b>{Math.round((r.rest * 100) / Math.max(1, f.tedori))}%</b>
            <Bar pct={(r.rest * 100) / Math.max(1, f.tedori)} />
          </p>
        )}
      </div>
    );
  }
  const base = f.mode === 'nenshu' ? f.nenshu : f.tedori;
  if (!base) return <p class="empty">{f.mode === 'nenshu' ? '年収' : '手取り'}を入れると、家賃の目安が出ます。</p>;
  const list = f.mode === 'nenshu' ? rentFromNenshu(f.nenshu, f.allowance) : rentFromTedori(f.tedori, f.allowance);
  const top = list[list.length - 1].amount;
  return (
    <div class="results" aria-live="polite" data-testid="meyasu-result">
      <ul class="guide-list">
        {list.map((g) => (
          <li key={g.id} data-testid={`guide-${g.id}`}>
            <span class="gl-label">{g.label}</span>
            <b class="gl-value">{yen(g.amount)}</b>
            <Bar pct={(g.amount * 100) / Math.max(1, top)} />
          </li>
        ))}
      </ul>
      <p class="sub">
        {f.allowance ? `住宅手当 ${yen(f.allowance)} を足しています。` : ''}
        {f.mode === 'nenshu' ? '年収 × 割合 ÷ 12 か月。手取りではなく額面から計算しています。' : `手取り ${man(f.tedori)} の場合。`}
      </p>
    </div>
  );
}
