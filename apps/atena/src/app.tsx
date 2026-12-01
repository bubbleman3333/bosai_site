import { createPortal } from 'preact/compat';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { utf8Bom } from './lib/charset.ts';
import { contactsToCsv } from './lib/contacts.ts';
import { record, redo as redoH, undo as undoH, type History } from './lib/history.ts';
import { A4, envelopeById, presetById } from './lib/layout.ts';
import { sampleContacts, sampleSender } from './lib/samples.ts';
import { KEYS, TABS, defaultCard, loadAll, save, type CardData, type EnvSettings, type LabelSettings, type Settings, type Tab } from './lib/store.ts';
import type { Contact, Sender } from './lib/types.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { ContactsPanel } from './components/ContactsPanel.tsx';
import { ImportDialog } from './components/ImportDialog.tsx';
import { CardPanel, EnvelopePanel, LabelPanel, SenderPanel, cardSequence, envelopePages } from './components/OutputPanels.tsx';
import { CardSheet, LabelSheet, TestPage, cardPages, labelPages } from './components/Sheets.tsx';
import type { EnvelopeId } from './lib/layout.ts';

type Data = { contacts: Contact[]; sender: Sender };

/** ランディングの初期設定（例: label:12・envelope:naga3・list:keishou） */
function applyInit(init: string, st: ReturnType<typeof loadAll>): { tab: Tab | null; hint: string } {
  const [tab, arg] = init.split(':');
  if (tab === 'label') {
    if (arg === 'sender') st.label.content = 'from';
    else if (arg && presetById(arg)) {
      const p = presetById(arg)!;
      st.label.preset = arg;
      st.label.layout = { ...p.layout };
      st.label.content = 'to';
      st.label.start = Math.min(st.label.start, p.layout.cols * p.layout.rows);
    }
    return { tab: 'label', hint: '' };
  }
  if (tab === 'envelope') {
    if (arg === 'tate') st.env.vertical = true;
    else if (arg) st.env.env = arg as EnvelopeId;
    return { tab: 'envelope', hint: '' };
  }
  if (tab === 'card') return { tab: 'card', hint: '' };
  if (tab === 'list') {
    const hint =
      arg === 'import'
        ? '「取り込み（CSV・Excel・JSON）」から CSV を選ぶか、Excel の表を貼り付けてください。列の対応は見出しから自動で推定します。'
        : arg === 'keishou'
          ? '敬称は宛先ごとに「敬称」で選びます。会社・部署だけの宛先は自動で「御中」になり、御中と氏名の重ねづけなどは「要確認」でお知らせします。'
          : arg === 'rengo'
            ? '宛先を開いて「＋ 連名を追加」で家族の名前を入れます。同じ姓なら名だけで、印刷では名の頭と敬称の位置をそろえます。'
            : '';
    return { tab: 'list', hint };
  }
  return { tab: null, hint: '' };
}

const stamp = () => {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};

function download(name: string, data: string | Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** ロゴを端末の中で縮小（長い辺 600px の PNG）。SVG は小さければそのまま */
async function readLogo(f: File): Promise<string> {
  if (f.size > 8 * 1024 * 1024) throw new Error('画像が大きすぎます（8MB まで）');
  const dataUrl = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error('読めませんでした'));
    r.readAsDataURL(f);
  });
  if (f.type === 'image/svg+xml' && f.size < 150 * 1024) return dataUrl;
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = () => rej(new Error('画像として読めませんでした'));
    img.src = dataUrl;
  });
  const scale = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

