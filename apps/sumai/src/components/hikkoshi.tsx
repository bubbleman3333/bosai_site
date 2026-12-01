import { BUSY_MONTHS, DISTANCES, LOADS, PEOPLE, type DistanceId, type LoadId, type PeopleId } from '../core/config.ts';
import { initialCosts, movingEstimate, toYen } from '../core/calc.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Note, Seg, Select, YenInput, yen } from './ui.tsx';

type F = { distance: DistanceId; people: PeopleId; load: LoadId; month: number; src: string; furniture: number; taikyo: number; extra: number; useMax: boolean };
const DEF: F = { distance: 'd15', people: 'p1', load: 'normal', month: 4, src: 'draft', furniture: 0, taikyo: 0, extra: 0, useMax: true };
const fix = (v: Record<string, unknown>, d: F): F => ({
  distance: DISTANCES.some((x) => x.id === v.distance) ? (v.distance as DistanceId) : d.distance,
  people: PEOPLE.some((x) => x.id === v.people) ? (v.people as PeopleId) : d.people,
  load: LOADS.some((x) => x.id === v.load) ? (v.load as LoadId) : d.load,
  month: Number.isInteger(v.month) && (v.month as number) >= 1 && (v.month as number) <= 12 ? (v.month as number) : d.month,
  src: typeof v.src === 'string' ? v.src : d.src,
  furniture: toYen(v.furniture, 100_000_000),
  taikyo: toYen(v.taikyo, 100_000_000),
  extra: toYen(v.extra, 100_000_000),
  useMax: v.useMax !== false,
});

