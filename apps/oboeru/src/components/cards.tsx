import { useEffect, useMemo, useState } from 'preact/hooks';
import { dupKey, findDuplicates, importText, splitTags, toCsv, type Imported } from '../core/csv.ts';
import { intervalLabel, labelMd } from '../core/date.ts';
import { plain } from '../core/markup.ts';
import { LEVEL_LABEL, isNew, level, newSrs } from '../core/srs.ts';
import { uid } from '../core/store.ts';
import type { Card } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { Modal, Rich, Section, download, readTextFile, shrinkImage } from './ui.tsx';

type Draft = { front: string; back: string; note: string; tags: string; img?: string };
const emptyDraft = (): Draft => ({ front: '', back: '', note: '', tags: '' });

function CardForm(props: { draft: Draft; setDraft: (d: Draft) => void; idp: string; dup?: boolean; onSubmit: () => void; submitLabel: string; extra?: preact.ComponentChildren }) {
  const { draft, setDraft, idp } = props;
  const [err, setErr] = useState('');
  const set = (k: keyof Draft) => (e: Event) => setDraft({ ...draft, [k]: (e.currentTarget as HTMLInputElement).value });
  const ctrlEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      props.onSubmit();
    }
  };
  return (
    <form
      class="card-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
    >
      <div class="field">
        <label for={`${idp}-front`}>表（問題）</label>
        <textarea id={`${idp}-front`} rows={2} value={draft.front} onInput={set('front')} onKeyDown={ctrlEnter} placeholder="例: apple ／ 日本の首都は{{東京}}" data-testid={`${idp}-front`} aria-describedby={props.dup ? `${idp}-dup` : undefined} />
        {props.dup && (
          <p class="warn small" id={`${idp}-dup`} role="status">
            ⚠ 同じ表のカードがこのデッキにあります（重複）
          </p>
        )}
      </div>
      <div class="field">
        <label for={`${idp}-back`}>裏（答え）</label>
        <textarea id={`${idp}-back`} rows={2} value={draft.back} onInput={set('back')} onKeyDown={ctrlEnter} placeholder="例: りんご（穴埋めのカードは空でも OK）" data-testid={`${idp}-back`} />
      </div>
      <details class="more-fields" open={!!(draft.note || draft.tags || draft.img)}>
        <summary>メモ・タグ・画像</summary>
        <div class="field">
          <label for={`${idp}-note`}>メモ（答えのあとに出る）</label>
          <textarea id={`${idp}-note`} rows={2} value={draft.note} onInput={set('note')} onKeyDown={ctrlEnter} />
        </div>
        <div class="field">
          <label for={`${idp}-tags`}>タグ（空白で区切る）</label>
          <input id={`${idp}-tags`} type="text" value={draft.tags} onInput={set('tags')} placeholder="例: 中1 動詞" />
        </div>
        <div class="field">
          <label for={`${idp}-img`}>画像（表に出す。端末の中で縮小して保存）</label>
          <input
            id={`${idp}-img`}
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const el = e.currentTarget as HTMLInputElement;
              const f = el.files?.[0];
              if (!f) return;
              try {
                setErr('');
                setDraft({ ...draft, img: await shrinkImage(f) });
              } catch {
                setErr('画像を読めませんでした');
              }
            }}
          />
          {err && <p class="error small">{err}</p>}
          {draft.img && (
            <div class="img-prev">
              <img src={draft.img} alt="選んだ画像" />
              <button type="button" class="btn small ghost" onClick={() => setDraft({ ...draft, img: undefined })}>
                画像を外す
              </button>
            </div>
          )}
        </div>
      </details>
      <p class="muted small">
        書き方: 漢字《かんじ》でふりがな、{'{{ }}'} で穴埋め、x^2・H_2O で上つき・下つき。<kbd>Ctrl</kbd>+<kbd>Enter</kbd> で{props.submitLabel}。
      </p>
      {(draft.front.trim() || draft.back.trim()) && (
        <div class="form-preview" aria-label="表示の確認">
          <span class="muted small">表示: </span>
          <Rich text={draft.front} /> → <Rich text={draft.back} />
        </div>
      )}
      <div class="row-btns">
        <button type="submit" class="btn primary" disabled={!draft.front.trim()} data-testid={`${idp}-submit`}>
          {props.submitLabel}
        </button>
        {props.extra}
      </div>
    </form>
  );
}

