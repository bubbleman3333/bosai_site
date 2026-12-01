import { useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { postalFor } from '../data/postal.ts';
import { NEEDS_CHECK, SOURCES } from '../data/sources.ts';
import { OTOSHIDAMA, OTOSHIDAMA_TIPS, otoshidamaFor } from '../data/otoshidama.ts';
import { jpDate, postStatus, reiwaKanji, shougatsu, targetYear } from '../lib/dates.ts';
import { birthYearFromAge, etoOf, toshiotoko } from '../lib/eto.ts';
import { Card, Seg, TextField } from './ui.tsx';

type Mode = 'schedule' | 'eto' | 'otoshidama' | 'shougatsu';
const MODES: { v: Mode; label: string }[] = [
  { v: 'schedule', label: '投函の目安' },
  { v: 'eto', label: '干支' },
  { v: 'otoshidama', label: 'お年玉' },
  { v: 'shougatsu', label: '正月の日付' },
];

const yen = (n: number) => `${n.toLocaleString('ja-JP')} 円`;
const num = (v: string) => {
  const t = v.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).trim();
  return /^\d{1,4}$/.test(t) ? Number(t) : null;
};
const Src = ({ ids }: { ids: string[] }) => (
  <details class="sources-box">
    <summary>出典と「要確認」</summary>
    <ul class="sources">
      {ids.map((id) => (
        <li key={id}>
          <cite>{SOURCES[id].title}</cite>
          <span class="src-detail">{SOURCES[id].detail}</span>
        </li>
      ))}
    </ul>
    <ul class="small">
      {NEEDS_CHECK.map((c) => (
        <li key={c}>要確認: {c}</li>
      ))}
    </ul>
  </details>
);

export function Info({ mode }: { mode?: string }) {
  const [m, setM] = useState<Mode>(() => (MODES.find((x) => x.v === mode)?.v ?? 'schedule') as Mode);
  return (
    <div>
      <Seg label="知りたいこと" name="info-mode" value={m} options={MODES} onChange={setM} />
      {m === 'schedule' && <Schedule />}
      {m === 'eto' && <EtoTool />}
      {m === 'otoshidama' && <Otoshidama />}
      {m === 'shougatsu' && <Shougatsu />}
    </div>
  );
}

function Schedule() {
  const { now } = useApp();
  const year = targetYear(now);
  const p = postalFor(year);
  const st = postStatus(now, year);
  const v = (s: string | null) => (s ? jpDate(s, true) : '要確認');
  return (
    <>
      <Card title={`${year} 年用の年賀状の投函の目安`} class="hero-card">
        <p class="big" data-testid="countdown">
          {st.days !== null && st.days >= 0 ? (
            <>
              元日に届く投函の目安まで <b>あと {st.days} 日</b>
            </>
          ) : st.kind === 'unknown' ? (
            '要確認'
          ) : (
            '元日に届く目安の日を過ぎました'
          )}
        </p>
        <p>{st.text}</p>
      </Card>
      <Card title="日程（日本郵便の発表）">
        <table class="table" data-testid="schedule-table">
          <caption class="sr-only">{year} 年用年賀はがきと年賀状の日程</caption>
          <tbody>
            <tr>
              <th scope="row">年賀はがきの販売</th>
              <td>
                {v(p.saleStart)} 〜 {v(p.saleEnd)}
              </td>
            </tr>
            <tr>
              <th scope="row">年賀状の受付（引受）開始</th>
              <td>{v(p.acceptStart)}</td>
            </tr>
            <tr>
              <th scope="row">元日に届く差し出しの目安</th>
              <td>{v(p.ganjitsuBy)} まで</td>
            </tr>
            <tr>
              <th scope="row">年賀はがきの料金</th>
              <td>{p.price ? `${p.price} 円（${p.priceNote}）` : '要確認'}</td>
            </tr>
            <tr>
              <th scope="row">返事・遅れて出すとき</th>
              <td>松の内（1 月 7 日、地域によって 15 日）まで。過ぎたら寒中見舞い</td>
            </tr>
          </tbody>
        </table>
        <p class="small muted">出典: {p.source}。日程は変わることがあるので、日本郵便の発表も確認してください。</p>
      </Card>
      <Src ids={['japanpost', 'custom']} />
    </>
  );
}

