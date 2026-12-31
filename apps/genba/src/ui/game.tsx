/** ゲームの画面。#app の外に全画面で重ねて出す */
import { render } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { careerGrade, careerLv, dayOf, doMove, movesOf, newCareer, rightSheet, settle, REPORTS, type Career, type Move, type Result } from '../sim/career.ts';
import { act, clock, ctxOf, order, TEIJI } from '../sim/engine.ts';
import { sceneById } from '../sim/events.ts';
import { AXES, AXIS_ORDER, COMPANIES, GRADE_NAME, LV_XP, PEOPLE, PERSON_ORDER, PROJECTS, PROJECT_ORDER, SKILLS, SKILL_ORDER, fitLabel, gapOf, gradeOf, whoName } from '../sim/people.ts';
import { TYPE_NAME, taskById } from '../sim/tasks.ts';
import type { Action, Day, Pace, PersonId, ProjectId, Sheet } from '../sim/types.ts';
import { loadRecords, loadSave, loadSettings, saveGame, saveRecords, saveSettings, type Settings } from '../lib/storage.ts';
import { Art, sky } from './art.tsx';
import { ambience, chime, done, ping, setSound } from './sound.ts';
import { TaskView } from './tasks.tsx';
import { StoryGame } from './story.tsx';
import { World3D } from './world.tsx';
import { has3D } from '../world/engine.ts';
import './game.css';

const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')} 円`;
const PACES: { id: Pace; name: string; desc: string }[] = [
  { id: 'calm', name: 'じっくり', desc: '時計は、行動したときだけ進む' },
  { id: 'normal', name: 'ふつう', desc: '1 秒で 1 分進む' },
  { id: 'busy', name: 'いそがしい', desc: '1 秒で 2 分進む' },
];
type Screen = 'setup' | 'day' | 'after' | 'result' | 'month';

function Meter({ name, v }: { name: string; v: number }) {
  const n = Math.round(v);
  return (
    <div class="gb-meter" data-low={n < 25 || undefined}>
      <span>{name}</span>
      <span class="gb-bar" role="img" aria-label={`${name} ${n}`}><i style={{ width: `${n}%` }} /></span>
      <b aria-hidden="true">{n}</b>
    </div>
  );
}