function ImportBox(props: { deckId: string; open: boolean }) {
  const { data, update, toast } = useApp();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<(Imported & { dup: boolean; on: boolean })[] | null>(null);
  const [err, setErr] = useState('');
  const existing = useMemo(() => new Set(data.cards.filter((c) => c.deck === props.deckId).map((c) => dupKey(c.front))), [data.cards, props.deckId]);

  const preview = (t: string) => {
    const list = importText(t);
    if (!list.length) {
      setErr('カードにできる行がありませんでした。1 列目に表、2 列目に裏を入れてください。');
      setRows(null);
      return;
    }
    setErr('');
    const seen = new Set<string>();
    setRows(
      list.map((r) => {
        const k = dupKey(r.front);
        const dup = existing.has(k) || seen.has(k);
        seen.add(k);
        return { ...r, dup, on: !dup && !!r.front };
      }),
    );
  };

  const take = () => {
    if (!rows) return;
    const now = Date.now();
    const pick = rows.filter((r) => r.on);
    const cards: Card[] = pick.map((r, i) => ({ id: uid(), deck: props.deckId, front: r.front, back: r.back, note: r.note, tags: r.tags, created: now + i, srs: newSrs(), seen: 0, ok: 0 }));
    update((d) => ({ ...d, cards: [...d.cards, ...cards] }));
    toast(`${cards.length} 枚を取り込みました${rows.length - pick.length ? `（${rows.length - pick.length} 枚は外しました）` : ''}`);
    setRows(null);
    setText('');
  };

  return (
    <details class="import" id="import" open={props.open}>
      <summary>まとめて登録（Excel・スプレッドシートから貼り付け / CSV・TSV）</summary>
      <p class="muted small">1 列目が表、2 列目が裏、3 列目がメモ、4 列目がタグ。1 行目に「表・裏」などの見出しがあれば名前で読みます。セルの中の改行もそのまま取り込みます。</p>
      <div class="field">
        <label for="import-text">貼り付け</label>
        <textarea id="import-text" rows={5} value={text} onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)} placeholder={'apple\tりんご\nbook\t本'} data-testid="import-text" />
      </div>
      <div class="row-btns">
        <button type="button" class="btn" disabled={!text.trim()} onClick={() => preview(text)} data-testid="import-preview">
          確かめる
        </button>
        <label class="btn file-btn">
          CSV・TSV ファイルを選ぶ
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
            class="sr-only"
            data-testid="import-file"
            onChange={async (e) => {
              const el = e.currentTarget as HTMLInputElement;
              const f = el.files?.[0];
              if (!f) return;
              const t = await readTextFile(f);
              setText(t);
              preview(t);
              el.value = '';
            }}
          />
        </label>
      </div>
      {err && (
        <p class="error" role="alert">
          {err}
        </p>
      )}
      {rows && (
        <div class="import-preview">
          <p role="status" data-testid="import-summary">
            {rows.length} 行を読みました。取り込む: <b>{rows.filter((r) => r.on).length}</b> 枚{rows.some((r) => r.dup) ? `（重複 ${rows.filter((r) => r.dup).length} 枚は外しています）` : ''}
          </p>
          <div class="table-wrap" role="region" aria-label="取り込む前の確認" tabIndex={0}>
            <table class="tbl">
              <thead>
                <tr>
                  <th scope="col">取り込む</th>
                  <th scope="col">表</th>
                  <th scope="col">裏</th>
                  <th scope="col">メモ</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 300).map((r, i) => (
                  <tr key={i} class={r.dup ? 'dup' : ''}>
                    <td>
                      <input type="checkbox" checked={r.on} aria-label={`${plain(r.front)} を取り込む`} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, on: (e.currentTarget as HTMLInputElement).checked } : x)))} />
                      {r.dup && <span class="pill warn-pill">重複</span>}
                    </td>
                    <td class="pre">{r.front}</td>
                    <td class="pre">{r.back}</td>
                    <td class="pre small">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 300 && <p class="muted small">最初の 300 行だけ表示しています（取り込みは全部）。</p>}
          <div class="row-btns">
            <button type="button" class="btn primary" onClick={take} disabled={!rows.some((r) => r.on)} data-testid="import-go">
              {rows.filter((r) => r.on).length} 枚を取り込む
            </button>
            <button type="button" class="btn ghost" onClick={() => setRows(null)}>
              やめる
            </button>
          </div>
        </div>
      )}
    </details>
  );
}

