import { useState } from 'preact/hooks';
import type { Actions } from '../app.tsx';
import { FREE_GROUP_LIMIT, canCreateGroup } from '../lib/plan.ts';
import { CURRENCIES, formatMoney } from '../lib/money.ts';
import { createGroup } from '../lib/group.ts';
import { settlementPlan } from '../lib/settle.ts';
import { demoGroup } from '../lib/demo.ts';
import type { Group } from '../lib/types.ts';
import { routeToSearch } from '../route.ts';
import { AdSlot } from './AdSlot.tsx';
import { Avatar } from './ui.tsx';

const TEMPLATES = ['旅行', '飲み会', '同居・家計', 'サークル'];

export function Home({ groups, pro, actions }: { groups: Group[]; pro: boolean; actions: Actions }) {
  const [creating, setCreating] = useState(groups.length === 0);
  const canCreate = canCreateGroup(groups.length, pro);

  const startCreate = () => {
    if (!canCreate) actions.openPro('groups');
    else setCreating(true);
  };

  return (
    <div class="home">
      {groups.length > 0 && (
        <section class="section" aria-labelledby="groups-h">
          <div class="section-head">
            <h2 id="groups-h">あなたのグループ</h2>
            {!pro && (
              <span class="meter" aria-label={`無料版 ${groups.length} / ${FREE_GROUP_LIMIT} グループ`}>
                無料版 {groups.length}/{FREE_GROUP_LIMIT}
              </span>
            )}
          </div>
          <ul class="group-list">
            {groups.map((g) => (
              <GroupCard key={g.id} g={g} actions={actions} />
            ))}
          </ul>
        </section>
      )}

      {creating ? (
        <NewGroupForm
          first={groups.length === 0}
          onCancel={groups.length ? () => setCreating(false) : undefined}
          onCreate={(g) => {
            if (actions.addGroup(g)) {
              setCreating(false);
              actions.toast(`「${g.name}」を作りました`);
              actions.nav({ view: 'group', groupId: g.id, tab: 'records' });
            }
          }}
          onDemo={() => {
            const g = demoGroup();
            if (actions.addGroup(g)) actions.nav({ view: 'group', groupId: g.id, tab: 'settle' });
          }}
        />
      ) : (
        <button type="button" class="btn primary block" onClick={startCreate}>
          ＋ 新しいグループを作る
        </button>
      )}

      {!pro && (
        <aside class="pro-teaser" aria-labelledby="pro-h">
          <p class="pro-badge">Pro・準備中</p>
          <h2 id="pro-h">グループ無制限と CSV 出力</h2>
          <p>無料版はグループ 3 つまで。Pro 版ではグループ数の上限がなくなり、明細を CSV で書き出せます。</p>
          <button type="button" class="btn ghost small" onClick={() => actions.openPro('teaser')}>
            くわしく・事前登録
          </button>
        </aside>
      )}

      <p class="privacy-note">
        <span aria-hidden="true">🔒 </span>記録はこの端末のブラウザにだけ保存され、サーバーには送られません。
      </p>
      <AdSlot />
    </div>
  );
}

function GroupCard({ g, actions }: { g: Group; actions: Actions }) {
  const plan = settlementPlan(g);
  const href = location.pathname + routeToSearch({ view: 'group', groupId: g.id, tab: 'records' });
  const done = g.expenses.length > 0 && plan.transfers.length === 0;
  return (
    <li>
      <a
        class="group-card"
        href={href}
        onClick={(e) => {
          e.preventDefault();
          actions.nav({ view: 'group', groupId: g.id, tab: 'records' });
        }}
      >
        <span class="gc-main">
          <span class="gc-name">{g.name}</span>
          <span class="gc-meta">
            {g.members.length}人・{g.expenses.length}件・合計 {formatMoney(plan.total, g.base)}
          </span>
        </span>
        <span class={`gc-status ${done ? 'ok' : plan.transfers.length ? 'todo' : ''}`}>
          {g.expenses.length === 0 ? '記録なし' : done ? '精算済み' : `未精算 ${plan.transfers.length}件`}
        </span>
        <span class="gc-avatars" aria-hidden="true">
          {g.members.slice(0, 5).map((m) => (
            <Avatar key={m.id} name={m.name} size={24} />
          ))}
        </span>
      </a>
    </li>
  );
}

function NewGroupForm({
  first,
  onCreate,
  onCancel,
  onDemo,
}: {
  first: boolean;
  onCreate: (g: Group) => void;
  onCancel?: () => void;
  onDemo: () => void;
}) {
  const [name, setName] = useState('');
  const [members, setMembers] = useState<string[]>(['', '']);
  const [base, setBase] = useState('JPY');
  const [error, setError] = useState('');

  const submit = (e: Event) => {
    e.preventDefault();
    const names = members.map((m) => m.trim()).filter(Boolean);
    if (!name.trim()) return setError('グループ名を入れてください');
    if (names.length < 2) return setError('メンバーを 2 人以上入れてください');
    if (new Set(names).size !== names.length) return setError('同じ名前のメンバーがいます。区別できる名前にしてください');
    setError('');
    onCreate(createGroup(name, names, base));
  };

  return (
    <section class="card new-group" aria-labelledby="new-h">
      <h2 id="new-h">{first ? 'まずはグループを作りましょう' : '新しいグループ'}</h2>
      <form onSubmit={submit} noValidate>
        <div class="field">
          <label for="ng-name">グループ名</label>
          <input id="ng-name" value={name} maxLength={40} placeholder="例: 箱根旅行、12 月の忘年会" onInput={(e) => setName(e.currentTarget.value)} />
          <div class="chips" role="group" aria-label="グループ名の例">
            {TEMPLATES.map((t) => (
              <button type="button" class="chip" key={t} onClick={() => setName(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <fieldset class="field">
          <legend>メンバー</legend>
          <ol class="member-inputs">
            {members.map((m, i) => (
              <li key={i}>
                <input
                  aria-label={`メンバー ${i + 1} の名前`}
                  value={m}
                  maxLength={20}
                  placeholder={i === 0 ? '例: じぶん' : `例: ${['あおい', 'けん', 'みさき', 'りょう'][i % 4]}`}
                  onInput={(e) => {
                    const v = e.currentTarget.value;
                    setMembers((ms) => ms.map((x, j) => (j === i ? v : x)));
                  }}
                />
                {members.length > 2 && (
                  <button type="button" class="icon-btn" aria-label={`メンバー ${i + 1} を削除`} onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))}>
                    ×
                  </button>
                )}
              </li>
            ))}
          </ol>
          <button type="button" class="btn ghost small" onClick={() => setMembers((ms) => [...ms, ''])} disabled={members.length >= 30}>
            ＋ メンバーを追加
          </button>
        </fieldset>
        <div class="field">
          <label for="ng-base">精算する通貨</label>
          <select id="ng-base" value={base} onChange={(e) => setBase(e.currentTarget.value)}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}（{c.code}）
              </option>
            ))}
          </select>
          <p class="hint">旅行先の通貨は、作ったあとに「設定」で換算レートと一緒に追加できます。</p>
        </div>
        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
        <div class="actions">
          <button type="submit" class="btn primary">
            グループを作る
          </button>
          {onCancel && (
            <button type="button" class="btn ghost" onClick={onCancel}>
              やめる
            </button>
          )}
        </div>
        {first && (
          <p class="demo-link">
            <button type="button" class="link-btn" onClick={onDemo}>
              サンプル（台湾旅行）で試してみる
            </button>
          </p>
        )}
      </form>
    </section>
  );
}
