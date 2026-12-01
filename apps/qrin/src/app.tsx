import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { Batch } from './components/Batch.tsx';
import { DesignPanel, type Section } from './components/DesignPanel.tsx';
import { KindForm } from './components/Forms.tsx';
import { History } from './components/History.tsx';
import { Preview } from './components/Preview.tsx';
import { Read } from './components/Read.tsx';
import { Dialog, useToast } from './components/ui.tsx';
import { parseContent } from './lib/parse.ts';
import { buildPayload, EMPTY_FORMS, KINDS, summarize, type Forms, type Kind } from './lib/payload.ts';
import { DEFAULT_DESIGN, type Design } from './lib/render.ts';
import {
  addHistory,
  fixDesign,
  loadDraft,
  loadHistory,
  loadSettings,
  loadTemplates,
  saveDraft,
  saveHistory,
  saveSettings,
  saveTemplates,
  type HistoryItem,
  type Settings,
  type Template,
  type Theme,
} from './lib/storage.ts';
import { ALL_PAGES, TOP } from './site.ts';

type Mode = 'create' | 'read' | 'batch' | 'history';
const MODES: { id: Mode; label: string; key: string }[] = [
  { id: 'create', label: '作る', key: '1' },
  { id: 'read', label: '読み取る', key: '2' },
  { id: 'batch', label: 'まとめて作る', key: '3' },
  { id: 'history', label: '履歴', key: '4' },
];

const KIND_ICON: Record<Kind, string> = { url: '🔗', text: '📝', wifi: '📶', vcard: '👤', sns: '💬', email: '✉️', tel: '📞', sms: '💭', geo: '📍', event: '📅' };

function mergeForms(saved: Partial<Forms> | undefined): Forms {
  const out = { ...EMPTY_FORMS } as Forms;
  if (saved) for (const k of Object.keys(EMPTY_FORMS) as Kind[]) out[k] = { ...EMPTY_FORMS[k], ...(saved[k] ?? {}) } as never;
  return out;
}