function Setup({ onStart, onResume, saved, onExit }: { onStart: (p: PersonId, j: ProjectId) => void; onResume: () => void; saved: ReturnType<typeof loadSave>; onExit: () => void }) {
  const [person, setPerson] = useState<PersonId>('newbie');
  const [project, setProject] = useState<ProjectId>('bank');
  const gap = gapOf(PEOPLE[person].skills, project);
  return (
    <div class="gb-page">
      <header class="gb-top"><h2>配属を決める</h2><button type="button" onClick={onExit}>ページにもどる</button></header>
      {saved && (
        <div class="gb-resume">
          <p><b>つづきがあります</b>　{PEOPLE[saved.career.person].name}・{saved.career.month} か月目・Lv.{careerLv(saved.career)}{saved.day ? `（${clock(saved.day.t)} まで）` : ''}</p>
          <button type="button" class="gb-primary" onClick={onResume}>つづきから</button>
        </div>
      )}
      <fieldset class="gb-pick">
        <legend>1. あなたは？（本人のレベル）</legend>
        <div>
          {PERSON_ORDER.map((id) => {
            const p = PEOPLE[id];
            return (
              <label key={id} class="gb-card">
                <input type="radio" name="gb-person" checked={person === id} onChange={() => setPerson(id)} />
                <b>{p.name}</b><small>{p.age} 歳・{p.years}・Lv.{p.lv}</small><span>{p.desc}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset class="gb-pick">
        <legend>2. 配属先は？（現場が求めるレベル）</legend>
        <div>
          {PROJECT_ORDER.map((id) => {
            const p = PROJECTS[id];
            return (
              <label key={id} class="gb-card">
                <input type="radio" name="gb-project" checked={project === id} onChange={() => setProject(id)} />
                <b>{p.name}</b><small>{p.needLabel}・{p.styleLabel}</small><small class="gb-aitag">{p.aiLabel}</small><span>{p.desc}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <section class="gb-fit" aria-label="本人と現場の差">
        <h3>力の差: {fitLabel(gap)}</h3>
        <p>{gap > 6 ? '求められる力に届いていません。作業に時間がかかり、経歴について聞かれることもあります。' : gap >= -14 ? '落ち着いて取り組める現場です。' : '作業は早く終わります。そのぶん、任される範囲も変わります。'}</p>
        <SkillBars skills={PEOPLE[person].skills} project={project} />
      </section>
      <button type="button" class="gb-primary gb-big" onClick={() => onStart(person, project)}>{saved ? 'はじめから出勤する' : '出勤する'}</button>
      <p class="gb-small">登場する会社・人物・金額はすべて架空です。</p>
    </div>
  );
}

function SkillBars({ skills, project }: { skills: Career['skills']; project: ProjectId }) {
  const need = PROJECTS[project].need;
  return (
    <ul class="gb-skills">
      {SKILL_ORDER.map((k) => (
        <li key={k}>
          <span>{SKILLS[k].name}</span>
          <span class="gb-bar" role="img" aria-label={`本人 ${skills[k]}、現場が求める力 ${need[k] || 'なし'}`}><i style={{ width: `${skills[k]}%` }} />{need[k] > 0 && <u style={{ left: `${need[k]}%` }} />}</span>
          <b>{skills[k]}</b>
        </li>
      ))}
      <li class="gb-small gb-legend">棒 = 本人の力　縦線 = 現場が求める力</li>
    </ul>
  );
}

function Scene({ d, send, flat }: { d: Day; send: (a: Action) => void; flat: boolean }) {
  const def = sceneById(d.scene!);
  const c = ctxOf(d);
  const cs = def.choices(c);
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h.current?.focus({ preventScroll: true });
    h.current?.closest('.gb-scene-wrap')?.scrollTo(0, 0);
  }, [d.scene]);
  const box = (
    <section class="gb-scene" data-scene={def.id} role="dialog" aria-modal="true" aria-labelledby="gb-scene-h">
      {flat && <Art id={def.art} t={d.t} />}
      <div class="gb-scene-b">
        <h2 id="gb-scene-h" ref={h} tabIndex={-1}>{def.title}</h2>
        {def.text(c).map((x) => <p key={x}>{x}</p>)}
        <ul class="gb-choices">{order(d.seed, def.id, cs.length).map((i) => <li key={i}><button type="button" data-i={i} onClick={() => send({ k: 'scene', i })}>{cs[i].label}</button></li>)}</ul>
      </div>
    </section>
  );
  return flat ? <div class="gb-scene-wrap">{box}</div> : box;
}

function Chat({ d, send }: { d: Day; send: (a: Action) => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [d.msgs.length]);
  return (
    <section class="gb-chat" aria-label="チャット">
      <div class="gb-msgs" role="log" aria-label="メッセージ" tabIndex={0}>
        {d.msgs.map((g) => (
          <div key={g.id} class={`gb-msg${g.who === 'me' ? ' is-me' : g.who === 'bot' ? ' is-bot' : ''}`} data-ev={g.ev}>
            <p class="gb-who"><b>{whoName(g.who, d.project)}</b><time>{clock(g.t)}</time></p>
            <p class="gb-text">{g.text}</p>
            {g.choices && (
              <ul class="gb-choices">
                {g.dueAt && <li class="gb-small">{g.late ? '返事が遅れています' : `${clock(g.dueAt)} までに返事`}</li>}
                {order(d.seed, g.ev!, g.choices.length).map((i) => <li key={i}><button type="button" data-i={i} onClick={() => send({ k: 'reply', id: g.id, i })}>{g.choices![i].label}</button></li>)}
              </ul>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
    </section>
  );
}

function Tasks({ d, send }: { d: Day; send: (a: Action) => void }) {
  const cur = d.tasks.find((t) => t.id === d.current);
  if (cur) return <TaskView key={cur.id} d={d} s={cur} send={send} />;
  const shown = d.tasks.filter((t) => t.status !== 'hidden');
  return (
    <div class="gb-tickets">
      <h3>今日のチケット</h3>
      {!shown.length && <p>まだ来ていません。チャットを確認しましょう。</p>}
      <ul>
        {shown.map((s) => {
          const t = taskById(s.id);
          const st = s.status === 'done' ? '完了' : s.status === 'back' ? '差し戻し' : s.opened ? '作業中' : '未着手';
          return (
            <li key={s.id}>
              <button type="button" data-ticket={s.id} disabled={s.status === 'done'} onClick={() => send({ k: 'open', id: s.id })}>
                <small>{t.ticket}・{TYPE_NAME[t.type]}・期限 {clock(s.due)}</small><b>{t.title}</b><em data-st={s.status}>{st}</em>
              </button>
            </li>
          );
        })}
      </ul>
      {shown.every((s) => s.status === 'done') && shown.length > 0 && d.tasks.some((t) => t.status === 'hidden') && <p class="gb-small">次のチケットを待っています。チャットを片づけたり、休憩したりしましょう。</p>}
    </div>
  );
}

function Work({ d, send, settings, setSettings, onExit }: { d: Day; send: (a: Action) => void; settings: Settings; setSettings: (s: Settings) => void; onExit: () => void }) {
  const [tab, setTab] = useState<'chat' | 'work'>('chat');
  const wait = d.msgs.filter((g) => g.choices).length;
  const todo = d.tasks.filter((t) => t.status === 'todo' || t.status === 'back').length;
  const [a, b] = sky(d.t);
  return (
    <div class="gb-desk" inert={!!d.scene}>
      <header class="gb-head" style={{ '--sky-a': a, '--sky-b': b }}>
        <p class="gb-clock"><time>{clock(d.t)}</time><small>{d.month} か月目・{d.style === 'office' ? '出社' : '在宅'}</small></p>
        <div class="gb-meters"><Meter name="体力" v={d.hp} /><Meter name="気力" v={d.mp} /><Meter name="客先" v={d.client} /><Meter name="自社" v={d.home} /></div>
        <div class="gb-ctl">
          <button type="button" onClick={() => send({ k: 'rest' })}>休憩 10 分</button>
          <button type="button" onClick={() => send({ k: 'wait' })}>15 分待つ</button>
          {d.t >= TEIJI && <button type="button" class="gb-primary" onClick={() => send({ k: 'leave' })}>退勤する</button>}
          <label><span class="sr-only">時計の速さ</span><select value={settings.pace} onChange={(e) => setSettings({ ...settings, pace: e.currentTarget.value as Pace })}>{PACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <button type="button" aria-pressed={settings.sound} onClick={() => setSettings({ ...settings, sound: !settings.sound })}>音{settings.sound ? 'オン' : 'オフ'}</button>
          <button type="button" onClick={onExit}>中断</button>
        </div>
      </header>
      <div class="gb-tabs" role="group" aria-label="表示の切りかえ">
        <button type="button" aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>チャット{wait > 0 && <i>{wait}</i>}</button>
        <button type="button" aria-pressed={tab === 'work'} onClick={() => setTab('work')}>仕事{todo > 0 && <i>{todo}</i>}</button>
      </div>
      <div class="gb-main" data-tab={tab}>
        <Chat d={d} send={send} />
        <section class="gb-work" aria-label="仕事" tabIndex={0}><Tasks d={d} send={send} /></section>
      </div>
    </div>
  );
}

function Close({ d, send }: { d: Day; send: (a: Action) => void }) {
  const [s, setS] = useState<Sheet>({ cStart: '09:00', cEnd: '18:00', hStart: '09:00', hEnd: '18:00', brk: '60', report: -1 });
  const [err, setErr] = useState('');
  const f = (k: keyof Sheet, label: string) => <label><span>{label}</span><input type="time" value={String(s[k])} onInput={(e) => setS({ ...s, [k]: e.currentTarget.value })} /></label>;
  return (
    <div class="gb-page gb-close">
      <h2>退勤の前に: 勤怠と日報</h2>
      <p>業務の開始は <b>{clock(d.clockIn)}</b>、終了は <b>{clock(d.clockOut)}</b>。昼休みは{d.flags.nolunch ? '取らずに作業しました' : ' 1 時間取りました'}。</p>
      <p class="gb-small">SES では、勤怠を 2 か所に出すことがよくあります。客先向けは 15 分単位（開始は切り上げ、終了は切り捨て）、自社は 1 分単位、というきまりの現場です。</p>
      <div class="gb-sheet">
        <fieldset><legend>客先向けの作業報告書（15 分単位）</legend>{f('cStart', '開始')}{f('cEnd', '終了')}</fieldset>
        <fieldset><legend>自社の勤怠（1 分単位）</legend>{f('hStart', '開始')}{f('hEnd', '終了')}</fieldset>
        <fieldset><legend>休憩</legend><label><span>時間</span><select value={s.brk} onChange={(e) => setS({ ...s, brk: e.currentTarget.value })}><option value="0">0 分</option><option value="45">45 分</option><option value="60">60 分</option></select></label></fieldset>
      </div>
      <fieldset class="gb-q"><legend>日報に書くこと</legend>{order(d.seed, 'report', REPORTS.length).map((i) => <label key={i}><input type="radio" name="gb-report" value={i} checked={s.report === i} onChange={() => setS({ ...s, report: i })} /><span>{REPORTS[i].label}</span></label>)}</fieldset>
      <button type="button" class="gb-primary gb-big" onClick={() => (s.report < 0 ? setErr('日報を選んでください') : send({ k: 'sheet', sheet: s }))}>提出して退勤する</button>
      <p role="status">{err}</p>
    </div>
  );
}

function ResultView({ d, r, onNext }: { d: Day; r: Result; onNext: () => void }) {
  const [copied, setCopied] = useState('');
  const text = `Genba（げんば）${PROJECTS[d.project].name}・${d.month} か月目\n「${r.title}」${r.score} 点 / Lv.${r.lvTo} / 退勤 ${clock(d.clockOut)}\n${import.meta.env.VITE_SITE_URL}`;
  const copy = () => navigator.clipboard?.writeText(text).then(() => setCopied('コピーしました'), () => setCopied('コピーできませんでした'));
  return (
    <div class="gb-page gb-result">
      <p class="gb-small">{d.month} か月目・退勤 {clock(d.clockOut)}</p>
      <h2>{r.title}</h2>
      <p>{r.comment}</p>
      <p class="gb-score"><b>{r.score}</b> 点</p>
      <div class="gb-meters"><Meter name="仕事" v={r.tasks} /><Meter name="行動" v={r.behave} /><Meter name="余力" v={r.body} /><Meter name="勤怠" v={r.sheet} /></div>
      <p class="gb-lv">経験値 +{r.xp}　{r.lvTo > r.lvFrom ? <b>レベルアップ！ Lv.{r.lvFrom} → Lv.{r.lvTo}</b> : <>Lv.{r.lvTo}</>}{gradeOf(r.lvTo) > gradeOf(r.lvFrom) && <strong>「{GRADE_NAME[gradeOf(r.lvTo)]}」になりました。来月から、任される仕事が深くなります。</strong>}</p>
      <section>
        <h3>行動のふりかえり</h3>
        <ul class="gb-marks">{d.marks.map((m, i) => <li key={i} data-g={m.g}><b>{m.g === 2 ? '◎ 適切' : m.g === 1 ? '○ 悪くない' : '△ 見直したい'}<small>{AXES[m.axis].name}</small></b><span>{m.label}</span><p>{m.why}</p></li>)}</ul>
      </section>
      <section>
        <h3>仕事の答え合わせ</h3>
        {d.tasks.map((s) => {
          const t = taskById(s.id);
          return (
            <details key={s.id} class="gb-spec">
              <summary>{t.title}　{s.status === 'done' ? `${s.score} 点` : '未完了'}</summary>
              {t.explain.map((x) => <p key={x}>{x}</p>)}
              {t.type === 'review' && <ul>{t.issues.map((x) => <li key={x.why}>{x.lines[0] + 1} 行目: {x.why}</li>)}</ul>}
              {t.type === 'log' && <ul>{t.questions.slice(0, s.grade).map((q) => <li key={q.q}>{q.q} → {q.options[q.answer]}。{q.why}</li>)}</ul>}
              {t.type === 'estimate' && <ul>{t.items.map((x) => <li key={x.label}>{x.need ? '必要' : '不要'}: {x.label}。{x.why}</li>)}</ul>}
              <p class="gb-small">AI の答えの落とし穴: {t.ai.check}</p>
            </details>
          );
        })}
      </section>
      {r.sheetWrong.length > 0 && <section><h3>勤怠の直し</h3><ul>{r.sheetWrong.map((x) => <li key={x}>{x}</li>)}</ul></section>}
      {d.sheet && <p class="gb-small">日報: {REPORTS[d.sheet.report]?.why}</p>}
      <div class="gb-row"><button type="button" class="gb-primary gb-big" onClick={onNext}>月末へ（給与明細）</button><button type="button" onClick={copy}>結果をコピー</button><span role="status">{copied}</span></div>
    </div>
  );
}

function Month({ c, r, onGo, onExit }: { c: Career; r: Result; onGo: (c: Career) => void; onExit: () => void }) {
  const [state, setState] = useState<{ c: Career; text: string } | null>(null);
  const now = state?.c ?? c;
  const s = r.slip;
  const known = c.knowsTanka || c.company !== 'table';
  const pct = Math.round(((s.base + s.over) / s.tanka) * 100);
  const first = c.history[0];
  const pick = (m: Move) => {
    const x = doMove(c, m.id);
    setState({ c: x.career, text: x.text });
  };
  const need = LV_XP - (now.xp % LV_XP);
  return (
    <div class="gb-page gb-month">
      <h2>{c.month - 1} か月目の月末</h2>
      <section aria-labelledby="gb-slip-h">
        <h3 id="gb-slip-h">給与明細</h3>
        <dl class="gb-slip">
          <div><dt>{c.company === 'free' ? '売上（手数料を引いたあと）' : '基本給'}</dt><dd>{yen(s.base)}</dd></div>
          <div><dt>残業{s.overNote && <small>{s.overNote}</small>}</dt><dd>{yen(s.over)}</dd></div>
          <div><dt>{c.company === 'free' ? '税金・保険・年金の積み立て' : '税金・社会保険など'}</dt><dd>−{yen(s.deduct)}</dd></div>
          <div class="is-sum"><dt>手取り</dt><dd>{yen(s.take)}</dd></div>
          <div><dt>家賃・食費など</dt><dd>−{yen(s.living)}</dd></div>
          <div class="is-sum"><dt>貯金の残高</dt><dd>{yen(c.savings)}</dd></div>
        </dl>
        <div class="gb-tanka">
          <p>客先が払う、あなたの単価: <b>{known ? yen(s.tanka) : '？？？'}</b></p>
          {known
            ? <><span class="gb-bar" role="img" aria-label={`単価のうち給与は ${pct}%`}><i style={{ width: `${pct}%` }} /></span><p class="gb-small">給与は単価の {pct}%。差の {yen(s.gap)} は、{c.company === 'free' ? '仲介会社の手数料です。' : '会社負担の社会保険、待機や有給の備え、営業・管理の費用、会社の利益などに使われます。'}</p></>
            : <p class="gb-small">いまの会社では、自分の単価は知らされません。</p>}
        </div>
      </section>
      {r.news.length > 0 && <section class="gb-news"><h3>契約と評価</h3>{r.news.map((x) => <p key={x}>{x}</p>)}</section>}
      {r.year && first && <section class="gb-news"><h3>この 1 年</h3><p>単価は {known ? `${yen(first.tanka)} → ${yen(c.tanka)}` : '？？？'}。給与は {yen(first.salary)} → {yen(s.base)}。Lv.{careerLv(c)} まで来ました。平均 {Math.round(c.history.slice(-12).reduce((a, h) => a + h.score, 0) / 12)} 点。</p></section>}
      <section>
        <h3>いまのあなた</h3>
        <p>Lv.{careerLv(now)}（{GRADE_NAME[careerGrade(now)]}）・次のレベルまで {need}・{COMPANIES[now.company].short}・{PROJECTS[now.project].name}</p>
        <SkillBars skills={now.skills} project={now.project} />
        <ul class="gb-axes">{AXIS_ORDER.map((a) => <li key={a}><b>{AXES[a].name}</b>{now.axes[a][1] ? `${Math.round((now.axes[a][0] / now.axes[a][1]) * 100)}%` : '―'}<small>{AXES[a].desc}</small></li>)}</ul>
      </section>
      {!state ? (
        <section>
          <h3>来月までに、1 つだけ動ける</h3>
          <ul class="gb-choices gb-moves">{movesOf(c).map((m) => <li key={m.id}><button type="button" data-move={m.id} disabled={!!m.disabled} onClick={() => pick(m)}><b>{m.label}</b><small>{m.disabled ?? m.desc}</small></button></li>)}</ul>
        </section>
      ) : (
        <section class="gb-news" role="status">
          <p>{state.text}</p>
          <div class="gb-row"><button type="button" class="gb-primary gb-big" onClick={() => onGo(state.c)}>{state.c.month} か月目へ出勤する</button><button type="button" onClick={onExit}>今日はここまで</button></div>
        </section>
      )}
    </div>
  );
}

/** はじめはストーリー。「1 日をじっくり」はメニューから */
function Root({ onExit }: { onExit: () => void }) {
  const [long, setLong] = useState(false);
  return long ? <Game onExit={onExit} /> : <StoryGame onExit={onExit} onLong={() => setLong(true)} />;
}

function Game({ onExit }: { onExit: () => void }) {
  const saved = useMemo(() => loadSave(), []);
  const [screen, setScreen] = useState<Screen>('setup');
  const [career, setCareer] = useState<Career | null>(null);
  const [day, setDay] = useState<Day | null>(null);
  const [last, setLast] = useState<{ d: Day; r: Result } | null>(null);
  const [settings, setS] = useState<Settings>(() => loadSettings());
  const can3D = useMemo(has3D, []);
  const flat = settings.flat || !can3D;
  const [toast, setToast] = useState('');
  const dayRef = useRef<Day | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const setSettings = (s: Settings) => {
    setS(s);
    saveSettings(s);
    setSound(s.sound);
  };
  useEffect(() => {
    setSound(settings.sound);
    return () => ambience(null);
  }, []);
  // 場面に合わせた環境音
  const amb = (screen === 'day' || screen === 'after') && day ? (day.scene === 'train' || day.scene === 'platform' ? 'train' : day.phase === 'work' ? (day.style === 'office' ? 'office' : 'room') : null) : null;
  useEffect(() => ambience(settings.sound ? amb : null), [amb, settings.sound]);
  useEffect(() => {
    top.current?.scrollTo(0, 0);
    (top.current?.querySelector('.gb-page h2') as HTMLElement | null)?.setAttribute('tabindex', '-1');
    (top.current?.querySelector('.gb-page h2') as HTMLElement | null)?.focus({ preventScroll: true });
  }, [screen, day?.phase === 'close']);
  useEffect(() => setToast(''), [screen, day?.phase]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const begin = (c: Career, d: Day) => {
    dayRef.current = d;
    setCareer(c);
    setDay(d);
    setScreen('day');
    saveGame({ v: 1, career: c, day: d });
  };
  const start = (c: Career) => begin(c, dayOf(c, (Math.random() * 2 ** 32) >>> 0));

  const send = useCallback((a: Action) => {
    const prev = dayRef.current;
    if (!prev || !career) return;
    const d = act(prev, a);
    if (d === prev) return;
    dayRef.current = d;
    setDay(d);
    if (d.msgs.length > prev.msgs.length && d.msgs.slice(prev.msgs.length).some((m) => m.who !== 'me')) ping();
    if (d.scene === 'teiji' && prev.scene !== 'teiji') chime();
    if (d.tasks.filter((t) => t.status === 'done').length > prev.tasks.filter((t) => t.status === 'done').length) done();
    if (a.k !== 'tick') {
      const diff = ([['体力', 'hp'], ['気力', 'mp'], ['客先の信頼', 'client'], ['自社の評価', 'home']] as const).map(([n, k]) => [n, Math.round(d[k]) - Math.round(prev[k])] as const).filter(([, v]) => Math.abs(v) >= 2);
      const min = Math.round(d.t - prev.t);
      if (diff.length || min >= 5) setToast([min >= 5 && prev.phase === 'work' ? `${min} 分経過` : '', ...diff.map(([n, v]) => `${n} ${v > 0 ? '+' : '−'}${Math.abs(v)}`)].filter(Boolean).join('　'));
    }
    if (d.phase === 'done') {
      const x = settle(career, d);
      const rec = loadRecords();
      const better = x.result.score > rec.best;
      saveRecords({ ...rec, days: rec.days + 1, best: better ? x.result.score : rec.best, bestTitle: better ? x.result.title : rec.bestTitle, maxLv: Math.max(rec.maxLv, x.result.lvTo), maxMonth: Math.max(rec.maxMonth, d.month) });
      setCareer(x.career);
      setLast({ d, r: x.result });
      setScreen(flat ? 'result' : 'after');
      saveGame({ v: 1, career: x.career, day: null });
      return;
    }
    if (a.k !== 'tick' || Math.floor(d.t) % 5 === 0) saveGame({ v: 1, career, day: d });
  }, [career, flat]);

  // 時計。場面が開いているとき・ページが裏にあるときは止まる
  useEffect(() => {
    if (screen !== 'day' || settings.pace === 'calm') return;
    const id = setInterval(() => {
      const d = dayRef.current;
      if (d && d.phase === 'work' && !d.scene && !document.hidden) send({ k: 'tick', m: settings.pace === 'busy' ? 2 : 1 });
    }, 1000);
    return () => clearInterval(id);
  }, [screen, settings.pace, send]);

  // 自動テストのときだけ、状態を読む窓口を出す
  useEffect(() => {
    if (navigator.webdriver) (window as unknown as { __genba: unknown }).__genba = { day: () => dayRef.current, sheet: () => rightSheet(dayRef.current!) };
  }, []);

  return (
    <div class="gb-root-in" ref={top}>
      {screen === 'setup' && (
        <>
          <Setup saved={saved} onExit={onExit} onStart={(p, j) => start(newCareer(p, j))} onResume={() => (saved!.day ? begin(saved!.career, saved!.day) : start(saved!.career))} />
          <fieldset class="gb-pick gb-pace">
            <legend>時計の進み方</legend>
            <div>{PACES.map((p) => <label key={p.id} class="gb-card"><input type="radio" name="gb-pace" checked={settings.pace === p.id} onChange={() => setSettings({ ...settings, pace: p.id })} /><b>{p.name}</b><span>{p.desc}</span></label>)}</div>
          </fieldset>
          <p class="gb-pace">{can3D
            ? <label class="gb-check"><input type="checkbox" checked={settings.flat} onChange={(e) => setSettings({ ...settings, flat: e.currentTarget.checked })} /> 3D を使わずに、文字と絵だけで遊ぶ（画面酔いしやすい人・動きが重いとき）</label>
            : 'このブラウザでは 3D（WebGL 2）を使えないため、文字と絵だけの画面で遊べます。'}</p>
        </>
      )}
      {!flat && (screen === 'day' || screen === 'after') && day && (
        <World3D
          key={`${day.seed}-${day.month}`} d={day} send={send} after={screen === 'after'} onAfter={() => setScreen('result')} onExit={onExit}
          talkable={day.scene && <Scene d={day} send={send} flat={false} />}
          pc={day.phase === 'close' ? <Close d={day} send={send} /> : <Work d={day} send={send} settings={settings} setSettings={setSettings} onExit={onExit} />}
          hud={day.phase === 'work' && <div class="gb-meters gb-hud-m"><Meter name="体力" v={day.hp} /><Meter name="気力" v={day.mp} /><Meter name="客先" v={day.client} /><Meter name="自社" v={day.home} /></div>}
        />
      )}
      {flat && screen === 'day' && day && (day.phase === 'close' ? <Close d={day} send={send} /> : (
        <>
          {day.phase === 'work' && <Work d={day} send={send} settings={settings} setSettings={setSettings} onExit={onExit} />}
          {day.scene && <Scene d={day} send={send} flat />}
        </>
      ))}
      {screen === 'result' && last && <ResultView d={last.d} r={last.r} onNext={() => setScreen('month')} />}
      {screen === 'month' && last && career && <Month key={career.month} c={career} r={last.r} onExit={() => onExit()} onGo={start} />}
      <p class="gb-toast" role="status" data-on={!!toast || undefined}>{toast}</p>
    </div>
  );
}

export function mountGame(onExit: () => void): { dispose: () => void } {
  const el = document.createElement('div');
  el.className = 'gb-root';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'ゲーム');
  document.body.append(el);
  document.documentElement.classList.add('gb-lock');
  render(<Root onExit={onExit} />, el);
  return {
    dispose: () => {
      render(null, el);
      el.remove();
      document.documentElement.classList.remove('gb-lock');
    },
  };
}
