/**
 * 印刷する紙面（履歴書 2 枚・職務経歴書）。寸法は mm（--mm）で書き、A4・B5 の実寸で印刷される。
 * 画面のプレビューでも同じものを縮小して見せる。広告はここには絶対に入れない。
 */
import { CAP, historyLines, splitHistory, type Line } from '../core/layout.ts';
import type { CvJob, Resume } from '../core/types.ts';
import { ageAt, dateText, toWareki, yearCell } from '../core/wareki.ts';

const lines = (s: string) =>
  s.split('\n').map((l, i, a) => (
    <>
      {l}
      {i < a.length - 1 && <br />}
    </>
  ));

function HistRows(p: { rows: Line[]; cap: number; r: Resume }) {
  const pad = Array.from({ length: Math.max(0, p.cap - p.rows.length) }, () => null);
  return (
    <>
      {p.rows.map((x, i) => (
        <div class="h-row" key={i}>
          <div class="h-y">{x.y ? yearCell(x.y, x.m, p.r.era) : ''}</div>
          <div class="h-m">{x.m || ''}</div>
          <div class={`h-t al-${x.align}`}>{x.text}</div>
        </div>
      ))}
      {pad.map((_, i) => (
        <div class="h-row" key={`e${i}`}>
          <div class="h-y" />
          <div class="h-m" />
          <div class="h-t" />
        </div>
      ))}
    </>
  );
}

function HistTable(p: { title: string; rows: Line[]; cap: number; r: Resume; cls?: string }) {
  return (
    <div class={`hist ${p.cls ?? ''}`}>
      <div class="h-row h-head">
        <div class="h-y">年</div>
        <div class="h-m">月</div>
        <div class="h-t al-center">{p.title}</div>
      </div>
      <HistRows rows={p.rows} cap={p.cap} r={p.r} />
    </div>
  );
}

function Addr(p: { label: string; zip: string; addr: string; kana: string; phone: string; email: string; note?: string }) {
  return (
    <div class="addr">
      <div class="addr-l">
        <div class="cell kana-row">
          <span class="lbl">ふりがな</span>
          <span class="val">{p.kana}</span>
        </div>
        <div class="cell addr-main">
          <span class="lbl">
            {p.label}
            {p.note && <small>{p.note}</small>}
          </span>
          <span class="zip">〒{p.zip ? ` ${p.zip}` : ''}</span>
          <span class="val addr-val">{p.addr}</span>
        </div>
      </div>
      <div class="addr-r">
        <div class="cell">
          <span class="lbl">電話</span>
          <span class="val">{p.phone}</span>
        </div>
        <div class="cell">
          <span class="lbl">E-mail</span>
          <span class="val mail">{p.email}</span>
        </div>
      </div>
    </div>
  );
}

