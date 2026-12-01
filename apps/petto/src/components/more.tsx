import { useContext, useState } from 'preact/hooks';
import { appsRootFrom } from '../retention/core.ts';
import { COST_LABEL, SIM_ITEMS, SIM_PRESETS, SIM_PRESET_LABEL, simulate, type SimPreset } from '../core/records.ts';
import { backupJson, csvLines, parseBackup } from '../core/store.ts';
import { AdSlot } from './AdSlot.tsx';
import { AppCtx } from './ctx.ts';
import { PrintSheet } from './sheets.tsx';
import { download, Section, Segmented, yen } from './ui.tsx';

export type Sub = 'menu' | 'sim' | 'flyer' | 'sheet' | 'bousai' | 'data';

const MENU: { id: Exclude<Sub, 'menu'>; icon: string; label: string; desc: string }[] = [
  { id: 'sim', icon: '💰', label: '年間の費用', desc: '1 か月・1 年・○年分の目安' },
  { id: 'flyer', icon: '📣', label: '迷子のチラシ', desc: '写真入りで A4 印刷' },
  { id: 'sheet', icon: '📋', label: '申し送りシート', desc: '預けるときに A4 印刷' },
  { id: 'bousai', icon: '🎒', label: '防災の備え', desc: 'ペットの持ち物の確認' },
  { id: 'data', icon: '⚙️', label: 'データと設定', desc: 'バックアップ・CSV・表示' },
];

function Sim() {
  const { store, update, pet } = useContext(AppCtx);
  const guess: SimPreset = pet?.species === 'cat' ? 'cat' : pet?.size === 'medium' ? 'mediumDog' : pet && ['large', 'giant'].includes(pet.size) ? 'largeDog' : 'smallDog';
  const [vals, setVals] = useState<Record<string, number>>(() => store.sim ?? { ...SIM_PRESETS[guess], years: 10 });
  const set = (v: Record<string, number>) => {
    setVals(v);
    update((s) => ({ ...s, sim: v }));
  };
  const years = vals.years ?? 10;
  const r = simulate(vals, years);
  const max = Math.max(...r.parts.map((p) => p.yearly), 1);
  return (
    <Section id="sim" title="年間の費用シミュレーション" desc="金額を入れると、1 か月あたり・1 年・これから○年分の目安を出します。初期値はあくまで例です。">
      <div class="quick-links" aria-label="入力例を読みこむ">
        {(Object.keys(SIM_PRESETS) as SimPreset[]).map((k) => (
          <button type="button" class="btn small" key={k} onClick={() => set({ ...SIM_PRESETS[k], years })}>
            {SIM_PRESET_LABEL[k]}の例
          </button>
        ))}
      </div>
      <div class="sim-grid">
        {SIM_ITEMS.map((i) => (
          <div class="field" key={i.id}>
            <label for={`sim-${i.id}`}>
              {i.label}（{i.hint}）
            </label>
            <div class="with-unit">
              <input id={`sim-${i.id}`} data-testid={`sim-${i.id}`} type="number" inputMode="numeric" min="0" step="100" value={vals[i.id] ?? 0} onInput={(e) => set({ ...vals, [i.id]: Math.max(0, parseFloat((e.currentTarget as HTMLInputElement).value) || 0) })} />
              <span class="unit">円</span>
            </div>
          </div>
        ))}
        <div class="field">
          <label for="sim-years">これから何年分</label>
          <div class="with-unit">
            <input id="sim-years" data-testid="sim-years" type="number" inputMode="numeric" min="0" max="30" value={years} onInput={(e) => set({ ...vals, years: Math.max(0, parseInt((e.currentTarget as HTMLInputElement).value, 10) || 0) })} />
            <span class="unit">年</span>
          </div>
        </div>
      </div>
      <div class="totals" aria-live="polite" data-testid="sim-result">
        <div>
          <span>1 か月あたり</span>
          <b>{yen(r.monthly)}</b>
        </div>
        <div>
          <span>1 年</span>
          <b data-testid="sim-yearly">{yen(r.yearly)}</b>
        </div>
        <div>
          <span>{years}年分</span>
          <b>{yen(r.total)}</b>
        </div>
      </div>
      <ul class="hbars">
        {r.parts
          .filter((p) => p.yearly > 0)
          .sort((a, b) => b.yearly - a.yearly)
          .map((p) => (
            <li key={p.id}>
              <span class="hb-l">{p.label}</span>
              <span class="hb-bar" aria-hidden="true">
                <span style={{ width: `${(p.yearly / max) * 100}%` }} />
              </span>
              <b>{yen(p.yearly)}</b>
            </li>
          ))}
      </ul>
      <p class="note">例の値は一般的な相場の平均ではありません。フードの種類・保険・地域・病気の有無で大きく変わります。実際にかかった費用は「記録」の費用の欄に入れると、月・年で集計できます。</p>
    </Section>
  );
}