export function App({ page, init }: { page: string; init: string }) {
  const first = useMemo(() => {
    const st = loadAll();
    const r = applyInit(init, st);
    return { st, tab: r.tab ?? (page === 'top' ? (st.contacts.length ? st.settings.tab : 'list') : 'list'), hint: r.hint };
  }, []);
  const [data, setData] = useState<Data>({ contacts: first.st.contacts, sender: first.st.sender });
  const [hist, setHistState] = useState<History<Data>>({ past: [], future: [] });
  // キー操作のハンドラーが古い履歴を見ないように、最新の値を ref にも持つ
  const histRef = useRef(hist);
  const setHist = (f: History<Data> | ((h: History<Data>) => History<Data>)) => {
    histRef.current = typeof f === 'function' ? f(histRef.current) : f;
    setHistState(histRef.current);
  };
  const [label, setLabel] = useState<LabelSettings>(first.st.label);
  const [env, setEnv] = useState<EnvSettings>(first.st.env);
  const [card, setCard] = useState<CardData>(first.st.card);
  const [settings, setSettings] = useState<Settings>(first.st.settings);
  const [tab, setTabState] = useState<Tab>(first.tab);
  const [editId, setEditId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [help, setHelp] = useState(false);
  const [toast, setToast] = useState('');
  const [printTest, setPrintTest] = useState(false);
  const [logoErr, setLogoErr] = useState('');
  const [saveErr, setSaveErr] = useState(false);
  const last = useRef<{ key?: string; at: number }>({ at: 0 });
  const searchRef = useRef<HTMLInputElement>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const say = (m: string) => {
    setToast('');
    requestAnimationFrame(() => setToast(m));
  };

  // 住所録と差出人の変更（元に戻せるように記録。同じ欄の続けての入力は 1 つにまとめる）
  const commit = useCallback((next: Data, key?: string) => {
    const now = Date.now();
    const same = key && last.current.key === key && now - last.current.at < 1500;
    if (!same) setHist((h) => record(h, dataRef.current));
    last.current = { key, at: now };
    dataRef.current = next;
    setData(next);
  }, []);
  const updateContacts = (contacts: Contact[], key?: string) => commit({ ...dataRef.current, contacts }, key);
  const updateSender = (v: Partial<Sender>, key?: string) => commit({ ...dataRef.current, sender: { ...dataRef.current.sender, ...v } }, key ? `sender:${key}` : undefined);
  const undo = () => {
    const r = undoH(histRef.current, dataRef.current);
    if (!r) return say('戻せる操作はありません');
    last.current = { at: 0 };
    setHist(r.h);
    dataRef.current = r.value;
    setData(r.value);
    say('元に戻しました');
  };
  const redo = () => {
    const r = redoH(histRef.current, dataRef.current);
    if (!r) return say('やり直せる操作はありません');
    last.current = { at: 0 };
    setHist(r.h);
    dataRef.current = r.value;
    setData(r.value);
    say('やり直しました');
  };

  // 保存（端末のブラウザにだけ）。描画の直後に同期で保存し、すぐ閉じたり再読み込みしても消えないように
  useLayoutEffect(() => {
    const ok = save(KEYS.contacts, data.contacts) && save(KEYS.sender, data.sender);
    setSaveErr(!ok);
  }, [data]);
  useLayoutEffect(() => void save(KEYS.label, label), [label]);
  useLayoutEffect(() => void save(KEYS.env, env), [env]);
  useLayoutEffect(() => {
    if (!save(KEYS.card, card)) setLogoErr('保存できませんでした（ブラウザの保存容量が足りません）。ロゴを小さな画像にしてください。');
  }, [card]);
  useLayoutEffect(() => void save(KEYS.settings, { ...settings, tab }), [settings, tab]);
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  const setTab = (t: Tab) => {
    setTabState(t);
    requestAnimationFrame(() => document.getElementById(`tab-${t}`)?.focus());
  };

  // 印刷（画面の部品・広告・説明は印刷しない。紙面だけ）
  const print = () => {
    setPrintTest(false);
    requestAnimationFrame(() => window.print());
  };
  const testPrint = () => {
    setPrintTest(true);
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };
  useEffect(() => {
    const after = () => setPrintTest(false);
    window.addEventListener('afterprint', after);
    return () => window.removeEventListener('afterprint', after);
  }, []);

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
      const mod = e.ctrlKey || e.metaKey;
      if (importing) return;
      if (mod && !e.altKey && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && !e.altKey && e.key.toLowerCase() === 'y' && !typing) {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        print();
        return;
      }
      if (e.altKey && /^[1-5]$/.test(e.key)) {
        e.preventDefault();
        setTab(TABS[Number(e.key) - 1].id);
        return;
      }
      if (typing || mod || e.altKey) return;
      if (e.key === '?') {
        e.preventDefault();
        setHelp((h) => !h);
      } else if (e.key === 'Escape') setHelp(false);
      else if (e.key === '/' && tab === 'list') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'n' && tab === 'list') {
        e.preventDefault();
        (document.querySelector('.contacts .btn.primary') as HTMLButtonElement | null)?.click();
      } else if ((e.key === '+' || e.key === '=') && tab !== 'list' && tab !== 'sender') setSettings((s) => ({ ...s, zoom: Math.min(3, s.zoom * 1.25) }));
      else if (e.key === '-' && tab !== 'list' && tab !== 'sender') setSettings((s) => ({ ...s, zoom: Math.max(0.5, s.zoom / 1.25) }));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const exportData = (kind: 'json' | 'csv') => {
    if (kind === 'csv') download(`atena-住所録-${stamp()}.csv`, utf8Bom(contactsToCsv(data.contacts)), 'text/csv');
    else download(`atena-住所録-${stamp()}.json`, JSON.stringify({ app: 'atena', version: 1, exportedAt: new Date().toISOString(), contacts: data.contacts, sender: data.sender }, null, 2), 'application/json');
    say(kind === 'csv' ? 'CSV を保存しました（Excel でそのまま開けます）' : 'JSON の控えを保存しました');
  };

  const zoom = settings.zoom;
  const setZoom = (z: number) => setSettings((s) => ({ ...s, zoom: z }));
  const printBtn = (text = '印刷・PDF 保存') => (
    <button type="button" class="btn primary print-btn" onClick={print} aria-keyshortcuts="Control+P" data-testid="print">
      {text}
    </button>
  );
  const selected = data.contacts.filter((c) => c.selected).length;

  return (
    <div class="tool">
      <div class="topbar">
        <div role="tablist" aria-label="作るもの" class="tabs">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              aria-keyshortcuts={`Alt+${i + 1}`}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const n = (i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length;
                  setTab(TABS[n].id);
                }
              }}
            >
              {t.label}
              {t.id === 'list' && data.contacts.length > 0 && <span class="badge">{selected}</span>}
            </button>
          ))}
        </div>
        <div class="top-actions">
          <button type="button" class="btn sm ghost" onClick={undo} disabled={!hist.past.length} aria-keyshortcuts="Control+Z" title="元に戻す（Ctrl + Z）">
            ↶ 元に戻す
          </button>
          <button type="button" class="btn sm ghost" onClick={redo} disabled={!hist.future.length} aria-keyshortcuts="Control+Y" title="やり直す（Ctrl + Y）">
            ↷ やり直す
          </button>
          <button
            type="button"
            class="btn sm ghost"
            onClick={() => setSettings((s) => ({ ...s, theme: s.theme === 'auto' ? 'dark' : s.theme === 'dark' ? 'light' : 'auto' }))}
            title="画面の色を切りかえる（自動 → ダーク → ライト）。印刷はいつも白い紙"
            data-testid="theme"
          >
            <span aria-hidden="true">{settings.theme === 'auto' ? '◐' : settings.theme === 'dark' ? '●' : '○'}</span>
            画面: {settings.theme === 'auto' ? '自動' : settings.theme === 'dark' ? 'ダーク' : 'ライト'}
          </button>
          <button type="button" class="btn sm ghost" onClick={() => setHelp(true)} aria-keyshortcuts="?">
            ? 操作
          </button>
        </div>
      </div>
      {saveErr && (
        <p class="err" role="alert">
          住所録を端末に保存できませんでした（プライベートモードや保存容量の不足）。閉じる前に「JSON で控えを保存」してください。
        </p>
      )}

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} class="panel">
        {tab === 'list' && (
          <ContactsPanel
            contacts={data.contacts}
            update={updateContacts}
            editId={editId}
            setEditId={setEditId}
            onImport={() => setImporting(true)}
            onExport={exportData}
            onSample={() => {
              const cur = dataRef.current;
              commit({ contacts: sampleContacts(), sender: !cur.sender.name && !cur.sender.addr1 ? sampleSender() : cur.sender });
              say('例の住所録を入れました（架空の宛先です）');
            }}
            onClear={() => {
              if (!confirm(`住所録の ${data.contacts.length} 件をすべて消します。よろしいですか？（「元に戻す」で戻せます）`)) return;
              updateContacts([]);
              setEditId(null);
              say('住所録を消しました。「元に戻す」で戻せます');
            }}
            sort={settings.sort}
            setSort={(sort) => setSettings((s) => ({ ...s, sort }))}
            hint={first.hint}
            searchRef={searchRef}
          />
        )}
        {tab === 'label' && <LabelPanel s={label} set={(v) => setLabel((x) => ({ ...x, ...v }))} contacts={data.contacts} sender={data.sender} zoom={zoom} setZoom={setZoom} printBtn={printBtn} goList={() => setTab('list')} goSender={() => setTab('sender')} />}
        {tab === 'envelope' && <EnvelopePanel e={env} set={(v) => setEnv((x) => ({ ...x, ...v }))} contacts={data.contacts} sender={data.sender} zoom={zoom} setZoom={setZoom} printBtn={printBtn} onTest={testPrint} goList={() => setTab('list')} goSender={() => setTab('sender')} />}
        {tab === 'card' && (
          <CardPanel
            d={card}
            set={(v) => setCard((x) => ({ ...x, ...v }))}
            zoom={zoom}
            setZoom={setZoom}
            printBtn={printBtn}
            logoErr={logoErr}
            onLogo={async (f) => {
              setLogoErr('');
              if (!f) return;
              try {
                const logo = await readLogo(f);
                setCard((x) => ({ ...x, logo }));
              } catch (err) {
                setLogoErr((err as Error).message);
              }
            }}
          />
        )}
        {tab === 'sender' && (
          <SenderPanel
            s={data.sender}
            set={updateSender}
            onSample={() => updateSender(sampleSender())}
            onLabel={() => {
              setLabel((x) => ({ ...x, content: 'from' }));
              setTab('label');
            }}
          />
        )}
      </div>
      <AdSlot />

      <div class="sr-only" role="status" aria-live="polite">
        {toast}
      </div>
      {toast && (
        <div class="toast" aria-hidden="true" onAnimationEnd={() => setToast('')}>
          {toast}
        </div>
      )}
      {importing && (
        <ImportDialog
          hasContacts={data.contacts.length > 0}
          onClose={() => setImporting(false)}
          onDone={(list, mode, note) => {
            updateContacts(mode === 'replace' ? list : [...dataRef.current.contacts, ...list]);
            setImporting(false);
            say(note);
          }}
        />
      )}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      <PrintRoot tab={tab} data={data} label={label} env={env} card={card} test={printTest} />
    </div>
  );
}