export function ResumeSheets(p: { r: Resume; today: string }) {
  const r = p.r;
  const { p1, p2 } = splitHistory(historyLines(r));
  const lic: Line[] = r.licenses.filter((x) => x.text.trim() || x.y).map((x) => ({ ...x, align: 'left' as const }));
  const age = ageAt(r.birth, r.date || p.today);
  const b = r.birth ? r.birth.split('-').map(Number) : null;
  const birthText = b
    ? r.era === 'seireki'
      ? `${b[0]}年 ${b[1]}月 ${b[2]}日生`
      : `${(() => {
          const w = toWareki(b[0], b[1], b[2]);
          return w ? `${w.era.name}${w.year === 1 ? '元' : w.year}` : b[0];
        })()}年 ${b[1]}月 ${b[2]}日生`
    : '年　　月　　日生';
  const mhlw = r.format === 'mhlw';
  return (
    <div class={`sheets paper-${r.paper} font-${r.font}`} data-format={r.format} data-paper={r.paper}>
      <section class="sheet" aria-label="履歴書 1 枚目" data-sheet="1">
        <div class="top">
          <div class="top-l">
            <div class="title-row">
              <h2 class="doc-title">履　歴　書</h2>
              <p class="doc-date">{r.date ? `${dateText(r.date, r.era)}現在` : '　年　月　日現在'}</p>
            </div>
            <div class="name-box">
              <div class="name-l">
                <div class="cell kana-row">
                  <span class="lbl">ふりがな</span>
                  <span class="val">{r.kana}</span>
                </div>
                <div class="cell name-row">
                  <span class="lbl">氏　名</span>
                  <span class="val name-val">{r.name}</span>
                </div>
                <div class="cell birth-row">
                  <span class="val">
                    {birthText}
                    <span class="age">（満 {age !== null && age >= 0 ? age : '　'} 歳）</span>
                  </span>
                </div>
              </div>
              <div class="cell gender">
                <span class="lbl">{mhlw ? '※性別' : '性別'}</span>
                <span class="val">{r.gender || (mhlw ? '' : '男・女')}</span>
              </div>
            </div>
          </div>
          <div class="photo">
            {r.photo ? (
              <img src={r.photo} alt="証明写真" />
            ) : (
              <span class="photo-ph">
                写真をはる位置
                <br />
                <small>
                  縦 36〜40mm
                  <br />
                  横 24〜30mm
                </small>
              </span>
            )}
          </div>
        </div>
        <Addr label="現住所" zip={r.zip} addr={r.address} kana={r.addressKana} phone={r.phone} email={r.email} />
        <Addr label="連絡先" note="（現住所以外に連絡を希望する場合のみ記入）" zip={r.cZip} addr={r.cAddress} kana={r.cAddressKana} phone={r.cPhone} email={r.cEmail} />
        <HistTable title="学歴・職歴（各別にまとめて書く）" rows={p1} cap={CAP.hist1} r={r} cls="hist1" />
        {mhlw && <p class="foot-note">※「性別」欄：記載は任意です。未記載とすることも可能です。</p>}
      </section>
      <section class="sheet" aria-label="履歴書 2 枚目" data-sheet="2">
        <HistTable title="学歴・職歴（各別にまとめて書く）" rows={p2} cap={CAP.hist2} r={r} cls="hist2" />
        <HistTable title="免許・資格" rows={lic.slice(0, CAP.lic)} cap={CAP.lic} r={r} cls="lic" />
        <div class={`mot-wrap${mhlw ? '' : ' with-side'}`}>
          <div class="box mot">
            <span class="lbl">志望の動機、特技、好きな学科、アピールポイントなど</span>
            <div class="box-body">{lines(r.motivation)}</div>
          </div>
          {!mhlw && (
            <div class="side">
              <div class="cell">
                <span class="lbl">通勤時間</span>
                <span class="val">{r.commute ? `約 ${r.commute}` : '約　　時間　　分'}</span>
              </div>
              <div class="cell">
                <span class="lbl">扶養家族数（配偶者を除く）</span>
                <span class="val">{r.dependents ? `${r.dependents} 人` : '　　人'}</span>
              </div>
              <div class="cell two">
                <div>
                  <span class="lbl">配偶者</span>
                  <span class="val">{r.spouse ? r.spouse : '有・無'}</span>
                </div>
                <div>
                  <span class="lbl">配偶者の扶養義務</span>
                  <span class="val">{r.spouseSupport ? r.spouseSupport : '有・無'}</span>
                </div>
              </div>
            </div>
          )}
        </div>
        <div class="box wish">
          <span class="lbl">本人希望記入欄（特に給料・職種・勤務時間・勤務地・その他についての希望などがあれば記入）</span>
          <div class="box-body">{lines(r.wish)}</div>
        </div>
      </section>
    </div>
  );
}

// ---- 職務経歴書 ----

export function ymText(ym: string, era: Resume['era']): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return '';
  const y = +m[1];
  const mo = +m[2];
  if (era === 'seireki') return `${y}年${mo}月`;
  const w = toWareki(y, mo, 1);
  return w ? `${w.era.name}${w.year === 1 ? '元' : w.year}年${mo}月` : `${y}年${mo}月`;
}

/** 在籍の月数（同じ月なら 1 か月。to が空なら基準日まで） */
export function monthsBetween(from: string, to: string, today: string): number {
  const f = /^(\d{4})-(\d{2})/.exec(from);
  const t = /^(\d{4})-(\d{2})/.exec(to || today);
  if (!f || !t) return 0;
  return Math.max(0, (+t[1] - +f[1]) * 12 + (+t[2] - +f[2]) + 1);
}

export const durText = (months: number) => {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return y && m ? `${y}年${m}か月` : y ? `${y}年` : `${m}か月`;
};