const BOUSAI = [
  'フード（5 日分以上）と食器',
  '水（5 日分以上）',
  'いつものお薬と、薬の名前のメモ',
  'リード・首輪（迷子札つき）',
  'キャリーバッグ・ケージ',
  'トイレ用品（シーツ・砂・ビニール袋）',
  'ワクチンの記録・健康の記録',
  'ペットの写真（迷子のときのチラシ用）',
  'タオル・ブランケット',
  'お気に入りのおもちゃ',
];

function Bousai() {
  const { pet, updatePet } = useContext(AppCtx);
  const root = appsRootFrom(import.meta.env.BASE_URL);
  const done = new Set((pet?.notes?.bousai ?? '').split(',').filter(Boolean));
  return (
    <Section id="bousai" title="防災の備え（ペット）" desc="災害のときにペットといっしょに避難（同行避難）するための持ち物の例です。">
      <ul class="bousai">
        {BOUSAI.map((b, i) => (
          <li key={b}>
            <label class="check">
              <input
                type="checkbox"
                disabled={!pet}
                checked={done.has(String(i))}
                onChange={(e) => {
                  if (!pet) return;
                  const next = new Set(done);
                  if ((e.currentTarget as HTMLInputElement).checked) next.add(String(i));
                  else next.delete(String(i));
                  updatePet(pet.id, (p) => ({ ...p, notes: { ...(p.notes ?? {}), bousai: [...next].join(',') } }));
                }}
              />
              {b}
            </label>
          </li>
        ))}
      </ul>
      <p>
        家族の防災の持ち物もいっしょに:{' '}
        <a href={`${root}mochimono/bousai/`} data-testid="mochimono-link">
          防災の持ち物リスト（Mochimono）
        </a>
      </p>
      <p class="hint">避難所でのペットの受け入れは自治体によって違います。住んでいる地域の防災の案内を確認しておきましょう。</p>
    </Section>
  );
}

