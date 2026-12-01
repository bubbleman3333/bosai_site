import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { CSV_SAMPLE, exportGuests, importGuests } from '../lib/csv.ts';
import { decodeAuto, utf8Bom } from '../lib/charset.ts';
import { GROUP_SUGGEST, HONORS, RANK_LABEL, TITLE_EXAMPLES, TITLE_SUGGEST, suggestRank } from '../lib/rank.ts';
import { newId, sampleGuests } from '../lib/store.ts';
import { buildLayout, fitSeats, seatOf } from '../lib/venue.ts';
import { toHiragana } from '../lib/kana.ts';
import { AGE_LABEL, RSVP_LABEL, SIDE_LABEL, type Guest, type SekijiEvent } from '../lib/types.ts';
import { Card, download } from './ui.tsx';

const blank = (): Guest => ({
  id: '',
  name: '',
  yomi: '',
  side: 'groom',
  group: '',
  title: '',
  honor: '様',
  rsvp: 'yes',
  rank: 6,
  age: 'adult',
  allergy: '',
  gift: '',
  note: '',
  avoid: [],
});

export function tableLabel(ev: SekijiEvent, id: string): string {
  const s = seatOf(ev.seats, id);
  if (!s) return '';
  return buildLayout(ev.venue).tables[s.t]?.name ?? '';
}

function GuestForm(p: { value: Guest; onChange: (g: Guest) => void; prefix: string; others?: Guest[]; wedding: boolean; rankTouched?: boolean; onRankTouch?: () => void }) {
  const g = p.value;
  const set = (x: Partial<Guest>) => p.onChange({ ...g, ...x });
  const id = (k: string) => `${p.prefix}-${k}`;
  const autoRank = (title: string, group: string) => (p.rankTouched ? {} : { rank: suggestRank(title, group) });
  return (
    <div class="form-grid">
      <div class="field">
        <label for={id('name')}>氏名</label>
        <input id={id('name')} value={g.name} maxLength={40} autoComplete="off" placeholder="例: 青葉 一郎" onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} data-testid={id('name')} />
      </div>
      <div class="field">
        <label for={id('yomi')}>よみ（五十音順の名簿に使う）</label>
        <input id={id('yomi')} value={g.yomi} maxLength={60} autoComplete="off" placeholder="あおば いちろう" onInput={(e) => set({ yomi: (e.target as HTMLInputElement).value })} onBlur={() => set({ yomi: toHiragana(g.yomi) })} />
      </div>
      {p.wedding && (
        <div class="field">
          <label for={id('side')}>側</label>
          <select id={id('side')} value={g.side} onChange={(e) => set({ side: (e.target as HTMLSelectElement).value as Guest['side'] })}>
            <option value="groom">新郎側</option>
            <option value="bride">新婦側</option>
            <option value="none">共通</option>
          </select>
        </div>
      )}
      <div class="field">
        <label for={id('group')}>グループ</label>
        <input id={id('group')} list="group-list" value={g.group} maxLength={20} placeholder="職場・友人・親族…" onInput={(e) => { const v = (e.target as HTMLInputElement).value; set({ group: v, ...autoRank(g.title, v) }); }} data-testid={id('group')} />
      </div>
      <div class="field wide">
        <label for={id('title')}>肩書き</label>
        <input id={id('title')} list="title-list" value={g.title} maxLength={60} placeholder={p.wedding ? '例: 新郎大学友人／株式会社さくら商事 営業部長' : '例: 営業部 部長'} onInput={(e) => { const v = (e.target as HTMLInputElement).value; set({ title: v, ...autoRank(v, g.group) }); }} data-testid={id('title')} />
      </div>
      <div class="field">
        <label for={id('honor')}>敬称</label>
        <select id={id('honor')} value={g.honor} onChange={(e) => set({ honor: (e.target as HTMLSelectElement).value })}>
          {HONORS.map((h) => (
            <option key={h} value={h}>
              {h || '（なし）'}
            </option>
          ))}
        </select>
      </div>
      <div class="field">
        <label for={id('rank')}>格（上座の順）</label>
        <select
          id={id('rank')}
          value={g.rank}
          onChange={(e) => {
            p.onRankTouch?.();
            set({ rank: Number((e.target as HTMLSelectElement).value) });
          }}
          data-testid={id('rank')}
        >
          {Object.entries(RANK_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div class="field">
        <label for={id('rsvp')}>出欠</label>
        <select id={id('rsvp')} value={g.rsvp} onChange={(e) => set({ rsvp: (e.target as HTMLSelectElement).value as Guest['rsvp'] })}>
          <option value="yes">出席</option>
          <option value="pending">未定</option>
          <option value="no">欠席</option>
        </select>
      </div>
      <div class="field">
        <label for={id('age')}>大人・子ども</label>
        <select id={id('age')} value={g.age} onChange={(e) => set({ age: (e.target as HTMLSelectElement).value as Guest['age'] })}>
          <option value="adult">大人</option>
          <option value="child">子ども（お子様料理）</option>
          <option value="infant">幼児（席・料理なし等）</option>
        </select>
      </div>
      <div class="field">
        <label for={id('allergy')}>アレルギー・食事</label>
        <input id={id('allergy')} value={g.allergy} maxLength={60} placeholder="例: えび・かに" onInput={(e) => set({ allergy: (e.target as HTMLInputElement).value })} />
      </div>
      <div class="field">
        <label for={id('gift')}>引出物の区分</label>
        <input id={id('gift')} list="gift-list" value={g.gift} maxLength={10} placeholder="A・B・C" onInput={(e) => set({ gift: (e.target as HTMLInputElement).value })} />
      </div>
      <div class="field wide">
        <label for={id('note')}>メモ（受付名簿に出る）</label>
        <input id={id('note')} value={g.note} maxLength={200} onInput={(e) => set({ note: (e.target as HTMLInputElement).value })} />
      </div>
      {p.others && (
        <div class="field wide">
          <label for={id('avoid')}>一緒の卓にしない人</label>
          <div class="chips">
            {g.avoid.map((aid) => {
              const o = p.others!.find((x) => x.id === aid);
              if (!o) return null;
              return (
                <span class="chip" key={aid}>
                  {o.name}
                  <button type="button" class="chip-x" aria-label={`${o.name}さんを外す`} onClick={() => set({ avoid: g.avoid.filter((x) => x !== aid) })}>
                    ×
                  </button>
                </span>
              );
            })}
          </div>
          <select
            id={id('avoid')}
            value=""
            data-testid={id('avoid')}
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              if (v && !g.avoid.includes(v)) set({ avoid: [...g.avoid, v] });
            }}
          >
            <option value="">追加する人を選ぶ…</option>
            {p.others
              .filter((o) => o.id !== g.id && !g.avoid.includes(o.id))
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}（{o.group || 'グループなし'}）
                </option>
              ))}
          </select>
        </div>
      )}
    </div>
  );
}