/** 形式に合わせた並べ方（キャリア式は分野ごと） */
export function orderJobs(jobs: CvJob[], style: Resume['cv']['style']): { group: string; jobs: CvJob[] }[] {
  const key = (j: CvJob) => j.from || '0000-00';
  if (style === 'career') {
    const groups = new Map<string, CvJob[]>();
    for (const j of [...jobs].sort((a, b) => key(b).localeCompare(key(a)))) {
      const g = j.field.trim() || 'その他';
      groups.set(g, [...(groups.get(g) ?? []), j]);
    }
    return [...groups.entries()].map(([group, js]) => ({ group, jobs: js }));
  }
  const sorted = [...jobs].sort((a, b) => key(a).localeCompare(key(b)));
  return [{ group: '', jobs: style === 'reverse' ? sorted.reverse() : sorted }];
}

function JobBlock(p: { j: CvJob; r: Resume; today: string }) {
  const { j, r } = p;
  const period = `${ymText(j.from, r.era) || '　年　月'}〜${j.to ? ymText(j.to, r.era) : '現在'}`;
  const meta = [
    j.business && `事業内容：${j.business}`,
    j.employees && `従業員数：${j.employees}`,
    j.capital && `資本金：${j.capital}`,
    j.form && `雇用形態：${j.form}`,
  ].filter(Boolean);
  return (
    <div class="cv-job">
      <div class="cv-job-head">
        <span class="cv-company">{j.company || '（会社名）'}</span>
        <span class="cv-period">
          {period}
          {j.from && `（${durText(monthsBetween(j.from, j.to, p.today))}）`}
        </span>
      </div>
      {meta.length > 0 && <p class="cv-meta">{meta.join('　／　')}</p>}
      <table class="cv-table">
        <tbody>
          <tr>
            <th scope="row">{j.dept ? lines(j.dept) : '担当'}</th>
            <td>
              {j.duties && <div class="cv-duties">{lines(j.duties)}</div>}
              {j.achievements && (
                <div class="cv-ach">
                  <strong>【実績・取り組み】</strong>
                  <br />
                  {lines(j.achievements)}
                </div>
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function CvSheet(p: { r: Resume; today: string }) {
  const { r } = p;
  const cv = r.cv;
  const groups = orderJobs(cv.jobs, cv.style);
  const lic = cv.licenses.trim() || r.licenses.filter((x) => x.text.trim()).map((x) => `${x.y ? (r.era === 'seireki' ? `${x.y}年` : `${yearCell(x.y, x.m, 'wareki')}年`) : ''}${x.m ? `${x.m}月` : ''}　${x.text}`).join('\n');
  return (
    <div class={`cv-sheets paper-A4 font-${r.font}`}>
      <article class="cv-sheet" aria-label="職務経歴書">
        <h2 class="cv-title">職務経歴書</h2>
        <p class="cv-who">
          {r.date ? `${dateText(r.date, r.era)}現在` : '　年　月　日現在'}
          <br />
          氏名　{r.name || '　　　　　　'}
        </p>
        <h3 class="cv-h">■ 職務要約</h3>
        <div class="cv-p">{cv.summary ? lines(cv.summary) : <span class="cv-empty">（職務要約）</span>}</div>
        <h3 class="cv-h">■ 職務経歴</h3>
        {cv.jobs.length === 0 && <p class="cv-empty">（職務経歴）</p>}
        {groups.map((g) => (
          <div class="cv-group" key={g.group}>
            {g.group && (
              <h4 class="cv-gh">
                {g.group}（通算 {durText(g.jobs.reduce((n, j) => n + monthsBetween(j.from, j.to, p.today), 0))}）
              </h4>
            )}
            {g.jobs.map((j) => (
              <JobBlock j={j} r={r} today={p.today} key={j.id} />
            ))}
          </div>
        ))}
        {cv.skills.trim() && (
          <>
            <h3 class="cv-h">■ 活かせる経験・知識・スキル</h3>
            <div class="cv-p">{lines(cv.skills)}</div>
          </>
        )}
        {lic.trim() && (
          <>
            <h3 class="cv-h">■ 資格</h3>
            <div class="cv-p">{lines(lic)}</div>
          </>
        )}
        {cv.pr.trim() && (
          <>
            <h3 class="cv-h">■ 自己 PR</h3>
            <div class="cv-p">{lines(cv.pr)}</div>
          </>
        )}
        <p class="cv-end">以上</p>
      </article>
    </div>
  );
}
