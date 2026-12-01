import { useEffect, useMemo, useState } from 'preact/hooks';
import { parseRoster } from '../lib/roster.ts';
import { makeTeams, parseAvoid, parseNameList, teamLabel, teamsBySize, type TeamResult } from '../lib/teams.ts';
import { summarizeNames } from '../lib/record.ts';
import { blip, fanfare } from '../lib/sound.ts';
import { RosterEditor } from './Roster.tsx';
import { Check, NumField, ResultBar, Segmented, type ToolProps } from './ui.tsx';

export function Team(p: ToolProps) {
  const t = p.st.team;
  const set = (v: Partial<typeof t>) => p.update('team', v);
  const parsed = useMemo(() => parseRoster(p.st.roster), [p.st.roster]);
  const n = parsed.members.length;
  const k = t.mode === 'count' ? t.count : teamsBySize(n, t.size);
  const [res, setRes] = useState<TeamResult | null>(null);
  const [anim, setAnim] = useState(0);

  const run = () => {
    if (!n) {
      p.toast('名簿に名前を入れてください');
      return;
    }
    const leaders = parseNameList(t.leaders);
    const avoid = parseAvoid(t.avoid);
    const r = makeTeams(parsed.members, { teamCount: k, balanceGroup: t.balanceGroup && parsed.hasGroup, balanceLevel: t.balanceLevel && parsed.hasLevel, leaders, avoid });
    setRes(r);
    setAnim((a) => a + 1);
    if (r.error) {
      blip();
      return;
    }
    fanfare();
    const conds = [
      t.balanceGroup && parsed.hasGroup ? 'グループ均等' : '',
      t.balanceLevel && parsed.hasLevel ? '経験均等' : '',
      leaders.length ? `リーダー ${leaders.length} 人` : '',
      avoid.length ? `別チームの指定 ${avoid.length} 組` : '',
    ].filter(Boolean);
    void p.record({
      tool: 'team',
      method: `${n} 人を ${r.teams.length} チームに分ける${conds.length ? `（${conds.join('・')}）` : ''}`,
      input: summarizeNames(parsed.members.map((m) => m.name)),
      items: parsed.members.map((m) => `${m.name}\t${m.group}\t${m.level}`),
      result: r.teams.map((tm, i) => `${teamLabel(i)}: ${tm.map((m) => m.name).join('、')}`),
    });
  };
  useEffect(() => {
    p.bindPrimary(run);
    return () => p.bindPrimary(null);
  });

  const leaderSet = new Set(res?.leaders ?? []);
  const text = res && !res.error ? res.teams.map((tm, i) => `${teamLabel(i)}（${tm.length} 人）: ${tm.map((m) => m.name).join('、')}`).join('\n') : '';
  const groups = [...new Set(parsed.members.map((m) => m.group).filter(Boolean))];

  return (
    <div class="tool-layout">
      <div class="tool-settings card">
        <RosterEditor text={p.st.roster} onChange={p.setRoster} toast={p.toast} columns="列は「名前, グループ（男女など）, 経験（○ や 1〜5）」。2 列目以降は任意です。" />
        <Segmented
          name="t-mode"
          legend="分け方"
          value={t.mode}
          options={[
            ['count', 'チーム数で'],
            ['size', '1 チームの人数で'],
          ]}
          onChange={(v) => set({ mode: v })}
        />
        {t.mode === 'count' ? (
          <NumField id="t-count" label="チーム数" value={t.count} min={1} max={100} suffix="チーム" onChange={(v) => set({ count: v })} hint={n ? `1 チーム ${Math.floor(n / Math.max(1, t.count))}〜${Math.ceil(n / Math.max(1, t.count))} 人` : undefined} />
        ) : (
          <NumField id="t-size" label="1 チームの人数（目安）" value={t.size} min={1} max={100} suffix="人" onChange={(v) => set({ size: v })} hint={n ? `${k} チームになります` : undefined} />
        )}
        <Check
          id="t-bg"
          label="グループ（男女など）を均等に"
          checked={t.balanceGroup}
          onChange={(v) => set({ balanceGroup: v })}
          hint={parsed.hasGroup ? `グループ: ${groups.join('・')}` : '名簿の 2 列目にグループを入れると使えます'}
        />
        <Check id="t-bl" label="経験者・レベルを均等に" checked={t.balanceLevel} onChange={(v) => set({ balanceLevel: v })} hint={parsed.hasLevel ? '3 列目の ○ や数字の合計をそろえます' : '名簿の 3 列目に ○ や 1〜5 を入れると使えます'} />
        <div class="field">
          <label for="t-leaders">リーダー（各チームに 1 人ずつ。任意）</label>
          <input id="t-leaders" type="text" value={t.leaders} placeholder="例: 佐藤、田中" onInput={(e) => set({ leaders: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label for="t-avoid">一緒にしたくない組み合わせ（任意）</label>
          <textarea id="t-avoid" rows={3} value={t.avoid} placeholder={'佐藤-鈴木\n高橋,伊藤,渡辺'} onInput={(e) => set({ avoid: (e.currentTarget as HTMLTextAreaElement).value })} aria-describedby="t-avoid-h" />
          <p class="hint" id="t-avoid-h">
            1 行に 1 組。3 人以上を並べると、全員が別々のチームになります。
          </p>
        </div>
      </div>

      <section class="stage card" aria-labelledby="stage-team-h">
        <h2 class="card-h" id="stage-team-h">
          チーム分け
        </h2>
        <p class="stage-meta">
          {n} 人 → {k} チーム
        </p>
        <div class="stage-actions">
          <button type="button" class="btn btn-primary btn-lg" onClick={run}>
            {res && !res.error ? 'もう一度分ける' : 'チームに分ける'}
          </button>
        </div>
        <p class="key-hint">スペースキーでも分けられます</p>
        <div aria-live="polite">
          {res?.error && (
            <p class="error" role="alert">
              {res.error}
            </p>
          )}
          {res && res.unknown.length > 0 && <p class="warn">名簿にない名前がありました: {res.unknown.join('、')}</p>}
          {res && res.violations.length > 0 && (
            <p class="warn">
              守れなかった組み合わせ: {res.violations.map(([a, b]) => `${a}-${b}`).join('、')}（チーム数を増やすと守れることがあります）
            </p>
          )}
        </div>
        {res && !res.error && (
          <>
            <div class="teams" key={anim} data-testid="teams">
              {res.teams.map((tm, i) => {
                const lv = tm.reduce((s, m) => s + m.level, 0);
                const gc = groups.map((g) => [g, tm.filter((m) => m.group === g).length] as const).filter(([, c]) => c > 0);
                return (
                  <section class="team" key={i} style={{ '--i': i }} aria-labelledby={`team-${i}-h`}>
                    <h3 id={`team-${i}-h`}>
                      {teamLabel(i)} <span class="team-n">{tm.length} 人</span>
                    </h3>
                    <ul>
                      {tm.map((m) => (
                        <li key={m.name}>
                          {leaderSet.has(m.name) && (
                            <span class="leader" title="リーダー" aria-label="リーダー">
                              ★
                            </span>
                          )}
                          {m.name}
                          {m.group && <span class="tag">{m.group}</span>}
                          {m.level > 0 && <span class="tag tag-lv">{m.level === 1 ? '経験' : `Lv${m.level}`}</span>}
                        </li>
                      ))}
                    </ul>
                    {(gc.length > 0 || (parsed.hasLevel && lv > 0)) && (
                      <p class="team-sum">
                        {gc.map(([g, c]) => `${g} ${c}`).join('・')}
                        {parsed.hasLevel ? `${gc.length ? '・' : ''}経験 ${lv}` : ''}
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
            <ResultBar text={text} toast={p.toast} rec={p.lastRec} openRecord={p.openRecord} />
          </>
        )}
      </section>
    </div>
  );
}