export function Cards() {
  const ctx = useApp();
  const { data, update, toast, go, today } = ctx;
  const deckId = data.decks.some((d) => d.id === ctx.deck) ? ctx.deck : (data.decks[0]?.id ?? '');
  const deck = data.decks.find((d) => d.id === deckId);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Card | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(emptyDraft);
  const [showDup, setShowDup] = useState(false);
  const [rename, setRename] = useState(false);
  const [newName, setNewName] = useState('');
  const [limit, setLimit] = useState(100);

  useEffect(() => {
    if (ctx.section) requestAnimationFrame(() => document.getElementById(ctx.section)?.scrollIntoView({ block: 'start' }));
  }, []);

  const own = data.cards.filter((c) => c.deck === deckId);
  const keys = useMemo(() => new Set(own.map((c) => dupKey(c.front))), [own]);
  const dupNow = !!draft.front.trim() && keys.has(dupKey(draft.front));
  const groups = useMemo(() => findDuplicates(own), [own]);
  const ql = q.trim().toLowerCase();
  const list = ql ? own.filter((c) => `${plain(c.front)}\n${plain(c.back)}\n${c.note}\n${c.tags.join(' ')}`.toLowerCase().includes(ql)) : own;

  if (!deck) {
    return (
      <div class="stack">
        <Section id="cards-empty" title="カード">
          <p>デッキがまだありません。ホームでデッキを作るか、サンプルを追加してください。</p>
          <button
            type="button"
            class="btn primary"
            onClick={() => {
              const id = uid('d');
              update((d) => ({ ...d, decks: [...d.decks, { id, name: 'わたしのデッキ', created: Date.now() }] }));
              ctx.setDeck(id);
            }}
            data-testid="make-first-deck"
          >
            ＋ デッキを作る
          </button>
        </Section>
      </div>
    );
  }

  const add = () => {
    if (!draft.front.trim()) return;
    const c: Card = { id: uid(), deck: deckId, front: draft.front.trim(), back: draft.back.trim(), note: draft.note.trim(), tags: splitTags(draft.tags), ...(draft.img ? { img: draft.img } : {}), created: Date.now(), srs: newSrs(), seen: 0, ok: 0 };
    update((d) => ({ ...d, cards: [...d.cards, c] }));
    toast(`カードを追加しました（${own.length + 1} 枚目）`);
    setDraft({ ...emptyDraft(), tags: draft.tags });
    requestAnimationFrame(() => (document.getElementById('add-front') as HTMLTextAreaElement | null)?.focus());
  };

  const remove = (ids: string[]) => {
    const before = data.cards;
    update((d) => ({ ...d, cards: d.cards.filter((c) => !ids.includes(c.id)) }));
    toast(`${ids.length} 枚を削除しました`, { label: '元に戻す', run: () => update((d) => ({ ...d, cards: before })) });
  };

  const exportCsv = () => {
    const rows = own.map((c) => ({ front: c.front, back: c.back, note: c.note, tags: c.tags, deck: deck.name, due: c.srs.due, interval: c.srs.interval }));
    download(`${deck.name.replace(/[\\/:*?"<>|]/g, '_')}.csv`, toCsv(rows), 'text/csv');
  };

  return (
    <div class="stack">
      <section class="card deck-bar" aria-label="デッキの選択">
        <div class="field grow">
          <label for="cards-deck">デッキ</label>
          <select id="cards-deck" value={deckId} onChange={(e) => ctx.setDeck((e.currentTarget as HTMLSelectElement).value)}>
            {data.decks.map((d) => (
              <option value={d.id} key={d.id}>
                {d.name}（{data.cards.filter((c) => c.deck === d.id).length}）
              </option>
            ))}
          </select>
        </div>
        <div class="row-btns">
          <button type="button" class="btn primary" disabled={!own.length} onClick={() => go('study', { study: { deck: deckId } })}>
            学習
          </button>
          <button type="button" class="btn" onClick={() => go('print', { deck: deckId })} disabled={!own.length}>
            🖨 印刷
          </button>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              setNewName(deck.name);
              setRename(true);
            }}
          >
            名前・削除
          </button>
        </div>
      </section>

      <Section id="add" title="カードを追加">
        <CardForm draft={draft} setDraft={setDraft} idp="add" dup={dupNow} onSubmit={add} submitLabel="追加" />
      </Section>

      <section class="card" aria-label="まとめて登録">
        <ImportBox deckId={deckId} open={ctx.section === 'import'} />
      </section>

      <Section
        id="list"
        title={`カード一覧（${own.length} 枚）`}
        actions={
          <div class="row-btns">
            <button type="button" class="btn small" onClick={exportCsv} disabled={!own.length} data-testid="export-csv">
              CSV を書き出す
            </button>
            <button type="button" class="btn small" onClick={() => setShowDup(!showDup)} aria-expanded={showDup} data-testid="dup-check">
              重複チェック{groups.length ? `（${groups.length}）` : ''}
            </button>
          </div>
        }
      >
        {showDup && (
          <div class="dup-box" data-testid="dup-box">
            {groups.length === 0 ? (
              <p>同じ表のカードはありません。</p>
            ) : (
              <>
                <p>同じ表のカードが {groups.length} 組あります。あとから作ったほうを消せます。</p>
                <ul>
                  {groups.map((g) => (
                    <li key={g[0].id}>
                      <Rich text={g[0].front} />（{g.length} 枚）
                    </li>
                  ))}
                </ul>
                <button type="button" class="btn" onClick={() => remove(groups.flatMap((g) => g.slice().sort((a, b) => a.created - b.created).slice(1).map((c) => c.id)))} data-testid="dup-remove">
                  重複をまとめて削除（最初の 1 枚を残す）
                </button>
              </>
            )}
          </div>
        )}
        <div class="field">
          <label for="card-search">さがす</label>
          <input id="card-search" type="search" value={q} onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)} placeholder="表・裏・メモ・タグ" />
        </div>
        {list.length === 0 ? (
          <p class="muted">{own.length ? '見つかりませんでした。' : 'まだカードがありません。上で追加するか、まとめて登録しましょう。'}</p>
        ) : (
          <ul class="card-list" data-testid="card-list">
            {list.slice(0, limit).map((c) => (
              <li key={c.id} class="card-item">
                <button
                  type="button"
                  class="card-item-btn"
                  onClick={() => {
                    setEdit(c);
                    setEditDraft({ front: c.front, back: c.back, note: c.note, tags: c.tags.join(' '), img: c.img });
                  }}
                >
                  <span class="sr-only">編集: </span>
                  <span class="ci-front">
                    {c.img && <span aria-hidden="true">🖼 </span>}
                    <Rich text={c.front} cloze="show" />
                  </span>
                  <span class="ci-back">
                    <Rich text={c.back} />
                  </span>
                  <span class="ci-meta">
                    <span class={`lv lv-${level(c.srs)}`}>{LEVEL_LABEL[level(c.srs)]}</span>
                    {!isNew(c.srs) && c.srs.due && <span class="muted">{c.srs.due <= today ? '今日' : `${labelMd(c.srs.due)}・${intervalLabel(c.srs.interval)}間隔`}</span>}
                    {c.tags.map((t) => (
                      <span class="tag" key={t}>
                        #{t}
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {list.length > limit && (
          <button type="button" class="btn ghost" onClick={() => setLimit(limit + 200)}>
            もっと見る（あと {list.length - limit} 枚）
          </button>
        )}
      </Section>

      {edit && (
        <Modal title="カードを編集" onClose={() => setEdit(null)} wide>
          <CardForm
            draft={editDraft}
            setDraft={setEditDraft}
            idp="edit"
            submitLabel="保存"
            onSubmit={() => {
              update((d) => ({ ...d, cards: d.cards.map((c) => (c.id === edit.id ? { ...c, front: editDraft.front.trim(), back: editDraft.back.trim(), note: editDraft.note.trim(), tags: splitTags(editDraft.tags), img: editDraft.img } : c)) }));
              setEdit(null);
              toast('保存しました');
            }}
            extra={
              <>
                <button
                  type="button"
                  class="btn ghost"
                  onClick={() => {
                    update((d) => ({ ...d, cards: d.cards.map((c) => (c.id === edit.id ? { ...c, srs: newSrs(), seen: 0, ok: 0 } : c)) }));
                    setEdit(null);
                    toast('学習の記録をリセットして、新しいカードに戻しました');
                  }}
                >
                  覚え直す（新しいカードに）
                </button>
                <button
                  type="button"
                  class="btn danger"
                  onClick={() => {
                    remove([edit.id]);
                    setEdit(null);
                  }}
                >
                  削除
                </button>
              </>
            }
          />
        </Modal>
      )}

      {rename && (
        <Modal title="デッキの名前・削除" onClose={() => setRename(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = newName.trim();
              if (!n) return;
              update((d) => ({ ...d, decks: d.decks.map((x) => (x.id === deckId ? { ...x, name: n.slice(0, 80) } : x)) }));
              setRename(false);
            }}
          >
            <div class="field">
              <label for="deck-name">デッキの名前</label>
              <input id="deck-name" type="text" value={newName} maxLength={80} onInput={(e) => setNewName((e.currentTarget as HTMLInputElement).value)} />
            </div>
            <div class="row-btns">
              <button type="submit" class="btn primary">
                名前を保存
              </button>
              <button
                type="button"
                class="btn danger"
                onClick={() => {
                  if (!confirm(`デッキ「${deck.name}」と、その中のカード ${own.length} 枚を削除します。よろしいですか？`)) return;
                  const before = data;
                  update((d) => ({ ...d, decks: d.decks.filter((x) => x.id !== deckId), cards: d.cards.filter((c) => c.deck !== deckId) }));
                  setRename(false);
                  ctx.setDeck('');
                  toast(`デッキ「${deck.name}」を削除しました`, { label: '元に戻す', run: () => update(() => before) });
                }}
              >
                デッキを削除
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
