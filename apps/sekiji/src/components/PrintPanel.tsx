import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { PRINT_KINDS, type PrintKind } from '../tabs.ts';
import { CARD_SPECS, FORMATS, MAP_PAPERS } from '../lib/paper.ts';
import { ACCENT_PRESETS, TEMPLATES, isHex } from '../lib/templates.ts';
import { GREETING_MEETING, GREETING_PARTY, GREETING_WEDDING } from '../lib/store.ts';
import type { CardKind, PrintOptions, SekijiEvent } from '../lib/types.ts';
import { PrintDoc } from './PrintDoc.tsx';
import { Card, Check, Seg } from './ui.tsx';

/** あいさつ文の例（このサイトで作った短い文） */
const GREETINGS: { label: string; text: string }[] = [
  { label: '披露宴（ていねい）', text: GREETING_WEDDING },
  {
    label: '披露宴（やわらかい）',
    text: '本日は私たちのために お集まりいただき ありがとうございます\n皆さまに支えられて この日を迎えることができました\nささやかな席ですが 楽しいひとときをお過ごしください',
  },
  { label: '披露宴（短い）', text: '本日はご出席いただき 誠にありがとうございます\nどうぞごゆっくりお過ごしください' },
  { label: '1.5 次会・会費制', text: '本日はお越しいただき ありがとうございます\n堅苦しい式次第はありません\nおいしい料理とおしゃべりを ゆっくりお楽しみください' },
  { label: '二次会', text: '本日はお集まりいただき ありがとうございます\nゲームや歓談で 一緒に楽しんでいただけたらうれしいです' },
  { label: '宴会・歓送迎会', text: GREETING_PARTY },
  { label: '会議', text: GREETING_MEETING },
];

function Preview({ ev, kind }: { ev: SekijiEvent; kind: PrintKind }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // 1mm = 96/25.4 px。いちばん幅の広い紙に合わせて縮小
  const paperW = kind === 'sekiji' ? FORMATS[ev.print.format].paper.w : kind === 'zaseki' ? MAP_PAPERS[ev.print.mapPaper].paper.w : 210;
  const scale = Math.min(1, (width - 2) / ((paperW * 96) / 25.4));
  return (
    <div class="preview" ref={ref} data-testid="preview">
      <div class="preview-in" style={{ zoom: scale }}>
        <PrintDoc ev={ev} kind={kind} />
      </div>
    </div>
  );
}