function Summary({ guests }: { guests: Guest[] }) {
  const att = guests.filter((g) => g.rsvp !== 'no');
  const count = (f: (g: Guest) => boolean) => att.filter(f).length;
  const gifts = new Map<string, number>();
  for (const g of att) if (g.gift) gifts.set(g.gift, (gifts.get(g.gift) ?? 0) + 1);
  const items: [string, string | number][] = [
    ['招待客', guests.length],
    ['出席', count((g) => g.rsvp === 'yes')],
    ['未定', count((g) => g.rsvp === 'pending')],
    ['欠席', guests.length - att.length],
    ['新郎側', count((g) => g.side === 'groom')],
    ['新婦側', count((g) => g.side === 'bride')],
    ['大人', count((g) => g.age === 'adult')],
    ['子ども', count((g) => g.age === 'child')],
    ['幼児', count((g) => g.age === 'infant')],
    ['アレルギー等', count((g) => !!g.allergy.trim())],
  ];
  return (
    <div class="summary" data-testid="summary">
      <dl class="stats">
        {items.map(([k, v]) => (
          <div key={k} class="stat">
            <dt>{k}</dt>
            <dd>
              {v}
              <small>人</small>
            </dd>
          </div>
        ))}
      </dl>
      {gifts.size > 0 && (
        <p class="small muted">
          引出物: {[...gifts.entries()].sort().map(([k, v]) => `${k} ${v} 個`).join('・')}（出席・未定の人）
        </p>
      )}
      <p class="small muted">人数は「出席」と「未定」を合わせた数で数えています（欠席を除く）。</p>
    </div>
  );
}

