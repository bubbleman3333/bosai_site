import { createPortal } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { EventsPanel } from './components/Events.tsx';
import { Sheet, rangeOf, type SheetCtx } from './components/Sheet.tsx';
import { Check, Choice, Field } from './components/ui.tsx';
import { buildIcs } from './lib/events.ts';
import { isForecastYear } from './lib/holidays.ts';
import { LAYOUTS, PAPER_MM, layoutInfo, pageCss, planPages, sheetSize, type LayoutKind, type Paper } from './lib/layout.ts';
import { DEFAULT_SETTINGS, MAX_YEAR, MIN_YEAR, PHOTO_KEY, SAVED_KEY, STORE_KEY, THEME_KEY, load, loadSaved, sanitize, save, storeSaved, withPreset, type SavedItem, type Settings } from './lib/settings.ts';
import { THEMES } from './lib/themes.ts';
import { warekiYear } from './lib/koyomi.ts';

const MM = 96 / 25.4;
type Tab = 'layout' | 'show' | 'events' | 'design' | 'save';
const TABS: { id: Tab; label: string }[] = [
  { id: 'layout', label: 'レイアウト' },
  { id: 'show', label: '表示' },
  { id: 'events', label: '予定' },
  { id: 'design', label: 'デザイン' },
  { id: 'save', label: '保存' },
];

