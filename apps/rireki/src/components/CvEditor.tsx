import { emptyJob } from '../core/store.ts';
import type { Cv, CvJob, Resume } from '../core/types.ts';
import { Segmented, TextArea, TextField } from './ui.tsx';

const STYLE_HINT: Record<Cv['style'], string> = {
  reverse: '逆編年体: 新しい職歴から順に並べます。直近の経験をいちばん伝えたいときに（いちばん一般的）。',
  chrono: '編年体: 古い職歴から順に並べます。経験の積み重ねを順に見せたいとき、職歴が少ないときに。',
  career: 'キャリア式: 「分野」ごとにまとめ、分野ごとの通算の期間を出します。転職が多い・複数の職種を経験したときに。',
};

export function CvEditor({ r, set, goExamples }: { r: Resume; set: (patch: Partial<Resume>) => void; goExamples: () => void }) {
  const cv = r.cv;
  const setCv = (patch: Partial<Cv>) => set({ cv: { ...cv, ...patch } });
  const setJob = (id: string, patch: Partial<CvJob>) => setCv({ jobs: cv.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) });
  const fromResume = () => {
    // 履歴書の職歴の「入社」の行から、会社名と入社の年月を下書きする
    const jobs: CvJob[] = [];
    r.work.forEach((x, i) => {
      if (!/入社|入職|入所|勤務|登録/.test(x.text)) return;
      const company = x.text.replace(/\s*(入社|入職|入所).*$/, '').trim();
      const next = r.work.slice(i + 1).find((y) => /退職|退社|満了/.test(y.text));
      const ym = (y: number, m: number) => (y && m ? `${y}-${String(m).padStart(2, '0')}` : '');
      jobs.push({ ...emptyJob(), company, from: ym(x.y, x.m), to: next ? ym(next.y, next.m) : '' });
    });
    if (jobs.length) setCv({ jobs: [...cv.jobs, ...jobs].slice(0, 20) });
  };
  return (
    <div class="editor" data-testid="cv-editor">
      <section class="ed-sec" aria-labelledby="h-cv-style">
        <h3 id="h-cv-style">形式</h3>
        <Segmented
          label="職務経歴の並べ方"
          name="cvstyle"
          testId="cv-style"
          value={cv.style}
          onChange={(style) => setCv({ style })}
          options={[
            { v: 'reverse', t: '逆編年体' },
            { v: 'chrono', t: '編年体' },
            { v: 'career', t: 'キャリア式' },
          ]}
        />
        <p class="hint">{STYLE_HINT[cv.style]} 氏名・記入日・年の表記（和暦・西暦）は履歴書と同じです。用紙は A4。</p>
      </section>

      <section class="ed-sec" aria-labelledby="h-cv-sum">
        <h3 id="h-cv-sum">職務要約</h3>
        <TextArea
          label="職務要約（3〜5 行）"
          value={cv.summary}
          field="cv.summary"
          rows={4}
          onInput={(summary) => setCv({ summary })}
          counter={`${cv.summary.length} 字`}
          hint="何年・どんな会社で・何を担当し・何が得意か。例: 大学卒業後、事務用品の商社で 5 年間、法人営業として中小企業 40 社を担当しました。"
        />
      </section>

      <section class="ed-sec" aria-labelledby="h-cv-jobs">
        <h3 id="h-cv-jobs">職務経歴（会社ごと）</h3>
        {cv.jobs.length === 0 && (
          <p class="hint">
            まだありません。
            {r.work.some((x) => /入社|入職|入所/.test(x.text)) && (
              <button type="button" class="link-btn" onClick={fromResume} data-testid="cv-from-resume">
                履歴書の職歴から会社名と期間を入れる
              </button>
            )}
          </p>
        )}
        {cv.jobs.map((j, i) => (
          <fieldset class="job" key={j.id} data-testid="cv-job">
            <legend>
              {i + 1}. {j.company || '会社'}
            </legend>
            <div class="grid2">
              <TextField label="会社名（正式名称）" value={j.company} field={`cv.job.${i}.company`} onInput={(company) => setJob(j.id, { company })} wide />
              <TextField label="入社（年月）" type="month" value={j.from} field={`cv.job.${i}.from`} onInput={(from) => setJob(j.id, { from })} />
              <TextField label="退社（年月・在職中は空欄）" type="month" value={j.to} field={`cv.job.${i}.to`} onInput={(to) => setJob(j.id, { to })} />
              <TextField label="事業内容" value={j.business} field={`cv.job.${i}.business`} onInput={(business) => setJob(j.id, { business })} placeholder="事務用品の卸売" />
              <TextField label="従業員数" value={j.employees} field={`cv.job.${i}.employees`} onInput={(employees) => setJob(j.id, { employees })} placeholder="120 名" />
              <TextField label="資本金（任意）" value={j.capital} field={`cv.job.${i}.capital`} onInput={(capital) => setJob(j.id, { capital })} />
              <TextField label="雇用形態" value={j.form} field={`cv.job.${i}.form`} onInput={(form) => setJob(j.id, { form })} placeholder="正社員" />
              <TextField label="部署・役職" value={j.dept} field={`cv.job.${i}.dept`} onInput={(dept) => setJob(j.id, { dept })} placeholder="営業部 第二課" />
              {cv.style === 'career' && <TextField label="分野（キャリア式でまとめる）" value={j.field} field={`cv.job.${i}.field`} onInput={(field) => setJob(j.id, { field })} placeholder="法人営業" />}
            </div>
            <TextArea label="業務内容" value={j.duties} field={`cv.job.${i}.duties`} rows={4} onInput={(duties) => setJob(j.id, { duties })} hint="担当した仕事を「・」の箇条書きで。対象（誰に）・規模（何件・何人）・使った道具も。" />
            <TextArea label="実績・取り組み" value={j.achievements} field={`cv.job.${i}.achievements`} rows={3} onInput={(achievements) => setJob(j.id, { achievements })} hint="工夫したことと結果。数字は事実のまま（説明できないことは書かない）。" />
            <p class="job-btns">
              <button type="button" class="btn ghost" disabled={i === 0} onClick={() => setCv({ jobs: swap(cv.jobs, i, i - 1) })}>
                ↑ 上へ
              </button>
              <button type="button" class="btn ghost" disabled={i === cv.jobs.length - 1} onClick={() => setCv({ jobs: swap(cv.jobs, i, i + 1) })}>
                ↓ 下へ
              </button>
              <button type="button" class="btn ghost danger" onClick={() => setCv({ jobs: cv.jobs.filter((x) => x.id !== j.id) })}>
                この会社を削除
              </button>
            </p>
          </fieldset>
        ))}
        <button type="button" class="btn" data-testid="cv-add-job" disabled={cv.jobs.length >= 20} onClick={() => setCv({ jobs: [...cv.jobs, emptyJob()] })}>
          ＋ 会社を追加
        </button>
      </section>

      <section class="ed-sec" aria-labelledby="h-cv-more">
        <h3 id="h-cv-more">スキル・資格・自己 PR</h3>
        <TextArea label="活かせる経験・知識・スキル" value={cv.skills} field="cv.skills" rows={4} onInput={(skills) => setCv({ skills })} hint="応募先の仕事に関係するものから。例: ・Excel（VLOOKUP・ピボットテーブルで月次の集計表を作成）" />
        <TextArea label="資格（空欄なら履歴書の免許・資格を使います）" value={cv.licenses} field="cv.licenses" rows={3} onInput={(licenses) => setCv({ licenses })} />
        <TextArea
          label="自己 PR"
          value={cv.pr}
          field="cv.pr"
          rows={6}
          onInput={(pr) => setCv({ pr })}
          counter={`${cv.pr.length} 字`}
          hint={
            <>
              強み → エピソード → 仕事での生かし方。履歴書より具体的に。
              <button type="button" class="link-btn" onClick={goExamples}>
                自己 PR の文例を見る
              </button>
            </>
          }
        />
      </section>
    </div>
  );
}

function swap<T>(a: T[], i: number, j: number): T[] {
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
}
