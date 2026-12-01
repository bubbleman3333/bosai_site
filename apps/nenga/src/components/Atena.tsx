import { useEffect, useState } from 'preact/hooks';
import { buildAtena, KEISHO_GUIDE, type AtenaInput, type AtenaOut, type Keisho } from '../lib/atena.ts';
import { KEYS, read, write } from '../lib/storage.ts';
import { Card, SelectField, Seg, TextField, Warn } from './ui.tsx';

const EMPTY: AtenaInput = {
  kind: 'kojin',
  zip: '',
  address1: '',
  address2: '',
  sei: '',
  people: [{ mei: '', keisho: '様' }],
  company: '',
  dept: '',
  title: '',
  personName: '',
  num: 'digits',
  hyphen: 'bar',
  sender: { zip: '', address: '', name: '' },
};

function load(): AtenaInput {
  const v = read<Partial<AtenaInput>>(KEYS.atena, {});
  return { ...EMPTY, ...v, people: Array.isArray(v.people) && v.people.length ? v.people : EMPTY.people, sender: { ...EMPTY.sender, ...(v.sender ?? {}) } };
}

const KEISHO: Keisho[] = ['様', 'くん', 'ちゃん', '先生', '殿'];

export function Atena() {
  const [a, setA] = useState<AtenaInput>(load);
  const [showSender, setShowSender] = useState(() => !!(a.sender.name || a.sender.address));
  useEffect(() => void write(KEYS.atena, a), [a]);
  const o = buildAtena(a);
  const set = (p: Partial<AtenaInput>) => setA({ ...a, ...p });
  const setPerson = (i: number, p: Partial<AtenaInput['people'][number]>) => set({ people: a.people.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  return (
    <div class="atena">
      <div class="atena-grid">
        <div>
          <Card title="あて先" class="form-card">
            <Seg label="種類" name="atena-kind" value={a.kind} options={[{ v: 'kojin', label: '個人・家族あて' }, { v: 'houjin', label: '会社・団体あて' }]} onChange={(v) => set({ kind: v })} />
            <TextField label="郵便番号" value={a.zip} onInput={(v) => set({ zip: v })} placeholder="例: 100-0001" inputMode="numeric" testId="atena-zip" autoComplete="off" />
            <TextField label="住所" value={a.address1} onInput={(v) => set({ address1: v })} placeholder="例: 東京都千代田区千代田1-1" testId="atena-addr1" />
            <TextField label="建物名・部屋番号（省略可）" value={a.address2} onInput={(v) => set({ address2: v })} placeholder="例: さくらハイツ 101号室" testId="atena-addr2" />
            {a.kind === 'kojin' ? (
              <>
                <TextField label="名字" value={a.sei} onInput={(v) => set({ sei: v })} placeholder="例: 山田" testId="atena-sei" />
                <fieldset class="field people">
                  <legend>名前と敬称（連名は 1 人ずつ追加）</legend>
                  {a.people.map((p, i) => (
                    <div class="person-row" key={i}>
                      <TextField label={`${i + 1} 人目の名前`} value={p.mei} onInput={(v) => setPerson(i, { mei: v })} testId={`atena-mei-${i}`} placeholder={i === 0 ? '例: 太郎' : '例: 花子'} />
                      <SelectField label={`${i + 1} 人目の敬称`} value={p.keisho} options={KEISHO.map((k) => ({ v: k, label: k }))} onChange={(v) => setPerson(i, { keisho: v })} />
                      {a.people.length > 1 && (
                        <button type="button" class="btn small ghost" onClick={() => set({ people: a.people.filter((_, j) => j !== i) })} aria-label={`${i + 1} 人目を削除`}>
                          削除
                        </button>
                      )}
                    </div>
                  ))}
                  {a.people.length < 6 && (
                    <button type="button" class="btn small" onClick={() => set({ people: [...a.people, { mei: '', keisho: '様' }] })} data-testid="add-person">
                      ＋ 連名を追加
                    </button>
                  )}
                </fieldset>
              </>
            ) : (
              <>
                <TextField label="会社・団体名" value={a.company} onInput={(v) => set({ company: v })} placeholder="例: 株式会社サンプル" testId="atena-company" />
                <TextField label="部署（省略可）" value={a.dept} onInput={(v) => set({ dept: v })} placeholder="例: 営業部" testId="atena-dept" />
                <TextField label="役職（省略可）" value={a.title} onInput={(v) => set({ title: v })} placeholder="例: 部長" testId="atena-title" />
                <TextField label="担当者の名前（省略可）" value={a.personName} onInput={(v) => set({ personName: v })} placeholder="例: 佐藤一郎" hint="空なら部署（なければ会社）に「御中」をつけます" testId="atena-person" />
              </>
            )}
          </Card>
          <Card title="漢数字の書き方" class="form-card">
            <Seg label="数字" name="num-style" value={a.num} options={[{ v: 'digits', label: '一字ずつ（一〇一）' }, { v: 'positional', label: '位取り（百一）' }]} onChange={(v) => set({ num: v })} />
            <Seg label="区切り（1-2-3）" name="hyphen-style" value={a.hyphen} options={[{ v: 'bar', label: '一ー二ー三' }, { v: 'no', label: '一の二の三' }, { v: 'chome', label: '一丁目二番三号' }]} onChange={(v) => set({ hyphen: v })} />
          </Card>
          <Card title="差出人（省略可）" class="form-card">
            <label class="check">
              <input type="checkbox" checked={showSender} onChange={(e) => setShowSender((e.target as HTMLInputElement).checked)} />
              差出人も表面に書く
            </label>
            {showSender && (
              <>
                <TextField label="差出人の郵便番号" value={a.sender.zip} onInput={(v) => set({ sender: { ...a.sender, zip: v } })} inputMode="numeric" />
                <TextField label="差出人の住所" value={a.sender.address} onInput={(v) => set({ sender: { ...a.sender, address: v } })} />
                <TextField label="差出人の名前" value={a.sender.name} onInput={(v) => set({ sender: { ...a.sender, name: v } })} />
              </>
            )}
          </Card>
        </div>
        <div class="preview-col">
          <h3 class="h-sub">縦書きのプレビュー（はがき 100 × 148 mm）</h3>
          <Hagaki o={o} showSender={showSender} />
          <div class="notes">
            {o.notes.map((n) => (
              <Warn key={n.text} level={n.level}>
                {n.text}
              </Warn>
            ))}
          </div>
          <div class="actions">
            <button type="button" class="btn primary" onClick={() => window.print()}>
              <span aria-hidden="true">🖨</span> 印刷する
            </button>
            <button type="button" class="btn ghost" onClick={() => setA(EMPTY)}>
              入力をクリア
            </button>
          </div>
          <p class="small muted">印刷では用紙サイズに「はがき」を選び、余白をなし（最小）にします。郵便番号の枠は印刷されません。普通紙で試し刷りすると安心です。</p>
        </div>
      </div>
      <details class="card guide">
        <summary>敬称（様・御中・先生・殿・各位）の使い分け</summary>
        <table class="table">
          <caption class="sr-only">敬称の使い分け</caption>
          <thead>
            <tr>
              <th scope="col">敬称</th>
              <th scope="col">使う相手</th>
              <th scope="col">注意</th>
            </tr>
          </thead>
          <tbody>
            {KEISHO_GUIDE.map((k) => (
              <tr key={k.k}>
                <th scope="row">{k.k}</th>
                <td>{k.use}</td>
                <td>{k.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function Zip({ zip, cls }: { zip: string | null; cls: string }) {
  const d = (zip ?? '').padEnd(7, ' ').split('');
  return (
    <div class={`zip ${cls}`} aria-hidden="true">
      {d.map((c, i) => (
        <span key={i} class={`zb zb${i}`}>
          {c.trim()}
        </span>
      ))}
    </div>
  );
}

/** はがきの宛名面（縦書き）。画面ではプレビュー、印刷ではこれだけを出す */
export function Hagaki({ o, showSender }: { o: AtenaOut; showSender: boolean }) {
  const sei = o.names[0]?.name.split('　')[0] ?? '';
  const indent = sei ? `${([...sei].length + 1) * 1.12}em` : '0';
  const summary = [o.zip ? `〒${o.zip.slice(0, 3)}-${o.zip.slice(3)}` : '', o.address1, o.address2, o.company, o.dept, ...o.names.map((n) => `${n.pre} ${n.name} ${n.keisho}`)].filter(Boolean).join(' ');
  return (
    <figure class="hagaki-wrap">
      <div class="hagaki" data-testid="hagaki" role="img" aria-label={`宛名面のプレビュー: ${summary || '未入力'}`}>
        <Zip zip={o.zip} cls="to" />
        <div class="addr v">
          <p class="a1">{o.address1}</p>
          {o.address2 && <p class="a2">{o.address2}</p>}
          {o.company && <p class="co">{o.company}</p>}
          {o.dept && <p class="co">{o.dept}</p>}
        </div>
        <div class="names v" data-testid="hagaki-names">
          {o.names.map((n, i) => (
            <p key={i} class="nm" style={i > 0 ? { paddingTop: indent } : undefined}>
              {n.pre && <span class="pre">{n.pre}</span>}
              <span class="nn">{n.name}</span>
              <span class="ks">{n.keisho}</span>
            </p>
          ))}
        </div>
        {showSender && (
          <>
            <div class="sender v">
              <p>{o.sender.address}</p>
              <p class="sn">{o.sender.name}</p>
            </div>
            <Zip zip={o.sender.zip} cls="from" />
          </>
        )}
      </div>
      <figcaption class="sr-only">はがきの宛名面のプレビュー</figcaption>
    </figure>
  );
}