function readPhoto(): string | null {
  try {
    return localStorage.getItem(PHOTO_KEY);
  } catch {
    return null;
  }
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 画像を端末の中で縮小して JPEG の data URL に（外部には送らない） */
async function shrink(file: File, max = 1400): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * r);
    c.height = Math.round(img.naturalHeight * r);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function App({ preset }: { preset: Partial<Settings> | null }) {
  const [saved0] = useState(() => load());
  const [s, setS] = useState<Settings>(() => saved0 ?? withPreset(structuredClone(DEFAULT_SETTINGS), preset));
  const [presetNote, setPresetNote] = useState(() => !!saved0 && !!preset && Object.keys(preset).length > 0);
  const [tab, setTab] = useState<Tab>('layout');
  const [page, setPage] = useState(0);
  const [photo, setPhoto] = useState<string | null>(() => readPhoto());
  const [msg, setMsg] = useState('');
  const [savedList, setSavedList] = useState<SavedItem[]>(() => loadSaved());
  const [saveName, setSaveName] = useState('');
  const [scheme, setScheme] = useState<string>(() => document.documentElement.dataset.theme ?? 'auto');

  const set = (p: Partial<Settings>) => setS((prev) => sanitize({ ...prev, ...p }));
  const setShow = (p: Partial<Settings['show']>) => setS((prev) => ({ ...prev, show: { ...prev.show, ...p } }));
  const notify = (m: string) => {
    setMsg('');
    requestAnimationFrame(() => setMsg(m));
  };

  // 自動保存
  useEffect(() => {
    const t = setTimeout(() => save(s), 250);
    return () => clearTimeout(t);
  }, [s]);

  const size = sheetSize(s);
  const pages = useMemo(() => planPages({ layout: s.layout, start: { y: s.year, m: s.startMonth }, count: s.count, weekStart: s.weekStart, cover: s.cover, fold: s.fold }), [s]);
  const cur = Math.min(page, pages.length - 1);
  useEffect(() => {
    if (page > pages.length - 1) setPage(Math.max(0, pages.length - 1));
  }, [pages.length]);
  const ctx: SheetCtx = { s, size, photo };

  // 用紙の大きさ（@page）
  useLayoutEffect(() => {
    let el = document.getElementById('koyomi-page') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'koyomi-page';
      document.head.append(el);
    }
    el.textContent = pageCss(size);
  }, [size.w, size.h]);

  // キーボード: ← → でページ、1〜5 でタブ（入力欄の外で）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest('input, select, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowRight' && !t.closest('[role=tablist]')) {
        setPage((p) => Math.min(p + 1, pages.length - 1));
      } else if (e.key === 'ArrowLeft' && !t.closest('[role=tablist]')) {
        setPage((p) => Math.max(0, p - 1));
      } else if (/^[1-5]$/.test(e.key)) {
        setTab(TABS[Number(e.key) - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pages.length]);

  // プレビューの縮小
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / (size.w * MM));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.w, size.h]);

  const changeLayout = (layout: LayoutKind) => {
    const info = layoutInfo(layout);
    const paper = info.papers.includes(s.paper) ? s.paper : info.papers[0];
    set({ layout, paper, orient: info.orient, count: layout === 'week' && s.count > 3 ? 1 : s.count });
    setPage(0);
  };

  const exportIcs = () => {
    const { from, to } = rangeOf(s);
    const n = s.events.filter((e) => e.title.trim()).length;
    if (!n) {
      notify('書き出す予定がありません。「予定」タブで入れてください');
      return;
    }
    download(`koyomi-${s.year}.ics`, buildIcs(s.events, from, to, s.members), 'text/calendar;charset=utf-8');
    notify(`${n} 件の予定を ICS で書き出しました`);
  };

  const cycleScheme = () => {
    const next = scheme === 'auto' ? 'dark' : scheme === 'dark' ? 'light' : 'auto';
    setScheme(next);
    try {
      if (next === 'auto') {
        delete document.documentElement.dataset.theme;
        localStorage.removeItem(THEME_KEY);
      } else {
        document.documentElement.dataset.theme = next;
        localStorage.setItem(THEME_KEY, next);
      }
    } catch {
      /* 保存できなくても切り替える */
    }
  };

  const onPhoto = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = await shrink(f);
      setPhoto(data);
      set({ cover: true });
      try {
        localStorage.setItem(PHOTO_KEY, data);
        notify('表紙に写真を入れました（この端末の中だけに保存）');
      } catch {
        notify('表紙に写真を入れました。容量が足りないため、次回は入れ直してください');
      }
    } catch {
      notify('この画像は読み込めませんでした');
    }
  };

  const info = layoutInfo(s.layout);
  const years = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i);
  const printRoot = document.getElementById('print-root');
  const sheetPx = { w: size.w * MM, h: size.h * MM };

  return (
    <div class="tool">
      {presetNote ? (
        <p class="notice" role="status">
          前回の設定で表示しています。
          <button
            type="button"
            class="link"
            onClick={() => {
              setS(withPreset({ ...s }, preset));
              setPresetNote(false);
              setPage(0);
            }}
          >
            このページのおすすめの設定にする
          </button>
          <button type="button" class="link" onClick={() => setPresetNote(false)}>
            閉じる
          </button>
        </p>
      ) : null}
      <div class="tool-grid">
        <div class="panel">
          <div class="tabs" role="tablist" aria-label="設定">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => {
                  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                  if (!d) return;
                  e.preventDefault();
                  const n = TABS[(i + d + TABS.length) % TABS.length].id;
                  setTab(n);
                  document.getElementById(`tab-${n}`)?.focus();
                }}
              >
                {t.label}
                {t.id === 'events' && s.events.length ? <span class="badge">{s.events.length}</span> : null}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} class="tabpanel">
            {tab === 'layout' ? (
              <div class="panel-body">
                <fieldset class="choice layouts" data-testid="layouts">
                  <legend>レイアウト</legend>
                  <div class="layout-row">
                    {LAYOUTS.map((l) => (
                      <label key={l.id} class={`lay${l.id === s.layout ? ' on' : ''}`}>
                        <input type="radio" name="layout" checked={l.id === s.layout} onChange={() => changeLayout(l.id)} />
                        <span class={`lay-ico ico-${l.id}`} aria-hidden="true" />
                        <span class="lay-l">{l.label}</span>
                        <span class="lay-d">{l.desc}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Choice
                  label="用紙"
                  name="paper"
                  value={s.paper}
                  options={info.papers.map((p) => ({ value: p, label: PAPER_MM[p].label, hint: `${PAPER_MM[p].w}×${PAPER_MM[p].h}` }))}
                  onChange={(v: Paper) => set({ paper: v })}
                  testid="paper"
                />
                {s.layout !== 'refill' && !(s.layout === 'desk' && s.fold) ? (
                  <Choice
                    label="向き"
                    name="orient"
                    value={s.orient}
                    options={[
                      { value: 'portrait', label: '縦' },
                      { value: 'landscape', label: '横' },
                    ]}
                    onChange={(v) => set({ orient: v })}
                    testid="orient"
                  />
                ) : null}
                <div class="row3">
                  <Field label="年" id="f-year">
                    <select id="f-year" value={s.year} onChange={(e) => set({ year: Number((e.currentTarget as HTMLSelectElement).value) })} data-testid="year">
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}年（{warekiYear(y)}）
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="始まりの月" id="f-start">
                    <select id="f-start" value={s.startMonth} onChange={(e) => set({ startMonth: Number((e.currentTarget as HTMLSelectElement).value) })} data-testid="start">
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {i + 1} 月
                        </option>
                      ))}
                    </select>
                  </Field>
                  {s.layout !== 'year' ? (
                    <Field label="月数" id="f-count">
                      <select id="f-count" value={s.count} onChange={(e) => set({ count: Number((e.currentTarget as HTMLSelectElement).value) })} data-testid="count">
                        {Array.from({ length: 15 }, (_, i) => (
                          <option key={i} value={i + 1}>
                            {i + 1} か月
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                </div>
                <Choice
                  label="週の始まり"
                  name="ws"
                  value={s.weekStart}
                  options={[
                    { value: 0, label: '日曜始まり' },
                    { value: 1, label: '月曜始まり' },
                  ]}
                  onChange={(v) => set({ weekStart: v })}
                  testid="weekstart"
                />
                {s.layout === 'month' ? (
                  <Choice
                    label="メモ欄"
                    name="memo"
                    value={s.memo}
                    options={[
                      { value: 'none', label: 'なし' },
                      { value: 'bottom', label: '下' },
                      { value: 'side', label: '右' },
                    ]}
                    onChange={(v) => set({ memo: v })}
                  />
                ) : null}
                {s.layout === 'week' ? (
                  <div class="row2">
                    <Field label="時間（から）" id="f-hf">
                      <select id="f-hf" value={s.hours.from} onChange={(e) => set({ hours: { ...s.hours, from: Number((e.currentTarget as HTMLSelectElement).value) } })}>
                        {Array.from({ length: 13 }, (_, i) => (
                          <option key={i} value={i}>
                            {i} 時
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="時間（まで）" id="f-ht">
                      <select id="f-ht" value={s.hours.to} onChange={(e) => set({ hours: { ...s.hours, to: Number((e.currentTarget as HTMLSelectElement).value) } })}>
                        {Array.from({ length: 13 }, (_, i) => (
                          <option key={i} value={i + 12}>
                            {i + 12} 時
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                ) : null}
                {s.layout === 'desk' ? <Check label="A4 に 2 か月ずつ・折り目つき（テント型）" hint="上の面は逆さまに印刷。真ん中で山折りにすると立ちます" checked={s.fold} onChange={(v) => set({ fold: v })} testid="fold" /> : null}
                {s.layout === 'refill' ? <Check label="穴位置のガイドを印刷する" hint="一般的なバインダーの目安（間隔 19 mm）。お使いのバインダーで確かめてください" checked={s.holes} onChange={(v) => set({ holes: v })} /> : null}
              </div>
            ) : null}

            {tab === 'show' ? (
              <div class="panel-body">
                <fieldset class="checks">
                  <legend>カレンダーに表示するもの</legend>
                  <Check label="祝日・振替休日" hint="内閣府「国民の祝日」についてと祝日法の規則による" checked={s.show.holidays} onChange={(v) => setShow({ holidays: v })} testid="show-holidays" />
                  <Check label="六曜（大安・仏滅など）" checked={s.show.rokuyou} onChange={(v) => setShow({ rokuyou: v })} testid="show-rokuyou" />
                  <Check label="和暦（令和）" checked={s.show.wareki} onChange={(v) => setShow({ wareki: v })} />
                  <Check label="週番号" hint="月曜始まりは ISO 8601、日曜始まりは 1 月 1 日を含む週を第 1 週" checked={s.show.weekNo} onChange={(v) => setShow({ weekNo: v })} testid="show-weekno" />
                  <Check label="前後の月の日付" checked={s.show.otherDays} onChange={(v) => setShow({ otherDays: v })} />
                  <Check label="旧暦の日付" checked={s.show.kyureki} onChange={(v) => setShow({ kyureki: v })} />
                  <Check label="二十四節気（立春・夏至など）" checked={s.show.sekki} onChange={(v) => setShow({ sekki: v })} />
                  <Check label="土曜日を青に" checked={s.show.satColor} onChange={(v) => setShow({ satColor: v })} />
                  <Check label="日曜日を赤に" checked={s.show.sunColor} onChange={(v) => setShow({ sunColor: v })} />
                </fieldset>
                <p class="muted small">
                  年間（1 枚に 12 か月）では、六曜・旧暦・節気・予定の名前は小さすぎるため表示しません（予定のある日には印がつきます）。
                  {isForecastYear(s.year) ? ` ${s.year} 年の春分の日・秋分の日は計算による推定です（前年 2 月の官報で確定）。` : ''}
                </p>
              </div>
            ) : null}

            {tab === 'events' ? <EventsPanel s={s} set={set} notify={notify} /> : null}

            {tab === 'design' ? (
              <div class="panel-body">
                <fieldset class="choice" data-testid="themes">
                  <legend>色のテーマ（{THEMES.length} 種類）</legend>
                  <div class="themes">
                    {THEMES.map((t) => (
                      <label key={t.id} class={`theme${t.id === s.theme && !s.mono ? ' on' : ''}`}>
                        <input type="radio" name="theme" checked={t.id === s.theme} onChange={() => set({ theme: t.id, mono: false })} />
                        <span class="sw" aria-hidden="true">
                          <i style={{ background: t.accent }} />
                          <i style={{ background: t.sat }} />
                          <i style={{ background: t.sun }} />
                          <i style={{ background: t.head }} />
                        </span>
                        <span class="theme-l">{t.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Check label="白黒印刷向け" hint="色を使わず、太さ・網かけ・記号で区別します" checked={s.mono} onChange={(v) => set({ mono: v })} testid="mono" />
                <Choice
                  label="文字の大きさ"
                  name="font"
                  value={s.font}
                  options={[
                    { value: 's', label: '小' },
                    { value: 'm', label: '中' },
                    { value: 'l', label: '大' },
                  ]}
                  onChange={(v) => set({ font: v })}
                />
                <Field label="タイトル" id="f-title" hint="空欄なら「2027年 カレンダー」など">
                  <input id="f-title" type="text" maxLength={40} value={s.title} onInput={(e) => set({ title: (e.currentTarget as HTMLInputElement).value })} placeholder="例: 山田家のカレンダー" data-testid="title" />
                </Field>
                {s.layout !== 'week' ? <Check label="表紙をつける" checked={s.cover} onChange={(v) => set({ cover: v })} testid="cover" /> : null}
                <div class="field">
                  <label for="f-photo">表紙の写真（端末の画像）</label>
                  <input id="f-photo" type="file" accept="image/*" onChange={(e) => onPhoto((e.currentTarget as HTMLInputElement).files?.[0])} />
                  <small class="hint">写真は端末の中で縮小して保存するだけで、外部には送りません。</small>
                  {photo ? (
                    <p class="actions">
                      <button
                        type="button"
                        class="btn sm"
                        onClick={() => {
                          setPhoto(null);
                          try {
                            localStorage.removeItem(PHOTO_KEY);
                          } catch {
                            /* noop */
                          }
                        }}
                      >
                        写真を外す
                      </button>
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {tab === 'save' ? (
              <div class="panel-body">
                <p class="muted">設定と予定はこの端末のブラウザに自動で保存されます（外部には送りません）。</p>
                <form
                  class="save-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = saveName.trim() || `${s.year}年 ${layoutInfo(s.layout).label}`;
                    const list = [{ name, at: Date.now(), settings: s }, ...savedList.filter((x) => x.name !== name)].slice(0, 20);
                    if (storeSaved(list)) {
                      setSavedList(list);
                      setSaveName('');
                      notify(`「${name}」として保存しました`);
                    } else notify('保存できませんでした（ブラウザの容量が足りない可能性があります）');
                  }}
                >
                  <Field label="名前をつけて保存" id="f-save">
                    <input id="f-save" type="text" maxLength={30} value={saveName} onInput={(e) => setSaveName((e.currentTarget as HTMLInputElement).value)} placeholder="例: 家族の 2027 年" data-testid="save-name" />
                  </Field>
                  <button type="submit" class="btn primary" data-testid="save-btn">
                    保存
                  </button>
                </form>
                {savedList.length ? (
                  <ul class="saved" data-testid="saved-list">
                    {savedList.map((x) => (
                      <li key={x.name}>
                        <span>
                          <b>{x.name}</b>
                          <small>
                            {x.settings.year}年・{layoutInfo(x.settings.layout).label}・予定 {x.settings.events.length} 件
                          </small>
                        </span>
                        <button
                          type="button"
                          class="btn sm"
                          onClick={() => {
                            setS(sanitize(x.settings));
                            setPage(0);
                            notify(`「${x.name}」を開きました`);
                          }}
                        >
                          開く
                        </button>
                        <button
                          type="button"
                          class="btn sm"
                          aria-label={`${x.name}を削除`}
                          onClick={() => {
                            const list = savedList.filter((y) => y.name !== x.name);
                            storeSaved(list);
                            setSavedList(list);
                          }}
                        >
                          削除
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <h3 class="sub-h">ファイルで持ち運ぶ</h3>
                <p class="actions">
                  <button type="button" class="btn" onClick={() => download(`koyomi-settings-${s.year}.json`, JSON.stringify(s, null, 2), 'application/json')}>
                    設定をファイルに書き出す
                  </button>
                  <label class="btn file-btn">
                    ファイルから読み込む
                    <input
                      type="file"
                      accept="application/json,.json"
                      class="vh"
                      onChange={async (e) => {
                        const f = (e.currentTarget as HTMLInputElement).files?.[0];
                        if (!f) return;
                        try {
                          setS(sanitize(JSON.parse(await f.text())));
                          setPage(0);
                          notify('設定を読み込みました');
                        } catch {
                          notify('このファイルは読み込めませんでした');
                        }
                      }}
                    />
                  </label>
                  <button type="button" class="btn" onClick={exportIcs} data-testid="ics">
                    予定を ICS で書き出す
                  </button>
                </p>
                <h3 class="sub-h">消す</h3>
                <p class="actions">
                  <button
                    type="button"
                    class="btn danger"
                    onClick={() => {
                      if (!confirm('この端末に保存した設定・予定・写真・保存したカレンダーをすべて消します。よろしいですか？')) return;
                      try {
                        for (const k of [STORE_KEY, SAVED_KEY, PHOTO_KEY]) localStorage.removeItem(k);
                      } catch {
                        /* noop */
                      }
                      setSavedList([]);
                      setPhoto(null);
                      setS(withPreset(structuredClone(DEFAULT_SETTINGS), preset));
                      notify('保存した内容をすべて消しました');
                    }}
                  >
                    保存した内容をすべて消す
                  </button>
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <div class="preview" aria-label="プレビュー">
          <div class="toolbar">
            <button type="button" class="btn primary big" onClick={() => window.print()} data-testid="print">
              印刷・PDF 保存
            </button>
            <button type="button" class="btn" onClick={exportIcs}>
              ICS
            </button>
            <button type="button" class="btn" onClick={cycleScheme} aria-label={`画面の色: ${scheme === 'auto' ? '自動' : scheme === 'dark' ? 'ダーク' : 'ライト'}（押して切り替え）`}>
              {scheme === 'auto' ? '◐ 自動' : scheme === 'dark' ? '● ダーク' : '○ ライト'}
            </button>
          </div>
          <p class="pv-info" data-testid="pv-info">
            {PAPER_MM[s.paper].label}
            {s.layout === 'desk' && s.fold ? '（A4 に 2 面）' : ''}・{size.w}×{size.h} mm・全 {pages.length} ページ
          </p>
          <div class="pv-frame" ref={frame} style={{ aspectRatio: `${size.w} / ${size.h}`, maxWidth: `min(100%, calc(72vh * ${size.w / size.h}))` }}>
            <div class="pv-inner" style={{ width: `${sheetPx.w}px`, height: `${sheetPx.h}px`, transform: `scale(${scale})`, visibility: scale ? 'visible' : 'hidden' }} aria-hidden="true">
              {pages[cur] ? <Sheet spec={pages[cur]} ctx={ctx} index={cur} /> : null}
            </div>
          </div>
          <div class="pager">
            <button type="button" class="btn" onClick={() => setPage(Math.max(0, cur - 1))} disabled={cur === 0} aria-label="前のページ">
              ←
            </button>
            <span aria-live="polite" data-testid="page-no">
              {cur + 1} / {pages.length} ページ
            </span>
            <button type="button" class="btn" onClick={() => setPage(Math.min(pages.length - 1, cur + 1))} disabled={cur >= pages.length - 1} aria-label="次のページ">
              →
            </button>
          </div>
          <details class="print-help">
            <summary>きれいに印刷するには</summary>
            <ol>
              <li>
                印刷の画面で用紙サイズを「{s.layout === 'desk' && s.fold ? 'A4' : PAPER_MM[s.paper].label}」にします
                {s.layout === 'refill' || (s.layout === 'desk' && !s.fold) ? '（その用紙がなければ A4 に「実際のサイズ」で印刷して切ります）' : ''}。
              </li>
              <li>倍率は「100%」または「実際のサイズ」、余白は「なし」（なければ「最小」）にします。</li>
              <li>「背景のグラフィック」をオンにすると、土日・祝日の色が印刷されます。</li>
              <li>PDF にするときは、送信先で「PDF に保存」を選びます。</li>
            </ol>
          </details>
        </div>
      </div>
      <p class="toast" role="status" aria-live="polite">
        {msg}
      </p>
      <AdSlot />
      {printRoot
        ? createPortal(
            <>
              {pages.map((p, i) => (
                <Sheet key={i} spec={p} ctx={ctx} index={i} />
              ))}
            </>,
            printRoot,
          )
        : null}
    </div>
  );
}