export function Guests() {
  const { ev, update, notify, go } = useApp();
  const wedding = ev.kind === 'wedding';
  const [draft, setDraft] = useState<Guest>(() => ({ ...blank(), side: wedding ? 'groom' : 'none' }));
  const [rankTouched, setRankTouched] = useState(false);
  const [editing, setEditing] = useState('');
  const [q, setQ] = useState('');
  const [side, setSide] = useState<'all' | Guest['side']>('all');
  const [rsvp, setRsvp] = useState<'all' | Guest['rsvp']>('all');
  const [paste, setPaste] = useState('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [importMsg, setImportMsg] = useState('');

  const groups = useMemo(() => [...new Set([...GROUP_SUGGEST, ...ev.guests.map((g) => g.group).filter(Boolean)])], [ev.guests]);
  const layout = useMemo(() => buildLayout(ev.venue), [ev.venue]);
  const tableName = (id: string) => {
    const s = seatOf(ev.seats, id);
    return s ? layout.tables[s.t]?.name : '';
  };

  const list = ev.guests.filter((g) => {
    if (side !== 'all' && g.side !== side) return false;
    if (rsvp !== 'all' && g.rsvp !== rsvp) return false;
    const t = q.trim();
    if (!t) return true;
    const h = toHiragana(t);
    return g.name.includes(t) || toHiragana(g.yomi).includes(h) || g.group.includes(t) || g.title.includes(t);
  });

  const add = () => {
    const name = draft.name.trim();
    if (!name) {
      notify('氏名を入れてください');
      document.getElementById('add-name')?.focus();
      return;
    }
    const g: Guest = { ...draft, id: newId(), name, yomi: toHiragana(draft.yomi) };
    update((e) => ({ ...e, guests: [...e.guests, g] }));
    setDraft({ ...blank(), side: draft.side, group: draft.group, rank: draft.rank, title: '' });
    setRankTouched(false);
    notify(`${name}さんを追加しました`);
    document.getElementById('add-name')?.focus();
  };

  const remove = (g: Guest) => {
    update((e) => ({
      ...e,
      guests: e.guests.filter((x) => x.id !== g.id).map((x) => (x.avoid.includes(g.id) ? { ...x, avoid: x.avoid.filter((a) => a !== g.id) } : x)),
      seats: e.seats.map((r) => r.map((s) => (s === g.id ? '' : s))),
    }));
    notify(`${g.name}さんを削除しました（元に戻せます）`);
  };

  const doImport = (text: string, label: string) => {
    const r = importGuests(text, () => newId());
    if (!r.guests.length) {
      setImportMsg(`${label}: 読み込める行がありませんでした。1 行目に「氏名」などの見出しを入れてください。`);
      return;
    }
    update((e) => {
      const guests = mode === 'replace' ? r.guests : [...e.guests, ...r.guests];
      let seats = mode === 'replace' ? fitSeats([], e.venue).seats : e.seats.map((x) => x.slice());
      // テーブルの列があれば、その卓の空いている席へ
      const lay = buildLayout(e.venue);
      r.guests.forEach((g, i) => {
        const tn = r.tables[i]?.trim();
        if (!tn) return;
        const t = lay.tables.findIndex((x) => x.name === tn);
        if (t < 0) return;
        const order = lay.tables[t].seats.map((s, k) => ({ k, r: s.rank })).sort((a, b) => a.r - b.r);
        const free = order.find((o) => !seats[t][o.k]);
        if (free) seats[t][free.k] = g.id;
      });
      seats = fitSeats(seats, e.venue).seats;
      return { ...e, guests, seats };
    });
    setImportMsg(`${label}: ${r.guests.length} 人を${mode === 'replace' ? '読み込みました（入れ替え）' : '追加しました'}${r.skipped ? `（氏名が空の ${r.skipped} 行は飛ばしました）` : ''}${r.headerFound ? '' : '。見出しが無かったので「氏名,よみ,側,グループ,肩書き…」の順とみなしました'}。`);
    notify(`${r.guests.length} 人を読み込みました`);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) {
      setImportMsg('ファイルが大きすぎます（2MB まで）');
      return;
    }
    const d = decodeAuto(new Uint8Array(await f.arrayBuffer()));
    doImport(d.text, `${f.name}（${d.enc === 'shift_jis' ? 'Shift_JIS' : d.enc.toUpperCase()}）`);
  };

  return (
    <div class="stack">
      <datalist id="group-list">
        {groups.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <datalist id="title-list">
        {TITLE_SUGGEST.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <datalist id="gift-list">
        {['A', 'B', 'C', '子ども用', '家族'].map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      {ev.guests.length === 0 && (
        <div class="empty">
          <p>
            <strong>まだ招待客がいません。</strong>下の欄で 1 人ずつ追加するか、CSV（Excel）から読み込んでください。まずは架空の見本で試すこともできます。
          </p>
          <button
            type="button"
            class="btn"
            data-testid="load-sample"
            onClick={() => {
              const sample = sampleGuests();
              update((e) => ({
                ...e,
                guests: sample,
                groom: e.groom || (e.kind === 'wedding' ? '青葉 翔太' : ''),
                bride: e.bride || (e.kind === 'wedding' ? '白石 美咲' : ''),
              }));
              notify(`見本の ${sample.length} 人を読み込みました（すべて架空の名前です）`);
            }}
          >
            見本（架空の招待客）を読み込む
          </button>
        </div>
      )}

      <Summary guests={ev.guests} />

      <Card title="招待客を追加" id="add-h">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <GuestForm value={draft} onChange={setDraft} prefix="add" wedding={wedding} rankTouched={rankTouched} onRankTouch={() => setRankTouched(true)} />
          <div class="actions">
            <button type="submit" class="btn primary" data-testid="add-guest">
              ＋ 追加する
            </button>
            <span class="small muted">肩書き・グループから「格」を自動で選びます（変えることもできます）。</span>
          </div>
        </form>
      </Card>

      <Card title={`招待客の一覧（${list.length} 人）`} id="list-h">
        <div class="filters">
          <div class="field">
            <label for="guest-q">検索（氏名・よみ・グループ・肩書き）</label>
            <input id="guest-q" type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder="/ で移動" />
          </div>
          {wedding && (
            <div class="field">
              <label for="f-side">側</label>
              <select id="f-side" value={side} onChange={(e) => setSide((e.target as HTMLSelectElement).value as typeof side)}>
                <option value="all">すべて</option>
                <option value="groom">新郎側</option>
                <option value="bride">新婦側</option>
                <option value="none">共通</option>
              </select>
            </div>
          )}
          <div class="field">
            <label for="f-rsvp">出欠</label>
            <select id="f-rsvp" value={rsvp} onChange={(e) => setRsvp((e.target as HTMLSelectElement).value as typeof rsvp)}>
              <option value="all">すべて</option>
              <option value="yes">出席</option>
              <option value="pending">未定</option>
              <option value="no">欠席</option>
            </select>
          </div>
        </div>
        <ul class="guest-list" data-testid="guest-list">
          {list.map((g) => (
            <li key={g.id} class={`guest-row${g.rsvp === 'no' ? ' is-absent' : ''}`} data-guest={g.name}>
              <div class="guest-main">
                <span class={`side-dot side-${g.side}`} aria-hidden="true" />
                <div class="guest-name">
                  <strong>
                    {g.name}
                    <small> {g.honor}</small>
                  </strong>
                  <span class="guest-sub">
                    {g.yomi && <span>{g.yomi}</span>}
                    {g.title && <span>{g.title}</span>}
                  </span>
                </div>
                <div class="guest-tags">
                  {wedding && <span class={`tag side-${g.side}`}>{SIDE_LABEL[g.side]}</span>}
                  {g.group && <span class="tag">{g.group}</span>}
                  <span class={`tag rsvp-${g.rsvp}`}>{RSVP_LABEL[g.rsvp]}</span>
                  {g.age !== 'adult' && <span class="tag">{AGE_LABEL[g.age]}</span>}
                  {g.allergy && <span class="tag warn">⚠ {g.allergy}</span>}
                  {g.gift && <span class="tag">引出物 {g.gift}</span>}
                  {tableName(g.id) && <span class="tag table-tag">{tableName(g.id)} 卓</span>}
                  {g.avoid.length > 0 && <span class="tag">一緒にしない {g.avoid.length}</span>}
                </div>
                <div class="guest-acts">
                  <button type="button" class="btn small" aria-expanded={editing === g.id} onClick={() => setEditing(editing === g.id ? '' : g.id)} aria-label={editing === g.id ? `${g.name}さんの編集を閉じる` : `${g.name}さんを編集`}>
                    {editing === g.id ? '閉じる' : '編集'}
                  </button>
                  <button type="button" class="btn small ghost" onClick={() => remove(g)} aria-label={`${g.name}さんを削除`}>
                    削除
                  </button>
                </div>
              </div>
              {editing === g.id && (
                <div class="guest-edit">
                  <GuestForm
                    value={g}
                    prefix={`e-${g.id}`}
                    wedding={wedding}
                    rankTouched
                    others={ev.guests}
                    onChange={(ng) =>
                      update(
                        (e) => {
                          // 一緒にしない は両方向に（相手から外したときも）
                          const added = ng.avoid.filter((a) => !g.avoid.includes(a));
                          const removed = g.avoid.filter((a) => !ng.avoid.includes(a));
                          return {
                            ...e,
                            guests: e.guests.map((x) => {
                              if (x.id === g.id) return ng;
                              if (added.includes(x.id) && !x.avoid.includes(g.id)) return { ...x, avoid: [...x.avoid, g.id] };
                              if (removed.includes(x.id)) return { ...x, avoid: x.avoid.filter((a) => a !== g.id) };
                              return x;
                            }),
                          };
                        },
                        `edit-${g.id}`,
                      )
                    }
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
        {ev.guests.length > 0 && (
          <div class="actions">
            <button type="button" class="btn primary" onClick={() => go('seating')}>
              席の配置へ進む →
            </button>
          </div>
        )}
      </Card>

      <Card title="CSV（Excel）から読み込む・書き出す" id="csv-h">
        <p class="small">
          1 行目に見出し（氏名・よみ・側・グループ・肩書き・敬称・出欠・格・区分・アレルギー・引出物・テーブル・メモ）を入れた CSV を読み込めます。「名前」「ふりがな」「関係」「役職」などの見出しでも大丈夫です。Excel の CSV（Shift_JIS）と UTF-8 のどちらでも読めます。
        </p>
        <fieldset class="seg seg-small">
          <legend class="seg-legend">読み込み方</legend>
          <div class="seg-row">
            <label class={`seg-item${mode === 'append' ? ' is-on' : ''}`}>
              <input type="radio" name="imp-mode" checked={mode === 'append'} onChange={() => setMode('append')} />
              <span>今のリストに追加</span>
            </label>
            <label class={`seg-item${mode === 'replace' ? ' is-on' : ''}`}>
              <input type="radio" name="imp-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
              <span>入れ替え</span>
            </label>
          </div>
        </fieldset>
        <div class="actions">
          <label class="btn file-btn">
            CSV ファイルを選ぶ
            <input type="file" accept=".csv,.tsv,.txt,text/csv" class="sr-only" data-testid="csv-file" onChange={(e) => onFile((e.target as HTMLInputElement).files?.[0])} />
          </label>
          <button type="button" class="btn" disabled={!ev.guests.length} data-testid="csv-export" onClick={() => download(`${ev.label}_招待客リスト.csv`, utf8Bom(exportGuests(ev.guests, tableName)), 'text/csv')}>
            CSV に書き出す
          </button>
          <button type="button" class="btn ghost" onClick={() => download('招待客リスト_ひな形.csv', utf8Bom(CSV_SAMPLE), 'text/csv')}>
            ひな形をダウンロード
          </button>
        </div>
        <details class="more">
          <summary>表計算ソフトから貼り付けて読み込む</summary>
          <label for="csv-paste" class="small">
            Excel・スプレッドシートで見出しごと範囲をコピーして、ここに貼り付けます（タブ区切りも読めます）
          </label>
          <textarea id="csv-paste" rows={5} value={paste} onInput={(e) => setPaste((e.target as HTMLTextAreaElement).value)} data-testid="csv-paste" />
          <div class="actions">
            <button type="button" class="btn" disabled={!paste.trim()} onClick={() => doImport(paste, '貼り付け')} data-testid="csv-paste-go">
              貼り付けた内容を読み込む
            </button>
          </div>
        </details>
        <p class="status" role="status" data-testid="import-msg">
          {importMsg}
        </p>
      </Card>

      <Card title="肩書きの書き方の例" id="kata-h">
        <p class="small">
          席次表では、名前の上（縦書きなら右）に小さく肩書きを入れます。一般的な書き方の例です（会社名・学校名は架空）。長い肩書きは印刷のときに自動で小さくします。
        </p>
        <div class="table-wrap" tabIndex={0} role="region" aria-labelledby="kata-h">
          <table class="table">
            <thead>
              <tr>
                <th scope="col">相手</th>
                <th scope="col">肩書きの例</th>
                <th scope="col">ポイント</th>
              </tr>
            </thead>
            <tbody>
              {TITLE_EXAMPLES.map((t) => (
                <tr key={t.who}>
                  <th scope="row">{t.who}</th>
                  <td>{t.title}</td>
                  <td>{t.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
