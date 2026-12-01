import { useState } from 'preact/hooks';
import { chukaiLimit, chukaiOver, initialCosts, monthly, savingHints, type Bukken, type ChukaiMode, type HiwariMethod } from '../core/calc.ts';
import { CHUKAI_HALF_M10 } from '../core/config.ts';
import { jpDate } from '../core/date.ts';
import { shareUrl } from '../core/share.ts';
import { MAX_BUKKEN, emptyBukken, newId } from '../core/store.ts';
import { useApp } from './ctx.ts';
import { Big, Card, Check, Field, M10_OPTIONS, Note, Select, YenInput, yen } from './ui.tsx';

export function Shoki({ shared }: { shared: boolean }) {
  const { data, update, toast, go, base } = useApp();
  const b = data.draft;
  const set = (patch: Partial<Bukken>) => update((d) => ({ ...d, draft: { ...d.draft, ...patch } }));
  const r = initialCosts(b);
  const hints = savingHints(b);
  const saved = data.list.some((x) => x.id === b.id);
  const [url, setUrl] = useState('');

  const saveIt = () => {
    if (!b.rent) {
      toast('家賃を入れてから保存してください');
      return;
    }
    if (!saved && data.list.length >= MAX_BUKKEN) {
      toast(`保存できるのは ${MAX_BUKKEN} 件までです。比較表から消してください`);
      return;
    }
    const name = b.name.trim() || `物件 ${data.list.length + 1}`;
    update((d) => {
      const item = { ...d.draft, name };
      const list = d.list.some((x) => x.id === item.id) ? d.list.map((x) => (x.id === item.id ? item : x)) : [...d.list, item];
      return { ...d, list, draft: item };
    });
    toast(saved ? `「${name}」を上書き保存しました` : `「${name}」を比較表に保存しました`);
  };
  const newOne = () => {
    update((d) => ({ ...d, draft: emptyBukken() }));
    setUrl('');
    toast('新しい物件を入力できます');
  };
  const copyAsNew = () => {
    update((d) => ({ ...d, draft: { ...d.draft, id: newId(), name: d.draft.name ? `${d.draft.name}（コピー）` : '' } }));
    toast('コピーしました。条件を変えて別の物件として保存できます');
  };
  const share = async () => {
    const u = shareUrl(new URL(base, location.origin).href, b);
    setUrl(u);
    try {
      await navigator.clipboard.writeText(u);
      toast('共有用の URL をコピーしました（物件の条件だけ。メモは含みません）');
    } catch {
      toast('共有用の URL を作りました。下の欄からコピーしてください');
    }
  };

  return (
    <div class="panel-body">
      {shared && <Note tone="info">共有された物件の条件を表示しています。「比較表に保存」でこの端末に残せます。</Note>}
      <Card title="物件の条件" id="shoki-form" lead="募集図面（マイソク）や見積もりの金額を入れてください。0 の項目はかかりません。">
        <div class="grid2">
          <Field label="物件の名前（メモ用）">
            {(id) => <input id={id} type="text" maxLength={60} value={b.name} placeholder="例: 駅前ハイツ 201" data-testid="b-name" onInput={(e) => set({ name: (e.currentTarget as HTMLInputElement).value })} />}
          </Field>
          <div />
          <YenInput label="家賃（月）" value={b.rent} onChange={(rent) => set({ rent })} testid="b-rent" max={10_000_000} />
          <YenInput label="管理費・共益費（月）" value={b.kanri} onChange={(kanri) => set({ kanri })} testid="b-kanri" max={10_000_000} />
          <Select label="敷金" value={b.shikiM10} options={M10_OPTIONS} onChange={(shikiM10) => set({ shikiM10 })} testid="b-shiki" hint="家賃の何か月分か" />
          <Select label="礼金" value={b.reikinM10} options={M10_OPTIONS} onChange={(reikinM10) => set({ reikinM10 })} testid="b-reikin" hint="家賃の何か月分か" />
        </div>

        <fieldset class="group" id="chukai">
          <legend>仲介手数料</legend>
          <Select<ChukaiMode>
            label="仲介手数料の額"
            value={b.chukai}
            testid="b-chukai"
            onChange={(chukai) => set({ chukai })}
            options={[
              { value: 'max', label: `1 か月＋消費税（上限）${b.rent ? ` = ${yen(chukaiLimit(b.rent))}` : ''}` },
              { value: 'half', label: `0.5 か月＋消費税${b.rent ? ` = ${yen(chukaiLimit(b.rent, CHUKAI_HALF_M10))}` : ''}` },
              { value: 'zero', label: 'なし（0 円）' },
              { value: 'yen', label: '金額で入れる' },
            ]}
          />
          {b.chukai === 'yen' && <YenInput label="仲介手数料（税込み）" value={b.chukaiYen} onChange={(chukaiYen) => set({ chukaiYen })} testid="b-chukai-yen" />}
          {chukaiOver(b) && (
            <Note tone="warn">
              入力した額が上限（家賃 1 か月分＋消費税 = {yen(chukaiLimit(b.rent))}）を超えています。家賃に管理費を含めているか、ほかの費用が入っていないか確かめてください。
            </Note>
          )}
          <p class="hint">
            上限は、貸主と借主から受け取る合計で家賃の 1 か月分＋消費税。居住用の部屋では、承諾がなければ借主から受け取れるのは 0.5 か月分＋消費税までとされています（国土交通省の告示）。
          </p>
        </fieldset>

        <fieldset class="group" id="hiwari">
          <legend>入居日と日割り家賃</legend>
          <div class="grid2">
            <Field label="入居日（家賃が発生する日）" hint={b.moveIn ? jpDate(b.moveIn) : '空欄なら日割りは計算しません'}>
              {(id, hintId) => <input id={id} type="date" value={b.moveIn} data-testid="b-movein" aria-describedby={hintId} onInput={(e) => set({ moveIn: (e.currentTarget as HTMLInputElement).value })} />}
            </Field>
            <Select<HiwariMethod>
              label="日割りの計算のしかた"
              value={b.hiwari}
              testid="b-hiwari"
              onChange={(hiwari) => set({ hiwari })}
              options={[
                { value: 'actual', label: 'その月の日数で割る（多い）' },
                { value: 'd30', label: '30 日で割る' },
                { value: 'y365', label: '年額 ÷ 365 日（うるう年 366）' },
              ]}
              hint="契約書・見積もりに書かれている方法に合わせます"
            />
          </div>
          <Check label="前家賃（翌月分の家賃＋管理費）を払う" checked={b.mae} onChange={(mae) => set({ mae })} testid="b-mae" />
          {r.hiwari && (
            <p class="calc-line" data-testid="hiwari-line">
              {r.hiwari.full
                ? `1 日入居なので、入居月は 1 か月分（${yen(monthly(b))}）です。`
                : `${yen(monthly(b))} × ${r.hiwari.days} 日 ÷ ${b.hiwari === 'd30' ? '30' : b.hiwari === 'y365' ? '365（または 366）× 12' : r.hiwari.dim} 日 = ${yen(r.hiwari.amount)}（円未満切り捨て）`}
            </p>
          )}
        </fieldset>

        <details class="group-more" open>
          <summary>保証会社・保険・そのほかの費用</summary>
          <div class="grid2">
            <YenInput label="保証会社の初回保証料（月額に対する %）" suffix="%" max={300} value={b.hoshoPct} onChange={(hoshoPct) => set({ hoshoPct })} testid="b-hosho-pct" hint="月額（家賃＋管理費）の 50〜100% がよくある範囲です" />
            <YenInput label="保証料を円で入れる（入れると % より優先）" value={b.hoshoYen} onChange={(hoshoYen) => set({ hoshoYen })} testid="b-hosho-yen" />
            <YenInput label="保証会社の更新料（1 年ごと）" value={b.hoshoRenew} onChange={(hoshoRenew) => set({ hoshoRenew })} testid="b-hosho-renew" />
            <YenInput label="火災保険（2 年）" value={b.kasai} onChange={(kasai) => set({ kasai })} testid="b-kasai" />
            <YenInput label="鍵交換" value={b.kagi} onChange={(kagi) => set({ kagi })} testid="b-kagi" />
            <YenInput label="消毒・抗菌" value={b.shodoku} onChange={(shodoku) => set({ shodoku })} testid="b-shodoku" />
            <YenInput label="その他（サポート料など）" value={b.other} onChange={(other) => set({ other })} testid="b-other" />
            <YenInput label="フリーレント" suffix="か月" max={24} value={b.free} onChange={(free) => set({ free })} testid="b-free" />
          </div>
        </details>
        <details class="group-more">
          <summary>更新料（比較表の総額に使います）</summary>
          <div class="grid2">
            <Select label="更新料" value={b.koushinM10} options={M10_OPTIONS} onChange={(koushinM10) => set({ koushinM10 })} testid="b-koushin" />
            <Select label="更新の周期" value={b.cycleY} options={[1, 2, 3].map((v) => ({ value: v, label: `${v} 年ごと` }))} onChange={(cycleY) => set({ cycleY })} testid="b-cycle" />
            <YenInput label="更新事務手数料" value={b.jimu} onChange={(jimu) => set({ jimu })} testid="b-jimu" />
          </div>
        </details>
        <Field label="メモ（この端末だけ。共有 URL には含めません）">
          {(id) => <textarea id={id} rows={2} maxLength={200} value={b.memo} data-testid="b-memo" onInput={(e) => set({ memo: (e.currentTarget as HTMLTextAreaElement).value })} />}
        </Field>
      </Card>

      <Card title="初期費用の合計" id="shoki-result">
        {b.rent ? (
          <>
            <Big label="初期費用（目安）" value={yen(r.total)} testid="shoki-total" sub={`家賃の約 ${r.months} か月分 ／ 毎月 ${yen(monthly(b))}`} />
            <table class="breakdown" data-testid="breakdown">
              <caption class="sr-only">初期費用の内訳</caption>
              <tbody>
                {r.lines
                  .filter((l) => l.amount !== 0)
                  .map((l) => (
                    <tr key={l.id} data-line={l.id}>
                      <th scope="row">
                        {l.label}
                        {l.hint && <small>{l.hint}</small>}
                      </th>
                      <td>{yen(l.amount)}</td>
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">合計</th>
                  <td>{yen(r.total)}</td>
                </tr>
              </tfoot>
            </table>
            <div class="actions">
              <button type="button" class="btn primary" onClick={saveIt} data-testid="save">
                {saved ? '上書き保存' : '比較表に保存'}
              </button>
              <button type="button" class="btn" onClick={share} data-testid="share">
                共有 URL
              </button>
              <button type="button" class="btn" onClick={() => window.print()}>
                印刷
              </button>
              {saved && (
                <button type="button" class="btn" onClick={copyAsNew}>
                  コピーして別の物件に
                </button>
              )}
              <button type="button" class="btn ghost" onClick={newOne} data-testid="new">
                新しい物件
              </button>
              {data.list.length > 0 && (
                <button type="button" class="btn ghost" onClick={() => go('hikaku')}>
                  比較表を見る（{data.list.length}）
                </button>
              )}
            </div>
            {url && (
              <Field label="共有用の URL（物件の条件だけ）">
                {(id) => <input id={id} type="text" readOnly value={url} data-testid="share-url" onFocus={(e) => (e.currentTarget as HTMLInputElement).select()} />}
              </Field>
            )}
          </>
        ) : (
          <p class="empty">家賃を入れると、初期費用の合計と内訳が出ます。</p>
        )}
      </Card>

      {b.rent > 0 && hints.length > 0 && (
        <Card title="減らせるかもしれない費用" id="koushou" lead="必ず下がるわけではありません。物件の人気や時期、大家さんの考えによります。ていねいに相談してみましょう。">
          <ul class="hints" data-testid="hints">
            {hints.map((h) => (
              <li key={h.id}>{h.text}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