function Data() {
  const { store, update, toast, today } = useContext(AppCtx);
  const [msg, setMsg] = useState('');
  const name = (id: string) => store.pets.find((p) => p.id === id)?.name ?? '';
  return (
    <>
      <Section id="data" title="バックアップ・書き出し" desc="データはこの端末のブラウザの中だけにあります。機種変更やブラウザのデータ削除にそなえて、ときどき保存してください。">
        <div class="actions wrap">
          <button
            type="button"
            class="btn primary"
            data-testid="backup"
            onClick={() => {
              download(`petto-backup-${today}.json`, backupJson(store), 'application/json');
              update((s) => ({ ...s, settings: { ...s.settings, lastBackup: today } }));
              toast('バックアップを書き出しました');
            }}
          >
            バックアップを書き出す
          </button>
          <label class="btn">
            バックアップから戻す
            <input
              type="file"
              accept="application/json,.json"
              class="visually-hidden"
              data-testid="restore"
              onChange={async (e) => {
                const input = e.currentTarget as HTMLInputElement;
                const f = input.files?.[0];
                if (!f) return;
                const r = parseBackup(await f.text());
                input.value = '';
                if (typeof r === 'string') return setMsg(r);
                if (store.pets.length && !confirm('いまのデータを、バックアップの内容に置きかえます。よろしいですか？')) return;
                update(() => r);
                setMsg(`${r.pets.length}匹のデータを戻しました`);
              }}
            />
          </label>
        </div>
        <p class="muted small">{store.settings.lastBackup ? `前回のバックアップ: ${store.settings.lastBackup}` : 'まだバックアップしていません。'}</p>
        <p role="status" class="status" data-testid="data-msg">
          {msg}
        </p>
        <div class="actions wrap">
          <button
            type="button"
            class="btn"
            data-testid="csv-weights"
            disabled={!store.weights.length}
            onClick={() => download(`petto-weights-${today}.csv`, csvLines([['日付', 'なまえ', '体重(kg)'], ...[...store.weights].sort((a, b) => (a.date < b.date ? -1 : 1)).map((w) => [w.date, name(w.petId), w.kg])]), 'text/csv')}
          >
            体重を CSV で書き出す
          </button>
          <button
            type="button"
            class="btn"
            data-testid="csv-costs"
            disabled={!store.costs.length}
            onClick={() => download(`petto-costs-${today}.csv`, csvLines([['日付', 'なまえ', 'カテゴリ', '金額', 'メモ'], ...[...store.costs].sort((a, b) => (a.date < b.date ? -1 : 1)).map((c) => [c.date, name(c.petId), COST_LABEL[c.cat] ?? c.cat, c.amount, c.memo ?? ''])]), 'text/csv')}
          >
            費用を CSV で書き出す
          </button>
        </div>
      </Section>
      <Section id="settings" title="表示">
        <Segmented<'auto' | 'light' | 'dark'>
          name="theme"
          label="画面の色"
          value={store.settings.theme}
          onChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, theme: v } }))}
          options={[
            { value: 'auto', label: '端末に合わせる' },
            { value: 'light', label: 'ライト' },
            { value: 'dark', label: 'ダーク' },
          ]}
          testid="theme"
        />
        <p class="hint">キーボード: 1〜6 で画面を切り替え（入力中は除く）。</p>
      </Section>
      <Section id="danger" title="すべて消す">
        <button
          type="button"
          class="btn danger"
          onClick={() => {
            if (!confirm('すべてのペットと記録を、この端末から消します。元に戻せません。よろしいですか？')) return;
            update((s) => ({ version: 1, pets: [], current: '', weights: [], checks: {}, care: [], costs: [], settings: { theme: s.settings.theme } }));
            toast('すべてのデータを消しました');
          }}
        >
          この端末のデータをすべて消す
        </button>
      </Section>
    </>
  );
}

export function MoreView(props: { sub: Sub; setSub: (s: Sub) => void }) {
  const { sub, setSub } = props;
  return (
    <>
      <nav class="card more-menu" aria-label="もっと（メニュー）">
        <ul>
          {MENU.map((m) => (
            <li key={m.id}>
              <button type="button" class={`menu-btn ${sub === m.id ? 'on' : ''}`} aria-current={sub === m.id ? 'page' : undefined} onClick={() => setSub(m.id)} data-sub={m.id}>
                <span class="menu-icon" aria-hidden="true">
                  {m.icon}
                </span>
                <span class="menu-label">{m.label}</span>
                <span class="menu-desc">{m.desc}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {sub === 'sim' && <Sim />}
      {sub === 'flyer' && <PrintSheet kind="flyer" />}
      {sub === 'sheet' && <PrintSheet kind="sheet" />}
      {sub === 'bousai' && <Bousai />}
      {sub === 'data' && <Data />}
      <AdSlot />
    </>
  );
}