function EtoTool() {
  const { now } = useApp();
  const year = targetYear(now);
  const e = etoOf(year);
  const [by, setBy] = useState('');
  const [age, setAge] = useState('');
  const [had, setHad] = useState(true);
  const b = num(by);
  const a = num(age);
  const fromAge = a !== null && a < 130 ? birthYearFromAge(a, now, had) : null;
  return (
    <>
      <Card title={`${year} 年（${reiwaKanji(year)}）の干支`} class="hero-card">
        <p class="eto-big" data-testid="eto-next">
          <span class="eto-char">{e.shi}</span>
          <span>
            {e.kanshi}（{e.yomi}）<br />
            {e.animal}年
          </span>
        </p>
      </Card>
      <Card title="生まれ年・年齢から干支を調べる">
        <div class="grid2">
          <div>
            <TextField label="生まれ年（西暦）" value={by} onInput={setBy} inputMode="numeric" placeholder="例: 1990" testId="eto-year" />
            <p class="result" aria-live="polite" data-testid="eto-year-result">
              {b !== null && b >= 1800 && b <= 2200 ? `${b} 年生まれ: ${etoOf(b).kanshi}（${etoOf(b).yomi}）・${etoOf(b).animal}年` : '西暦の 4 桁で入れてください'}
            </p>
          </div>
          <div>
            <TextField label={`年齢（${now.getFullYear()} 年の今日の満年齢）`} value={age} onInput={setAge} inputMode="numeric" placeholder="例: 36" testId="eto-age" />
            <label class="check">
              <input type="checkbox" checked={had} onChange={(ev) => setHad((ev.target as HTMLInputElement).checked)} />
              今年の誕生日をもう迎えた
            </label>
            <p class="result" aria-live="polite" data-testid="eto-age-result">
              {fromAge !== null ? `${fromAge} 年生まれ: ${etoOf(fromAge).shi}（${etoOf(fromAge).animal}）年` : '年齢を数字で入れてください'}
            </p>
          </div>
        </div>
      </Card>
      <Card title={`${year} 年の年男・年女（${e.shi}年生まれ）`}>
        <ul class="chips" data-testid="toshiotoko">
          {toshiotoko(year, 108).map((x) => (
            <li key={x.birthYear}>
              {x.birthYear} 年生まれ（{x.age} 歳）
            </li>
          ))}
        </ul>
        <p class="small muted">その年に迎える満年齢です。干支は 1 月 1 日で切り替わるものとして計算しています（立春で切り替える考え方もあります）。</p>
      </Card>
      <Card title="十二支の並び">
        <ol class="junishi">
          {Array.from({ length: 12 }, (_, i) => etoOf(year + i)).map((x) => (
            <li key={x.year} class={x.year === year ? 'is-on' : undefined}>
              <b>{x.shi}</b>
              <span>{x.year}</span>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function Otoshidama() {
  const [age, setAge] = useState('');
  const a = num(age);
  const row = a !== null ? otoshidamaFor(a) : null;
  const range = (r: (typeof OTOSHIDAMA)[number]) => (r.min === r.max ? yen(r.min) : `${r.min === 0 ? '0' : r.min.toLocaleString('ja-JP')}〜${yen(r.max)}`);
  return (
    <>
      <Card title="年齢からお年玉の目安を見る" class="hero-card">
        <TextField label="子どもの年齢" value={age} onInput={setAge} inputMode="numeric" placeholder="例: 8" testId="otoshidama-age" />
        <p class="big" aria-live="polite" data-testid="otoshidama-result">
          {a === null ? '年齢を数字で入れてください' : row ? (
            <>
              {row.label}: <b>{range(row)}</b>
            </>
          ) : (
            '23 歳以上は、あげない家庭が多いようです'
          )}
        </p>
        <p class="small">
          <span class="badge">一般的な目安</span> 公的な基準や統計はありません。親族の取り決めや家庭の方針を優先してください。
        </p>
      </Card>
      <Card title="年齢別の目安（一般的な目安）">
        <table class="table" data-testid="otoshidama-table">
          <caption class="sr-only">お年玉の年齢別の目安</caption>
          <thead>
            <tr>
              <th scope="col">年齢</th>
              <th scope="col">目安</th>
              <th scope="col">ひとこと</th>
            </tr>
          </thead>
          <tbody>
            {OTOSHIDAMA.map((r) => (
              <tr key={r.id} class={row?.id === r.id ? 'is-on' : undefined}>
                <th scope="row">{r.label}</th>
                <td>{range(r)}</td>
                <td>{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="渡すときのマナー">
        <ul class="bullets">
          {OTOSHIDAMA_TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </Card>
      <Src ids={['otoshidama']} />
    </>
  );
}

function Shougatsu() {
  const { now } = useApp();
  const year = targetYear(now);
  return (
    <>
      <Card title={`${year} 年の正月の日付`}>
        <table class="table" data-testid="shougatsu-table">
          <caption class="sr-only">{year} 年の正月の行事と日付</caption>
          <thead>
            <tr>
              <th scope="col">日付</th>
              <th scope="col">行事</th>
              <th scope="col">説明</th>
            </tr>
          </thead>
          <tbody>
            {shougatsu(year).map((x) => (
              <tr key={x.name}>
                <td class="nowrap">
                  {jpDate(x.date)}
                  {x.check && <span class="badge">要確認</span>}
                </td>
                <th scope="row">{x.name}</th>
                <td>{x.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="small muted">松の内・鏡開きの日は地域や家庭によって異なります。代表的な例を示しています。</p>
      </Card>
      <Src ids={['holiday', 'gyosei', 'koyomi', 'custom']} />
    </>
  );
}