export function Hikkoshi() {
  const { data, appsRoot, go } = useApp();
  const [f, set] = useForm<F>('hikkoshi', DEF, fix);
  const busy = BUSY_MONTHS.includes(f.month);
  const est = movingEstimate({ distance: f.distance, people: f.people, load: f.load, busy });
  const normal = movingEstimate({ distance: f.distance, people: f.people, load: f.load, busy: false });
  const srcB = f.src === 'draft' ? data.draft : (data.list.find((x) => x.id === f.src) ?? data.draft);
  const init = srcB.rent ? initialCosts(srcB).total : 0;
  const moving = f.useMax ? est.max : Math.round((est.min + est.max) / 2 / 1000) * 1000;
  const total = init + moving + f.furniture + f.taikyo + f.extra;

  return (
    <div class="panel-body">
      <Card title="引っ越し費用の目安" id="hikkoshi-calc" lead="距離・人数・荷物の量・時期からの、幅のある一般的な目安です。実際の料金は会社・日にち・時間帯・建物の条件で大きく変わります。">
        <Seg label="人数" testid="people" value={f.people} onChange={(people) => set({ people })} options={PEOPLE.map((p) => ({ value: p.id, label: p.label }))} />
        <Seg label="荷物の量" testid="load" value={f.load} onChange={(load) => set({ load })} options={LOADS.map((p) => ({ value: p.id, label: p.label }))} />
        <div class="grid2">
          <Select label="距離" testid="distance" value={f.distance} onChange={(distance) => set({ distance })} options={DISTANCES.map((d) => ({ value: d.id, label: d.label }))} />
          <Select label="引っ越す月" testid="month" value={f.month} onChange={(month) => set({ month })} options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1} 月${BUSY_MONTHS.includes(i + 1) ? '（繁忙期）' : ''}` }))} />
        </div>
        <div aria-live="polite">
          <Big label={`引っ越し料金の目安${busy ? '（繁忙期）' : ''}`} value={`${yen(est.min)} 〜 ${yen(est.max)}`} testid="moving-range" tone={busy ? 'warn' : 'main'} sub={busy ? `3〜4 月は、通常期（${yen(normal.min)} 〜 ${yen(normal.max)}）の 1.3〜2 倍になることがあります` : '一般的な目安です（出典のある統計の値ではありません）'} />
        </div>
        <Note>必ず 2〜3 社から見積もりを取ってください。平日・午後便や時間指定なし（フリー便）・月の中旬にすると下がることがあります。荷物を減らす（売る・捨てる）のも効果があります。</Note>
      </Card>

      <Card title="引っ越し全体でかかるお金" id="hikkoshi-total" lead="新居の初期費用と引っ越し料金、家具・家電、今の部屋の退去費用を合わせた予算です。">
        <Select
          label="新居の初期費用"
          testid="src"
          value={f.src}
          onChange={(src) => set({ src })}
          options={[{ value: 'draft', label: `入力中の物件${data.draft.name ? `（${data.draft.name}）` : ''}` }, ...data.list.map((b) => ({ value: b.id, label: b.name }))]}
          hint={srcB.rent ? `初期費用 ${yen(init)}` : <>まだ物件の家賃が入っていません。<button type="button" class="link" onClick={() => go('shoki', 'shoki-form')}>初期費用を入れる</button></>}
        />
        <Seg label="引っ越し料金の見込み方" value={f.useMax ? 'max' : 'mid'} onChange={(v) => set({ useMax: v === 'max' })} options={[{ value: 'max', label: '多めに（目安の上限）' }, { value: 'mid', label: '真ん中' }]} />
        <div class="grid3">
          <YenInput label="家具・家電・カーテンなど" value={f.furniture} onChange={(furniture) => set({ furniture })} testid="furniture" />
          <YenInput label="今の部屋の退去費用" value={f.taikyo} onChange={(taikyo) => set({ taikyo })} testid="taikyo-cost" hint={<button type="button" class="link" onClick={() => go('sumi', 'taikyo')}>退去費用の考え方</button>} />
          <YenInput label="その他（二重家賃・交通費など）" value={f.extra} onChange={(extra) => set({ extra })} testid="extra" />
        </div>
        <table class="breakdown" data-testid="move-breakdown">
          <caption class="sr-only">引っ越し全体の費用の内訳</caption>
          <tbody>
            <tr>
              <th scope="row">新居の初期費用</th>
              <td>{yen(init)}</td>
            </tr>
            <tr>
              <th scope="row">引っ越し料金（{f.useMax ? '上限' : '真ん中'}）</th>
              <td>{yen(moving)}</td>
            </tr>
            {f.furniture > 0 && (
              <tr>
                <th scope="row">家具・家電など</th>
                <td>{yen(f.furniture)}</td>
              </tr>
            )}
            {f.taikyo > 0 && (
              <tr>
                <th scope="row">退去費用</th>
                <td>{yen(f.taikyo)}</td>
              </tr>
            )}
            {f.extra > 0 && (
              <tr>
                <th scope="row">その他</th>
                <td>{yen(f.extra)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">合計</th>
              <td data-testid="move-total">{yen(total)}</td>
            </tr>
          </tfoot>
        </table>
      </Card>

      <Card title="引っ越しのやること・日にち" id="yarukoto">
        <ul class="hints">
          <li>今の部屋の解約の連絡（「1 か月前まで」など、契約書の解約予告の期限を確かめる）。退去日まで家賃がかかるので、新居の入居日と重なる「二重家賃」の日数も確かめましょう。</li>
          <li>引っ越し会社の見積もり・予約（繁忙期は早めに）、電気・ガス・水道・ネットの手続き、郵便の転送、住所変更（転出届・転入届など）。</li>
        </ul>
        <p>
          引っ越しのやることは <a href={`${appsRoot}mochimono/hikkoshi/`}>引っ越しのやることリスト（Mochimono）</a> で日付つきのチェックリストに、期限や日数は <a href={`${appsRoot}hizuke/kigen/`}>日付・期限の計算（Hizuke）</a> で数えられます（「退去日の 1 か月前」「入居日まであと何日」など）。
        </p>
      </Card>
    </div>
  );
}
