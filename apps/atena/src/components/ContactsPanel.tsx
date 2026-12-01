import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ZIP_MESSAGE, checkContacts, checkZip, groupsOf, honorificWarnings, matches, normalizeZip, sortByKana } from '../lib/contacts.ts';
import { HONORIFICS, emptyContact, type Contact, type Honorific } from '../lib/types.ts';
import { Select, Text } from './fields.tsx';

const HON_OPTIONS = HONORIFICS.map((h) => ({ value: h, label: h || '（なし）' }));

export type ContactsProps = {
  contacts: Contact[];
  /** 変更（key が同じ変更が続くときは「元に戻す」をまとめる） */
  update: (next: Contact[], key?: string) => void;
  editId: string | null;
  setEditId: (id: string | null) => void;
  onImport: () => void;
  onExport: (kind: 'json' | 'csv') => void;
  onSample: () => void;
  onClear: () => void;
  sort: 'none' | 'kana';
  setSort: (s: 'none' | 'kana') => void;
  hint?: string;
  searchRef?: { current: HTMLInputElement | null };
};

export function ContactsPanel(p: ContactsProps) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const editor = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => groupsOf(p.contacts), [p.contacts]);
  const shown = useMemo(() => {
    const list = p.contacts.filter((c) => matches(c, q) && (!group || c.group.trim() === group));
    return p.sort === 'kana' ? sortByKana(list) : list;
  }, [p.contacts, q, group, p.sort]);
  const issues = useMemo(() => checkContacts(p.contacts.filter((c) => c.selected)), [p.contacts]);
  const issueIds = new Set(issues.map((i) => i.id));
  const selectedCount = p.contacts.filter((c) => c.selected).length;
  const editing = p.contacts.find((c) => c.id === p.editId) ?? null;
  // 狭い画面では編集欄が一覧の上に出るので、選んだら編集欄まで動かす
  useEffect(() => {
    if (!p.editId || !editor.current || window.innerWidth > 960) return;
    const r = editor.current.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.5) editor.current.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [p.editId]);

  const patch = (id: string, v: Partial<Contact>, key?: string) => p.update(p.contacts.map((c) => (c.id === id ? { ...c, ...v } : c)), key ? `${id}:${key}` : undefined);
  const setSel = (ids: Set<string>, on: boolean) => p.update(p.contacts.map((c) => (ids.has(c.id) ? { ...c, selected: on } : c)));
  const add = () => {
    const c = emptyContact({ group });
    p.update([...p.contacts, c]);
    p.setEditId(c.id);
    requestAnimationFrame(() => editor.current?.querySelector('input')?.focus());
  };
  const remove = (id: string) => {
    p.update(p.contacts.filter((c) => c.id !== id));
    p.setEditId(null);
  };

  return (
    <div class="contacts">
      <div class="toolbar" role="toolbar" aria-label="住所録の操作">
        <button type="button" class="btn primary" onClick={add} aria-keyshortcuts="n">
          ＋ 宛先を追加
        </button>
        <button type="button" class="btn" onClick={p.onImport} data-testid="open-import">
          取り込み（CSV・Excel・JSON）
        </button>
        <button type="button" class="btn" onClick={() => p.onExport('csv')} disabled={!p.contacts.length}>
          CSV（Excel 用）で書き出し
        </button>
        <button type="button" class="btn" onClick={() => p.onExport('json')} disabled={!p.contacts.length}>
          JSON で控えを保存
        </button>
        {!p.contacts.length && (
          <button type="button" class="btn ghost" onClick={p.onSample}>
            例を入れる
          </button>
        )}
        {p.contacts.length > 0 && (
          <button type="button" class="btn ghost danger" onClick={p.onClear}>
            すべて消す
          </button>
        )}
      </div>
      {p.hint && <div class="notice">{p.hint}</div>}

      <div class="filters">
        <div class="field">
          <label for="q">検索</label>
          <input id="q" type="search" value={q} placeholder="名前・住所・会社など" ref={p.searchRef} aria-keyshortcuts="/" onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label for="grp">グループ</label>
          <select id="grp" value={group} onChange={(e) => setGroup((e.target as HTMLSelectElement).value)}>
            <option value="">すべて</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="sort">並び順</label>
          <select id="sort" value={p.sort} onChange={(e) => p.setSort((e.target as HTMLSelectElement).value as 'none' | 'kana')}>
            <option value="none">登録した順</option>
            <option value="kana">ふりがな順</option>
          </select>
        </div>
        <div class="sel-actions">
          <button type="button" class="btn sm" onClick={() => setSel(new Set(shown.map((c) => c.id)), true)} disabled={!shown.length}>
            表示中を全部選ぶ
          </button>
          <button type="button" class="btn sm" onClick={() => setSel(new Set(shown.map((c) => c.id)), false)} disabled={!shown.length}>
            表示中の選択を外す
          </button>
        </div>
      </div>
      <p class="count" aria-live="polite" data-testid="contact-count">
        {p.contacts.length} 件（印刷する宛先 {selectedCount} 件{shown.length !== p.contacts.length ? `・表示中 ${shown.length} 件` : ''}）
      </p>

      <div class="contacts-body">
        <div class="list-wrap">
          {p.contacts.length === 0 ? (
            <div class="empty-state">
              <p>
                <b>住所録はまだ空です。</b>
              </p>
              <p>「＋ 宛先を追加」で 1 件ずつ入れるか、「取り込み」で CSV（Excel で保存したもの）を読み込んでください。まず試すなら「例を入れる」。</p>
            </div>
          ) : (
            <table class="list" data-testid="contact-list">
              <caption class="sr-only">住所録</caption>
              <thead>
                <tr>
                  <th scope="col">印刷</th>
                  <th scope="col">宛名</th>
                  <th scope="col">郵便番号・住所</th>
                  <th scope="col">グループ</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const label = c.name || c.company || '（名前なし）';
                  // 宛名のボタンの読み上げは「表示の文字＋を編集」
                  return (
                    <tr key={c.id} class={`${c.id === p.editId ? 'editing' : ''}${c.selected ? '' : ' off'}`}>
                      <td class="c-sel">
                        <input type="checkbox" checked={c.selected} aria-label={`${label} を印刷する`} onChange={(e) => patch(c.id, { selected: (e.target as HTMLInputElement).checked })} />
                      </td>
                      <td class="c-name">
                        <button type="button" class="linkish" onClick={() => p.setEditId(c.id)}>
                          {c.company && <span class="co">{[c.company, c.dept].filter(Boolean).join(' ')}</span>}
                          <span class="nm">
                            {c.name || (c.company ? '' : '（名前なし）')} {c.honorific}
                          </span>
                          {c.joint.length > 0 && <span class="jt">連名: {c.joint.map((j) => `${j.name} ${j.honorific}`).join('・')}</span>}
                          <span class="sr-only"> を編集</span>
                        </button>
                        {issueIds.has(c.id) && (
                          <span class="warn-badge" title="確認が必要です">
                            要確認
                          </span>
                        )}
                      </td>
                      <td class="c-addr">
                        <span class="zip">{c.zip ? `〒${c.zip}` : ''}</span> {c.addr1} {c.addr2}
                      </td>
                      <td class="c-grp">{c.group}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {issues.length > 0 && (
            <details class="issues" data-testid="issues">
              <summary>印刷する宛先のうち {issues.length} 件に確認が必要です</summary>
              <ul>
                {issues.map((i) => (
                  <li key={i.id}>
                    <button type="button" class="linkish" onClick={() => p.setEditId(i.id)}>
                      {i.label}
                    </button>
                    : {i.messages.join('／')}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div class="editor" ref={editor} aria-live="off">
          {editing ? (
            <Editor key={editing.id} c={editing} groups={groups} patch={(v, k) => patch(editing.id, v, k)} remove={() => remove(editing.id)} close={() => p.setEditId(null)} />
          ) : (
            <div class="editor-empty">
              <p>一覧の宛名を押すと、ここで編集できます。</p>
              <p class="hint">入力した内容はこの端末のブラウザにだけ保存し、外部には送信しません。</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Editor({ c, groups, patch, remove, close }: { c: Contact; groups: string[]; patch: (v: Partial<Contact>, key?: string) => void; remove: () => void; close: () => void }) {
  const z = checkZip(c.zip);
  const warns = honorificWarnings(c);
  const setJoint = (i: number, v: Partial<{ name: string; honorific: Honorific }>, key?: string) => patch({ joint: c.joint.map((j, k) => (k === i ? { ...j, ...v } : j)) }, key);
  return (
    <section class="edit-card" aria-labelledby="edit-h">
      <div class="edit-head">
        <h2 id="edit-h">宛先の編集</h2>
        <button type="button" class="btn sm ghost" onClick={close}>
          閉じる
        </button>
      </div>
      <div class="form-grid">
        <Text label="氏名（姓と名のあいだに空白）" value={c.name} onInput={(v) => patch({ name: v }, 'name')} placeholder="山田 太郎" testid="edit-name" />
        <Text label="ふりがな" value={c.kana} onInput={(v) => patch({ kana: v }, 'kana')} placeholder="やまだ たろう" />
        <Select label="敬称" value={c.honorific} options={HON_OPTIONS} onChange={(v) => patch({ honorific: v })} testid="edit-honorific" />
        <Text label="会社名・団体名" value={c.company} onInput={(v) => patch({ company: v }, 'company')} />
        <Text label="部署" value={c.dept} onInput={(v) => patch({ dept: v }, 'dept')} />
        <Text label="役職" value={c.title} onInput={(v) => patch({ title: v }, 'title')} placeholder="部長" />
        <Text
          label="郵便番号"
          value={c.zip}
          onInput={(v) => patch({ zip: v }, 'zip')}
          onBlur={() => c.zip !== normalizeZip(c.zip) && checkZip(c.zip) === 'ok' && patch({ zip: normalizeZip(c.zip) }, 'zip')}
          placeholder="100-0001"
          inputMode="numeric"
          error={z === 'short' || z === 'invalid' ? ZIP_MESSAGE[z] : undefined}
          testid="edit-zip"
        />
        <Text label="住所 1（都道府県から番地まで）" value={c.addr1} onInput={(v) => patch({ addr1: v }, 'addr1')} placeholder="東京都千代田区一番町12-3" wide testid="edit-addr1" />
        <Text label="住所 2（建物名・部屋番号）" value={c.addr2} onInput={(v) => patch({ addr2: v }, 'addr2')} placeholder="一番町ハイツ301" wide />
        <Text label="グループ" value={c.group} onInput={(v) => patch({ group: v }, 'group')} placeholder="親戚・友人・取引先など" list="group-list" />
        <datalist id="group-list">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <Text label="メモ（印刷しません）" value={c.note} onInput={(v) => patch({ note: v }, 'note')} />
      </div>
      {z === 'ok' && c.zip !== normalizeZip(c.zip) && (
        <p class="hint">
          郵便番号は印刷のときに「{normalizeZip(c.zip)}」の形にそろえます。
        </p>
      )}
      <fieldset class="joint">
        <legend>連名（同じ姓なら名だけ）</legend>
        {c.joint.map((j, i) => (
          <div class="joint-row" key={i}>
            <Text label={`連名 ${i + 1}`} value={j.name} onInput={(v) => setJoint(i, { name: v }, `j${i}`)} placeholder="花子" />
            <Select label={`連名 ${i + 1} の敬称`} value={j.honorific} options={HON_OPTIONS} onChange={(v) => setJoint(i, { honorific: v })} />
            <button type="button" class="btn sm ghost" onClick={() => patch({ joint: c.joint.filter((_, k) => k !== i) })} aria-label={`連名 ${i + 1} を削除`}>
              削除
            </button>
          </div>
        ))}
        <button type="button" class="btn sm" onClick={() => patch({ joint: [...c.joint, { name: '', honorific: c.honorific === '御中' ? '様' : c.honorific }] })}>
          ＋ 連名を追加
        </button>
      </fieldset>
      {warns.length > 0 && (
        <ul class="warns" aria-label="敬称の注意">
          {warns.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <div class="edit-actions">
        <label class="check inline">
          <input type="checkbox" checked={c.selected} onChange={(e) => patch({ selected: (e.target as HTMLInputElement).checked })} /> 印刷する
        </label>
        <button type="button" class="btn danger" onClick={remove}>
          この宛先を削除
        </button>
      </div>
    </section>
  );
}