export function App({ pageId }: { pageId: string }) {
  const page = ALL_PAGES.find((p) => p.id === pageId) ?? TOP;
  const init = page.init;
  const draft = useMemo(() => loadDraft(), []);
  const [mode, setMode] = useState<Mode>(init.mode);
  const [kind, setKind] = useState<Kind>(init.kind ?? draft?.kind ?? 'url');
  const [forms, setForms] = useState<Forms>(() => {
    const f = mergeForms(draft?.forms);
    if (init.sns) f.sns = { ...f.sns, service: init.sns };
    return f;
  });
  const [design, setDesign] = useState<Design>(() => fixDesign(draft?.design ?? DEFAULT_DESIGN));
  const [open, setOpen] = useState<Section | null>(init.open === 'logo' ? 'logo' : init.open === 'frame' ? 'frame' : 'color');
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [history, setHistoryState] = useState<HistoryItem[]>(() => loadHistory());
  const [templates, setTemplatesState] = useState<Template[]>(() => loadTemplates());
  const [help, setHelp] = useState(false);
  const toast = useToast();
  const saveFn = useRef<(() => void) | null>(null);
  const copyFn = useRef<(() => void) | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const payload = buildPayload(kind, forms);

  // 入力途中の内容を保存（再読み込みしても消えない）
  const latest = useRef({ kind, forms, design });
  latest.current = { kind, forms, design };
  useEffect(() => {
    const t = window.setTimeout(() => saveDraft({ kind, forms, design }), 300);
    return () => clearTimeout(t);
  }, [kind, forms, design]);
  // タブを閉じる・再読み込みする直前にも保存
  useEffect(() => {
    const flush = () => saveDraft(latest.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  // テーマ
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
    saveSettings(settings);
  }, [settings]);

  const setHistory = (h: HistoryItem[]) => {
    setHistoryState(h);
    saveHistory(h);
  };
  const setTemplates = (t: Template[]) => {
    setTemplatesState(t);
    saveTemplates(t);
  };

  const setForm = <K extends Kind>(k: K, patch: Partial<Forms[K]>) => setForms((f) => ({ ...f, [k]: { ...f[k], ...patch } }));
  const setD = (patch: Partial<Design>) => setDesign((d) => ({ ...d, ...patch }));

  const onExported = () => {
    if (!settings.historyOn || !payload) return;
    setHistory(addHistory(history, { kind, form: forms[kind], payload, summary: summarize(kind, forms, payload), design }));
  };

  const openHistory = (h: HistoryItem) => {
    setKind(h.kind);
    setForms((f) => ({ ...f, [h.kind]: { ...EMPTY_FORMS[h.kind], ...(h.form as object) } }));
    setDesign(fixDesign(h.design));
    setMode('create');
    toast.show('履歴の QR コードを開きました');
  };

  /** 読み取った内容から作成画面へ */
  const useContent = (text: string) => {
    const p = parseContent(text);
    if (p.type === 'url') {
      setKind('url');
      setForm('url', { url: p.url });
    } else if (p.type === 'wifi') {
      setKind('wifi');
      setForm('wifi', { ssid: p.ssid, password: p.password, hidden: p.hidden, auth: p.auth === 'WEP' ? 'WEP' : p.auth === 'nopass' || !p.auth ? 'nopass' : 'WPA' });
    } else if (p.type === 'tel') {
      setKind('tel');
      setForm('tel', { tel: p.tel });
    } else {
      setKind('text');
      setForm('text', { text });
    }
    setMode('create');
    toast.show('読み取った内容を「作る」に入れました');
  };

  // キーボードショートカット
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      const mod = e.ctrlKey || e.metaKey;
      if (e.altKey && !mod && /^Digit[1-4]$/.test(e.code)) {
        e.preventDefault();
        setMode(MODES[Number(e.code.slice(5)) - 1].id);
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (mode === 'create' && saveFn.current) saveFn.current();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'c' && mode === 'create' && copyFn.current) {
        e.preventDefault();
        copyFn.current();
        return;
      }
      if (!typing && !mod && !e.altKey && e.key === '?') {
        e.preventDefault();
        setHelp(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % MODES.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + MODES.length) % MODES.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = MODES.length - 1;
    if (n < 0) return;
    e.preventDefault();
    setMode(MODES[n].id);
    tabRefs.current[n]?.focus();
  };

  const themeNext: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' };
  const themeLabel: Record<Theme, string> = { auto: '自動', light: 'ライト', dark: 'ダーク' };

  return (
    <div class="app">
      <div class="toolbar">
        <div class="tabs" role="tablist" aria-label="機能">
          {MODES.map((m, i) => (
            <button
              key={m.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${m.id}`}
              aria-controls={`panel-${m.id}`}
              aria-selected={mode === m.id}
              tabIndex={mode === m.id ? 0 : -1}
              class={`tab${mode === m.id ? ' on' : ''}`}
              onClick={() => setMode(m.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {m.label}
              {m.id === 'history' && history.length > 0 && <span class="count">{history.length}</span>}
            </button>
          ))}
        </div>
        <div class="tool-btns">
          <button type="button" class="btn small ghost" onClick={() => setSettings({ ...settings, theme: themeNext[settings.theme] })} aria-label={`表示テーマ: ${themeLabel[settings.theme]}（押すと切り替え）`}>
            <span aria-hidden="true">{settings.theme === 'dark' ? '🌙' : settings.theme === 'light' ? '☀️' : '🌓'}</span>
            <span class="tb-label">{themeLabel[settings.theme]}</span>
          </button>
          <button type="button" class="btn small ghost" onClick={() => setHelp(true)} aria-label="キーボードショートカット">
            <span aria-hidden="true">⌨</span>
            <span class="tb-label">ショートカット</span>
          </button>
        </div>
      </div>

      <section id="panel-create" role="tabpanel" aria-labelledby="tab-create" hidden={mode !== 'create'} class="panel create">
        <div class="create-main">
          <div class="kind-box">
            <h2 class="panel-h">種類</h2>
            <div class="kinds" role="radiogroup" aria-label="QR コードの種類">
              {KINDS.map((k) => (
                <button type="button" role="radio" aria-checked={kind === k.id} key={k.id} class={`kind${kind === k.id ? ' on' : ''}`} onClick={() => setKind(k.id)}>
                  <span aria-hidden="true">{KIND_ICON[k.id]}</span>
                  {k.short}
                </button>
              ))}
            </div>
            <h2 class="panel-h">{KINDS.find((k) => k.id === kind)?.label}の内容</h2>
            <KindForm kind={kind} forms={forms} set={setForm} />
            {payload && (
              <details class="payload-box">
                <summary>QR コードに入る文字を見る</summary>
                <pre data-testid="payload">{payload}</pre>
              </details>
            )}
          </div>
          <DesignPanel design={design} set={setD} open={open} setOpen={setOpen} templates={templates} setTemplates={setTemplates} toast={toast.show} />
        </div>
        <aside class="create-side" aria-label="プレビューと保存">
          <Preview
            payload={payload}
            design={design}
            kind={kind}
            onExported={onExported}
            toast={toast.show}
            exportOpen={init.open === 'export'}
            registerSave={(fn) => (saveFn.current = fn)}
            registerCopy={(fn) => (copyFn.current = fn)}
          />
          <AdSlot />
        </aside>
      </section>

      <section id="panel-read" role="tabpanel" aria-labelledby="tab-read" hidden={mode !== 'read'} class="panel">
        <Read active={mode === 'read'} toast={toast.show} onUse={useContent} />
        <AdSlot />
      </section>

      <section id="panel-batch" role="tabpanel" aria-labelledby="tab-batch" hidden={mode !== 'batch'} class="panel">
        <Batch
          design={design}
          toast={toast.show}
          goDesign={() => {
            setMode('create');
            setOpen('color');
            setTimeout(() => document.getElementById('design-color')?.scrollIntoView({ block: 'start' }), 50);
          }}
        />
      </section>

      <section id="panel-history" role="tabpanel" aria-labelledby="tab-history" hidden={mode !== 'history'} class="panel">
        <History items={history} setItems={setHistory} onOpen={openHistory} enabled={settings.historyOn} setEnabled={(historyOn) => setSettings({ ...settings, historyOn })} />
      </section>

      <Dialog open={help} title="キーボードショートカット" onClose={() => setHelp(false)}>
        <dl class="keys">
          <dt>
            <kbd>Alt</kbd> + <kbd>1</kbd>〜<kbd>4</kbd>
          </dt>
          <dd>作る・読み取る・まとめて作る・履歴 に切り替え</dd>
          <dt>
            <kbd>Ctrl</kbd>（<kbd>⌘</kbd>）+ <kbd>S</kbd>
          </dt>
          <dd>PNG を保存（作る）</dd>
          <dt>
            <kbd>Ctrl</kbd>（<kbd>⌘</kbd>）+ <kbd>Shift</kbd> + <kbd>C</kbd>
          </dt>
          <dd>QR コードの画像をコピー（作る）</dd>
          <dt>
            <kbd>Ctrl</kbd>（<kbd>⌘</kbd>）+ <kbd>V</kbd>
          </dt>
          <dd>貼り付けた画像の QR コードを読み取る（読み取る）</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>タブの移動（タブにフォーカスがあるとき）</dd>
          <dt>
            <kbd>?</kbd>
          </dt>
          <dd>この一覧を開く</dd>
        </dl>
      </Dialog>
      {toast.node}
    </div>
  );
}