export function PrintPanel() {
  const { ev, update, printKind: kind, setPrintKind, notify, go } = useApp();
  const setP = (p: Partial<PrintOptions>, key?: string) => update((e) => ({ ...e, print: { ...e.print, ...p } }), key);
  const setE = (p: Partial<SekijiEvent>, key: string) => update((e) => ({ ...e, ...p }), key);
  const wedding = ev.kind === 'wedding';
  const seatedCount = ev.seats.flat().filter(Boolean).length;
  const cardOpts = (Object.keys(CARD_SPECS) as CardKind[]).map((k) => ({ v: k, label: CARD_SPECS[k].label }));

  return (
    <div class="stack">
      <Card>
        <Seg label="印刷するもの" name="pkind" value={kind} options={PRINT_KINDS.map((k) => ({ v: k.id, label: k.label }))} onChange={setPrintKind} />
        {seatedCount === 0 && kind !== 'meibo' && (
          <p class="notes warn">
            まだ誰も席に座っていません。
            <button type="button" class="btn small" onClick={() => go('seating')}>
              席の配置へ
            </button>
          </p>
        )}
      </Card>

      <div class="print-grid">
        <div class="stack">
          <Card title="紙と内容" id="paper-h">
            {kind === 'sekiji' && (
              <>
                <div class="field">
                  <label for="p-format">紙</label>
                  <select id="p-format" value={ev.print.format} onChange={(e) => setP({ format: (e.target as HTMLSelectElement).value as PrintOptions['format'] })} data-testid="p-format">
                    {(Object.keys(FORMATS) as PrintOptions['format'][]).map((f) => (
                      <option key={f} value={f}>
                        {FORMATS[f].label}
                      </option>
                    ))}
                  </select>
                  <small class="hint">
                    {FORMATS[ev.print.format].folded
                      ? `開いた大きさ（${FORMATS[ev.print.format].paper.w}×${FORMATS[ev.print.format].paper.h}mm）で 2 ページ印刷し、真ん中で折ります。両面印刷は「短辺とじ」。仕上がり ${FORMATS[ev.print.format].finished}。`
                      : `1 枚（${FORMATS[ev.print.format].paper.w}×${FORMATS[ev.print.format].paper.h}mm）に見出しと席を入れます。`}
                  </small>
                </div>
                <div class="checks">
                  <Check label={FORMATS[ev.print.format].folded ? '表紙（外側）を付ける' : '見出しを付ける'} checked={ev.print.cover} onChange={(v) => setP({ cover: v })} />
                  <Check label="あいさつ文" checked={ev.print.greeting} onChange={(v) => setP({ greeting: v })} />
                  {wedding && FORMATS[ev.print.format].folded && <Check label="プロフィール欄（裏表紙）" checked={ev.print.profile} onChange={(v) => setP({ profile: v })} />}
                  <Check label="肩書き" checked={ev.print.showTitle} onChange={(v) => setP({ showTitle: v })} />
                  <Check label="敬称（様）" checked={ev.print.showHonor} onChange={(v) => setP({ showHonor: v })} />
                </div>
              </>
            )}
            {kind === 'zaseki' && (
              <>
                <Seg label="紙" name="mp" value={ev.print.mapPaper} options={(Object.keys(MAP_PAPERS) as PrintOptions['mapPaper'][]).map((k) => ({ v: k, label: MAP_PAPERS[k].label }))} onChange={(v) => setP({ mapPaper: v })} />
                <Check label="肩書き（役職）も入れる" checked={ev.print.showTitle} onChange={(v) => setP({ showTitle: v })} />
                <p class="small muted">会場の図に名前をそのまま入れます。会議・宴会・コの字・教室型に向いています。</p>
              </>
            )}
            {kind === 'card' && (
              <>
                <Seg label="席札の形" name="ck" value={ev.print.card} options={cardOpts} onChange={(v) => setP({ card: v })} />
                {CARD_SPECS[ev.print.card].tent && (
                  <div class="field">
                    <label for="p-msg">裏面（折った内側）のひとこと</label>
                    <input id="p-msg" value={ev.print.cardMessage} maxLength={60} onInput={(e) => setP({ cardMessage: (e.target as HTMLInputElement).value }, 'cardMessage')} />
                  </div>
                )}
                <div class="checks">
                  <Check label="肩書き" checked={ev.print.showTitle} onChange={(v) => setP({ showTitle: v })} />
                  <Check label="敬称（様）" checked={ev.print.showHonor} onChange={(v) => setP({ showHonor: v })} />
                </div>
                <p class="small muted">二つ折りは点線で山折りにします。卓の順（上座から）に並びます。</p>
              </>
            )}
            {kind === 'escort' && (
              <>
                <Seg label="エスコートカードの形" name="ek" value={ev.print.escortKind} options={cardOpts} onChange={(v) => setP({ escortKind: v })} />
                <p class="small muted">受付やウェルカムスペースに並べ、ゲストが自分のテーブルを確かめるカードです。五十音順に並びます。</p>
              </>
            )}
            {kind === 'meibo' && (
              <Seg
                label="並べ方"
                name="ms"
                value={ev.print.meiboSort}
                options={[
                  { v: 'kana', label: '五十音順（よみ）' },
                  { v: 'table', label: 'テーブル順' },
                ]}
                onChange={(v) => setP({ meiboSort: v })}
              />
            )}
            {kind !== 'meibo' && (
              <Seg
                label="文字の向き"
                name="vert"
                value={ev.print.vertical ? 'v' : 'h'}
                options={[
                  { v: 'h', label: '横書き' },
                  { v: 'v', label: '縦書き' },
                ]}
                onChange={(v) => setP({ vertical: v === 'v' })}
              />
            )}
            <details class="more">
              <summary>印刷の位置を補正する（mm）</summary>
              <div class="form-grid">
                <div class="field">
                  <label for="p-ox">右へ（−で左へ）</label>
                  <input id="p-ox" type="number" step={0.5} min={-10} max={10} value={ev.print.offsetX} onChange={(e) => setP({ offsetX: Math.max(-10, Math.min(10, Number((e.target as HTMLInputElement).value) || 0)) })} />
                </div>
                <div class="field">
                  <label for="p-oy">下へ（−で上へ）</label>
                  <input id="p-oy" type="number" step={0.5} min={-10} max={10} value={ev.print.offsetY} onChange={(e) => setP({ offsetY: Math.max(-10, Math.min(10, Number((e.target as HTMLInputElement).value) || 0)) })} />
                </div>
              </div>
            </details>
          </Card>

          {kind !== 'meibo' && (
            <Card title="デザイン" id="design-h">
              <fieldset class="tpl-grid">
                <legend class="sr-only">テンプレート</legend>
                {TEMPLATES.map((t) => (
                  <label key={t.id} class={`tpl${ev.design.template === t.id ? ' is-on' : ''}`}>
                    <input type="radio" name="tpl" value={t.id} checked={ev.design.template === t.id} onChange={() => update((e) => ({ ...e, design: { ...e.design, template: t.id, accent: '' } }))} />
                    <span class="tpl-sw" style={{ background: t.paper, borderColor: t.line, color: t.accent }} aria-hidden="true">
                      <span style={{ background: t.accent }} />
                      <i style={{ fontFamily: t.font === 'mincho' ? 'serif' : 'sans-serif', color: t.ink }}>席</i>
                    </span>
                    <span class="tpl-name">
                      {t.name}
                      <small>{t.style}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <fieldset class="seg seg-small">
                <legend class="seg-legend">差し色</legend>
                <div class="seg-row colors">
                  <label class={`color-item${!ev.design.accent ? ' is-on' : ''}`}>
                    <input type="radio" name="accent" checked={!ev.design.accent} onChange={() => update((e) => ({ ...e, design: { ...e.design, accent: '' } }))} />
                    <span>テンプレートの色</span>
                  </label>
                  {ACCENT_PRESETS.map((c) => (
                    <label key={c} class={`color-item${ev.design.accent === c ? ' is-on' : ''}`}>
                      <input type="radio" name="accent" checked={ev.design.accent === c} onChange={() => update((e) => ({ ...e, design: { ...e.design, accent: c } }))} aria-label={`差し色 ${c}`} />
                      <span class="sw" style={{ background: c }} />
                    </label>
                  ))}
                  <label class="color-item">
                    <span class="sr-only">好きな色</span>
                    <input type="color" value={isHex(ev.design.accent) ? ev.design.accent : '#b8322a'} onInput={(e) => update((x) => ({ ...x, design: { ...x.design, accent: (e.target as HTMLInputElement).value } }), 'accent')} />
                  </label>
                </div>
              </fieldset>
              <div class="field">
                <label for="d-scale">文字の大きさ（{Math.round(ev.design.scale * 100)}%）</label>
                <input id="d-scale" type="range" min={0.8} max={1.3} step={0.05} value={ev.design.scale} onInput={(e) => update((x) => ({ ...x, design: { ...x.design, scale: Number((e.target as HTMLInputElement).value) } }), 'scale')} />
                <small class="hint">長い肩書き・名前は、この大きさを上限に自動で小さくします。</small>
              </div>
            </Card>
          )}

          {(kind === 'sekiji' || kind === 'zaseki') && (
            <Card title={wedding ? '表紙・あいさつ文・プロフィール' : '見出し・あいさつ文'} id="cover-h">
              <div class="form-grid">
                <div class="field">
                  <label for="c-heading">見出し</label>
                  <input id="c-heading" value={ev.heading} maxLength={40} onInput={(e) => setE({ heading: (e.target as HTMLInputElement).value }, 'heading')} placeholder="御席表・Seating Chart など" />
                </div>
                <div class="field">
                  <label for="c-groom">{wedding ? '新郎' : '会の名前・主催'}</label>
                  <input id="c-groom" value={ev.groom} maxLength={30} onInput={(e) => setE({ groom: (e.target as HTMLInputElement).value }, 'groom')} data-testid="c-groom" />
                </div>
                {wedding && (
                  <div class="field">
                    <label for="c-bride">新婦</label>
                    <input id="c-bride" value={ev.bride} maxLength={30} onInput={(e) => setE({ bride: (e.target as HTMLInputElement).value }, 'bride')} data-testid="c-bride" />
                  </div>
                )}
                <div class="field">
                  <label for="c-date">日付</label>
                  <input id="c-date" type="date" value={ev.date} onInput={(e) => setE({ date: (e.target as HTMLInputElement).value }, 'date')} />
                </div>
                <div class="field wide">
                  <label for="c-place">会場</label>
                  <input id="c-place" value={ev.place} maxLength={60} onInput={(e) => setE({ place: (e.target as HTMLInputElement).value }, 'place')} />
                </div>
              </div>
              {kind === 'sekiji' && (
                <>
                  <div class="field wide">
                    <label for="c-greet">あいさつ文（改行がそのまま入ります）</label>
                    <textarea id="c-greet" rows={5} maxLength={600} value={ev.greeting} onInput={(e) => setE({ greeting: (e.target as HTMLTextAreaElement).value }, 'greeting')} />
                  </div>
                  <div class="field">
                    <label for="c-greet-ex">あいさつ文の例から選ぶ</label>
                    <select
                      id="c-greet-ex"
                      value=""
                      onChange={(e) => {
                        const g = GREETINGS[Number((e.target as HTMLSelectElement).value)];
                        if (g) {
                          setE({ greeting: g.text }, 'greet-ex');
                          notify('あいさつ文を入れ替えました（元に戻せます）');
                        }
                      }}
                    >
                      <option value="">選ぶ…</option>
                      {GREETINGS.map((g, i) => (
                        <option key={g.label} value={i}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {wedding && (
                    <div class="form-grid">
                      <div class="field wide">
                        <label for="c-pg">新郎のプロフィール</label>
                        <textarea id="c-pg" rows={4} maxLength={400} value={ev.profileGroom} placeholder={'生まれ: \n趣味: \nひとこと: '} onInput={(e) => setE({ profileGroom: (e.target as HTMLTextAreaElement).value }, 'pg')} />
                      </div>
                      <div class="field wide">
                        <label for="c-pb">新婦のプロフィール</label>
                        <textarea id="c-pb" rows={4} maxLength={400} value={ev.profileBride} placeholder={'生まれ: \n趣味: \nひとこと: '} onInput={(e) => setE({ profileBride: (e.target as HTMLTextAreaElement).value }, 'pb')} />
                      </div>
                    </div>
                  )}
                </>
              )}
            </Card>
          )}
        </div>

        <div class="stack sticky">
          <Card title="プレビュー" id="prev-h">
            <Preview ev={ev} kind={kind} />
            <div class="actions">
              <button type="button" class="btn primary big" onClick={() => window.print()} data-testid="print">
                🖨 印刷する・PDF に保存
              </button>
            </div>
            <ul class="small muted tips">
              <li>印刷の画面で「倍率 100%（実際のサイズ）」「余白なし」または「デフォルト」を選んでください。</li>
              <li>PDF にするときは、送信先で「PDF に保存」を選びます。</li>
              <li>印刷には広告やボタンは出ません。ダークモードでも紙は白で印刷します。</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