/** 印刷する紙面（#print-root に描く。画面では隠し、印刷のときだけ出す） */
function PrintRoot({ tab, data, label, env, card, test }: { tab: Tab; data: Data; label: LabelSettings; env: EnvSettings; card: CardData; test: boolean }) {
  const el = typeof document !== 'undefined' ? document.getElementById('print-root') : null;
  if (!el) return null;
  let size = `${A4.w}mm ${A4.h}mm`;
  let body: preact.ComponentChildren = null;
  if (tab === 'label') {
    const pages = labelPages(data.contacts, data.sender, label);
    body = pages.map((cells, i) => <LabelSheet key={i} cells={cells} s={{ ...label, outline: label.outline }} page={i} />);
  } else if (tab === 'envelope') {
    const e = envelopeById(env.env);
    size = `${e.w}mm ${e.h}mm`;
    body = test ? <TestPage e={env} /> : envelopePages(data.contacts.filter((c) => c.selected), data.sender, env).map((p, i) => <div key={i}>{p.node}</div>);
  } else if (tab === 'card') {
    const pages = cardPages(card);
    body = cardSequence(card, pages.length).map((s, i) => <CardSheet key={i} d={card} side={s.side} page={s.page} filled={pages[s.page]} />);
  } else {
    // 住所録の一覧（控え）
    body = (
      <div class="print-list">
        <h1>住所録（{data.contacts.length} 件）</h1>
        <table>
          <thead>
            <tr>
              <th>宛名</th>
              <th>郵便番号</th>
              <th>住所</th>
              <th>グループ</th>
            </tr>
          </thead>
          <tbody>
            {data.contacts.map((c) => (
              <tr key={c.id}>
                <td>
                  {[c.company, c.dept, c.title, c.name].filter(Boolean).join(' ')} {c.honorific}
                  {c.joint.length ? `（連名: ${c.joint.map((j) => j.name).join('・')}）` : ''}
                </td>
                <td>{c.zip}</td>
                <td>
                  {c.addr1} {c.addr2}
                </td>
                <td>{c.group}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const margin = tab === 'list' || tab === 'sender' ? '12mm' : '0';
  return createPortal(
    <>
      <style id="page-size">{`@page{size:${size};margin:${margin}}`}</style>
      <div class={`print-job job-${tab}`} data-testid="print-job">
        {body}
      </div>
    </>,
    el,
  );
}

function HelpDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
  }, []);
  const rows: [string, string][] = [
    ['Ctrl + Z ／ Ctrl + Y', '元に戻す／やり直す（住所録と差出人）'],
    ['Ctrl + P', '今のタブの紙面を印刷・PDF 保存'],
    ['Alt + 1〜5', '住所録・宛名ラベル・封筒・名刺・差出人のタブへ'],
    ['← →（タブの上で）', 'タブの切りかえ'],
    ['N', '宛先を追加（住所録）'],
    ['/', '検索へ（住所録）'],
    ['+ ／ -', 'プレビューの拡大・縮小'],
    ['?', 'この一覧を開く・閉じる'],
  ];
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div class="modal small" role="dialog" aria-modal="true" aria-labelledby="help-h" ref={ref}>
        <div class="modal-head">
          <h2 id="help-h">キーボード操作</h2>
          <button type="button" class="btn sm ghost" onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>
        <table class="keys">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <th scope="row">
                  <kbd>{k}</kbd>
                </th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="hint">印刷の画面では、倍率を 100%（実際のサイズ）、余白を「なし」にすると位置がずれません。</p>
      </div>
    </div>
  );
}

export const _defaultCard = defaultCard;
