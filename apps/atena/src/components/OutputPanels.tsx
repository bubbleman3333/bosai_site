import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { LABEL_PRESETS, CARD_SHEET, ENVELOPES, envelopeById, layoutProblems, presetById, startToColRow, A4 } from '../lib/layout.ts';
import { isEmptySender } from '../lib/compose.ts';
import { CARD_TEMPLATES, type CardData, type EnvSettings, type LabelSettings } from '../lib/store.ts';
import type { Contact, Sender } from '../lib/types.ts';
import { Area, Check, Group, Num, Select, Seg, Text } from './fields.tsx';
import { Preview } from './Preview.tsx';
import { CardSheet, EnvelopeBack, EnvelopeFront, LabelSheet, TestPage, cardPages, labelPages, qrText } from './Sheets.tsx';
import { ZIP_MESSAGE, checkZip, normalizeZip } from '../lib/contacts.ts';

type PrintBtn = (label?: string) => ComponentChildren;

const NUM_MODES = [
  { value: 'kanji' as const, label: '漢数字' },
  { value: 'tcy' as const, label: '縦中横' },
  { value: 'zenkaku' as const, label: '全角数字' },
];
const KANJI_STYLES = [
  { value: 'digit' as const, label: '一二三（1 文字ずつ）' },
  { value: 'ten' as const, label: '十二（位取り）' },
];

function NoTargets({ go }: { go: () => void }) {
  return (
    <div class="notice">
      印刷する宛先がありません。
      <button type="button" class="linkish" onClick={go}>
        住所録
      </button>
      で宛先を入れて「印刷」にチェックを入れてください。
    </div>
  );
}

// ---- 宛名ラベル ----

export function LabelPanel({ s, set, contacts, sender, zoom, setZoom, printBtn, goList, goSender }: {
  s: LabelSettings;
  set: (v: Partial<LabelSettings>) => void;
  contacts: Contact[];
  sender: Sender;
  zoom: number;
  setZoom: (z: number) => void;
  printBtn: PrintBtn;
  goList: () => void;
  goSender: () => void;
}) {
  const pages = labelPages(contacts, sender, s);
  const per = s.layout.cols * s.layout.rows;
  const probs = layoutProblems(s.layout);
  const selected = contacts.filter((c) => c.selected).length;
  const setLayout = (v: Partial<LabelSettings['layout']>) => set({ layout: { ...s.layout, ...v }, preset: 'custom' });
  const cr = startToColRow(s.start, s.layout.cols);
  return (
    <div class="out">
      <div class="settings">
        <Group title="ラベル用紙">
          <Select
            label="面の数と寸法"
            testid="preset"
            wide
            value={s.preset}
            options={[...LABEL_PRESETS.map((p) => ({ value: p.id, label: p.name })), { value: 'custom', label: 'カスタム（寸法を入力）' }]}
            onChange={(id) => {
              const p = presetById(id);
              set(p ? { preset: id, layout: { ...p.layout }, start: Math.min(s.start, p.layout.cols * p.layout.rows) } : { preset: 'custom' });
            }}
          />
          <details class="sub" open={s.preset === 'custom'}>
            <summary>用紙の寸法を編集（mm）</summary>
            <div class="num-grid">
              <Num label="列" unit="列" step={1} min={1} max={10} value={s.layout.cols} onChange={(v) => setLayout({ cols: Math.round(v) })} />
              <Num label="段" unit="段" step={1} min={1} max={30} value={s.layout.rows} onChange={(v) => setLayout({ rows: Math.round(v) })} />
              <Num label="1 面の幅" value={s.layout.w} step={0.1} min={5} onChange={(v) => setLayout({ w: v })} />
              <Num label="1 面の高さ" value={s.layout.h} step={0.1} min={5} onChange={(v) => setLayout({ h: v })} />
              <Num label="上の余白" value={s.layout.top} step={0.1} min={0} onChange={(v) => setLayout({ top: v })} />
              <Num label="左の余白" value={s.layout.left} step={0.1} min={0} onChange={(v) => setLayout({ left: v })} />
              <Num label="横の間隔" value={s.layout.gapX} step={0.1} min={0} onChange={(v) => setLayout({ gapX: v })} />
              <Num label="縦の間隔" value={s.layout.gapY} step={0.1} min={0} onChange={(v) => setLayout({ gapY: v })} />
            </div>
            {probs.length > 0 && (
              <p class="err" role="alert">
                {probs.join('。')}
              </p>
            )}
          </details>
        </Group>
        <Group title="印刷する内容">
          <Seg
            label="内容"
            value={s.content}
            options={[
              { value: 'to', label: `宛先（${selected} 件）` },
              { value: 'from', label: '差出人ラベル' },
            ]}
            onChange={(v) => set({ content: v })}
          />
          {s.content === 'from' ? (
            <>
              <Num label="枚数" unit="枚" step={1} min={1} max={500} value={s.senderCount} onChange={(v) => set({ senderCount: Math.round(v) })} />
              <button type="button" class="btn sm" onClick={() => set({ senderCount: per - s.start + 1 })}>
                1 シートぶん（{per - s.start + 1} 枚）
              </button>
              {isEmptySender(sender) && (
                <p class="notice">
                  差出人が空です。
                  <button type="button" class="linkish" onClick={goSender}>
                    差出人
                  </button>
                  に住所と名前を入れてください。
                </p>
              )}
            </>
          ) : (
            <Num label="1 人あたりの枚数" unit="枚" step={1} min={1} max={50} value={s.copies} onChange={(v) => set({ copies: Math.round(v) })} />
          )}
        </Group>
        <Group title="開始位置（使いかけのシート）">
          <p class="hint">
            {s.start} 面目（{cr.col} 列目・{cr.row} 段目）から印刷します。プレビューの面を押しても選べます。
          </p>
          <div class="start-map" style={{ gridTemplateColumns: `repeat(${s.layout.cols}, 1fr)` }} role="group" aria-label="開始位置">
            {Array.from({ length: per }, (_, i) => (
              <button key={i} type="button" class={`sm-cell${i + 1 === s.start ? ' on' : i + 1 < s.start ? ' used' : ''}`} aria-pressed={i + 1 === s.start} aria-label={`${i + 1} 面目から`} onClick={() => set({ start: i + 1 })}>
                {i + 1}
              </button>
            ))}
          </div>
        </Group>
        <Group title="書き方">
          <Seg
            label="向き"
            value={s.vertical ? 'v' : 'h'}
            options={[
              { value: 'h', label: '横書き' },
              { value: 'v', label: '縦書き' },
            ]}
            onChange={(v) => set({ vertical: v === 'v' })}
          />
          {s.vertical && <Select label="番地の数字" value={s.numMode} options={NUM_MODES} onChange={(v) => set({ numMode: v })} />}
          {s.vertical && s.numMode === 'kanji' && <Select label="漢数字の書き方" value={s.kanjiStyle} options={KANJI_STYLES} onChange={(v) => set({ kanjiStyle: v })} />}
          <Select
            label="書体"
            value={s.font}
            options={[
              { value: 'mincho', label: '明朝体' },
              { value: 'gothic', label: 'ゴシック体' },
            ]}
            onChange={(v) => set({ font: v })}
          />
          <Num label="文字の大きさ（最大。長いと自動で縮小）" unit="pt" step={0.5} min={6} max={28} value={s.maxPt} onChange={(v) => set({ maxPt: v })} />
          <Num label="面の内側の余白" value={s.padding} step={0.5} min={0} max={15} onChange={(v) => set({ padding: v })} />
          <Check label="郵便番号に〒をつける" checked={s.zipMark} onChange={(v) => set({ zipMark: v })} />
          <Check label="「1-2-3」を「1丁目2番3号」にする" checked={s.chome} onChange={(v) => set({ chome: v })} />
        </Group>
        <Group title="位置の補正（プリンタのずれ）" open={false}>
          <div class="num-grid">
            <Num label="横（右へ＋）" value={s.dx} min={-20} max={20} onChange={(v) => set({ dx: v })} />
            <Num label="縦（下へ＋）" value={s.dy} min={-20} max={20} onChange={(v) => set({ dy: v })} />
          </div>
          <Check label="面の枠線も印刷する（普通紙で位置を確かめる用）" checked={s.outline} onChange={(v) => set({ outline: v })} />
        </Group>
      </div>
      <div class="pv-col">
        {s.content === 'to' && !selected ? <NoTargets go={goList} /> : null}
        <div class="print-row">
          {printBtn('ラベルを印刷・PDF 保存')}
          <span class="print-sum" data-testid="label-summary">
            A4 {pages.length} 枚（{per} 面）
          </span>
        </div>
        <Preview title="ラベルのプレビュー" count={pages.length} w={A4.w} h={A4.h} zoom={zoom} setZoom={setZoom} render={(i) => <LabelSheet cells={pages[i]} s={s} page={i} onCell={i === 0 ? (k) => set({ start: k + 1 }) : undefined} />} />
      </div>
    </div>
  );
}

// ---- 封筒・はがき ----

export function EnvelopePanel({ e, set, contacts, sender, zoom, setZoom, printBtn, onTest, goList, goSender }: {
  e: EnvSettings;
  set: (v: Partial<EnvSettings>) => void;
  contacts: Contact[];
  sender: Sender;
  zoom: number;
  setZoom: (z: number) => void;
  printBtn: PrintBtn;
  onTest: () => void;
  goList: () => void;
  goSender: () => void;
}) {
  const env = envelopeById(e.env);
  const targets = contacts.filter((c) => c.selected);
  const pages = envelopePages(targets, sender, e);
  const isHagaki = env.id === 'hagaki';
  return (
    <div class="out">
      <div class="settings">
        <Group title="封筒・はがきの種類">
          <Select label="種類" testid="env" wide value={e.env} options={ENVELOPES.map((x) => ({ value: x.id, label: x.name }))} onChange={(v) => set({ env: v })} />
          <p class="hint">{env.note}。印刷の画面で用紙のサイズを「{env.short}」（{env.w}×{env.h}mm）にしてください。</p>
        </Group>
        <Group title="書き方">
          <Seg
            label="向き"
            value={e.vertical ? 'v' : 'h'}
            options={[
              { value: 'v', label: '縦書き' },
              { value: 'h', label: '横書き' },
            ]}
            onChange={(v) => set({ vertical: v === 'v' })}
          />
          {e.vertical && <Select label="番地の数字" value={e.numMode} options={NUM_MODES} onChange={(v) => set({ numMode: v })} testid="num-mode" />}
          {e.vertical && e.numMode === 'kanji' && <Select label="漢数字の書き方" value={e.kanjiStyle} options={KANJI_STYLES} onChange={(v) => set({ kanjiStyle: v })} />}
          <Select
            label="書体"
            value={e.font}
            options={[
              { value: 'mincho', label: '明朝体' },
              { value: 'gothic', label: 'ゴシック体' },
            ]}
            onChange={(v) => set({ font: v })}
          />
          <Num label="氏名の大きさ（最大。長いと自動で縮小）" unit="pt" step={1} min={10} max={48} value={e.maxPt} onChange={(v) => set({ maxPt: v })} />
          <Check label="「1-2-3」を「1丁目2番3号」にする" checked={e.chome} onChange={(v) => set({ chome: v })} />
        </Group>
        <Group title="差出人">
          {isHagaki ? (
            <Check label="はがきの表（左下）に差出人を入れる" checked={e.senderOnFront} onChange={(v) => set({ senderOnFront: v })} />
          ) : (
            <Check label="封筒の裏（差出人）も印刷する" checked={e.back} onChange={(v) => set({ back: v })} hint="宛名の次のページに裏面が入ります。封筒を裏返して入れ直して印刷します。" />
          )}
          {isEmptySender(sender) && (
            <p class="notice">
              差出人が空です。
              <button type="button" class="linkish" onClick={goSender}>
                差出人
              </button>
              に入れると印刷できます。
            </p>
          )}
        </Group>
        <Group title="郵便番号枠">
          <Check label="郵便番号枠も印刷する（枠の無い封筒用）" checked={e.drawZipBoxes} onChange={(v) => set({ drawZipBoxes: v })} />
          <div class="num-grid">
            <Num label="枠の補正 横（右へ＋）" value={e.zipDx} min={-20} max={20} onChange={(v) => set({ zipDx: v })} testid="zip-dx" />
            <Num label="枠の補正 縦（下へ＋）" value={e.zipDy} min={-20} max={20} onChange={(v) => set({ zipDy: v })} />
          </div>
        </Group>
        <Group title="位置の補正（プリンタのずれ）">
          <div class="num-grid">
            <Num label="全体 横（右へ＋）" value={e.dx} min={-20} max={20} onChange={(v) => set({ dx: v })} testid="env-dx" />
            <Num label="全体 縦（下へ＋）" value={e.dy} min={-20} max={20} onChange={(v) => set({ dy: v })} />
          </div>
          <button type="button" class="btn" onClick={onTest} data-testid="test-print">
            テスト印刷（普通紙で位置を確かめる）
          </button>
        </Group>
      </div>
      <div class="pv-col">
        {!targets.length && <NoTargets go={goList} />}
        <div class="print-row">
          {printBtn(`${env.short}を印刷・PDF 保存`)}
          <span class="print-sum" data-testid="env-summary">
            {env.short} {pages.length} 枚
          </span>
        </div>
        <Preview
          title={`${env.short}のプレビュー`}
          count={Math.max(1, pages.length)}
          w={env.w}
          h={env.h}
          zoom={zoom}
          setZoom={setZoom}
          pageLabel={(i) => (pages.length ? `${i + 1} / ${pages.length} 枚（${pages[i].label}）` : '0 枚')}
          render={(i) => (pages[i] ? pages[i].node : <TestPage e={e} />)}
        />
      </div>
    </div>
  );
}

export function envelopePages(targets: Contact[], sender: Sender, e: EnvSettings) {
  const env = envelopeById(e.env);
  const withBack = env.id !== 'hagaki' && e.back && !isEmptySender(sender);
  const out: { label: string; node: ComponentChildren }[] = [];
  for (const c of targets) {
    out.push({ label: c.name || c.company || '宛名', node: <EnvelopeFront c={c} sender={sender} e={e} /> });
    if (withBack) out.push({ label: '裏・差出人', node: <EnvelopeBack sender={sender} e={e} /> });
  }
  return out;
}

// ---- 名刺 ----

export function CardPanel({ d, set, zoom, setZoom, printBtn, onLogo, logoErr }: {
  d: CardData;
  set: (v: Partial<CardData>) => void;
  zoom: number;
  setZoom: (z: number) => void;
  printBtn: PrintBtn;
  onLogo: (f: File | null) => void;
  logoErr: string;
}) {
  const pages = cardPages(d);
  const per = CARD_SHEET.cols * CARD_SHEET.rows;
  const seq = cardSequence(d, pages.length);
  const [, force] = useState(0);
  const qrErr = d.qr === 'url' && d.url && !/^https?:\/\//.test(d.url) ? 'URL は https:// から入れてください' : '';
  return (
    <div class="out">
      <div class="settings">
        <Group title="名刺の内容">
          <div class="form-grid">
            <Text label="氏名" value={d.name} onInput={(v) => set({ name: v })} placeholder="小林 健一" testid="card-name" />
            <Text label="ふりがな・ローマ字" value={d.kana} onInput={(v) => set({ kana: v })} placeholder="こばやし けんいち" />
            <Text label="会社名・屋号" value={d.company} onInput={(v) => set({ company: v })} testid="card-company" />
            <Text label="部署" value={d.dept} onInput={(v) => set({ dept: v })} />
            <Text label="役職・肩書き" value={d.title} onInput={(v) => set({ title: v })} />
            <Text label="郵便番号" value={d.zip} onInput={(v) => set({ zip: v })} onBlur={() => checkZip(d.zip) === 'ok' && d.zip !== normalizeZip(d.zip) && set({ zip: normalizeZip(d.zip) })} inputMode="numeric" error={checkZip(d.zip) === 'short' || checkZip(d.zip) === 'invalid' ? ZIP_MESSAGE[checkZip(d.zip)] : undefined} />
            <Text label="住所" value={d.addr} onInput={(v) => set({ addr: v })} wide />
            <Text label="電話" value={d.tel} onInput={(v) => set({ tel: v })} inputMode="tel" />
            <Text label="携帯" value={d.mobile} onInput={(v) => set({ mobile: v })} inputMode="tel" />
            <Text label="メール" value={d.email} onInput={(v) => set({ email: v })} inputMode="email" />
            <Text label="URL" value={d.url} onInput={(v) => set({ url: v })} inputMode="url" placeholder="https://" error={qrErr || undefined} />
          </div>
          <Area label="そのほか（SNS・資格など。1 行ずつ）" value={d.extra} onInput={(v) => set({ extra: v })} rows={2} />
        </Group>
        <Group title="デザイン">
          <Select label="テンプレート" value={d.template} options={CARD_TEMPLATES.map((t) => ({ value: t.id, label: t.name }))} onChange={(v) => set({ template: v })} testid="card-template" wide />
          <Select
            label="書体"
            value={d.font}
            options={[
              { value: 'gothic', label: 'ゴシック体' },
              { value: 'mincho', label: '明朝体' },
            ]}
            onChange={(v) => set({ font: v })}
          />
          <div class="field">
            <label for="accent">アクセントの色</label>
            <input id="accent" type="color" value={d.accent} onInput={(e) => set({ accent: (e.target as HTMLInputElement).value })} />
          </div>
          <div class="field wide">
            <span class="label">ロゴ画像（端末の中で縮小し、外部に送りません）</span>
            <div class="row-actions">
              <label class="btn sm file-btn">
                画像を選ぶ
                <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" class="sr-only" data-testid="logo" onChange={(e) => {
                  onLogo((e.target as HTMLInputElement).files?.[0] ?? null);
                  (e.target as HTMLInputElement).value = '';
                  force((n) => n + 1);
                }} />
              </label>
              {d.logo && (
                <>
                  <img class="logo-thumb" src={d.logo} alt="選んだロゴ" />
                  <button type="button" class="btn sm ghost" onClick={() => set({ logo: '' })}>
                    ロゴを外す
                  </button>
                </>
              )}
            </div>
            {logoErr && (
              <p class="err" role="alert">
                {logoErr}
              </p>
            )}
          </div>
          <Seg
            label="QR コード（表）"
            value={d.qr}
            options={[
              { value: 'none', label: 'なし' },
              { value: 'vcard', label: '連絡先（vCard）' },
              { value: 'url', label: 'URL' },
            ]}
            onChange={(v) => set({ qr: v })}
          />
          {d.qr !== 'none' && !qrText(d) && <p class="hint">{d.qr === 'url' ? 'URL を入れると QR コードが入ります。' : '氏名を入れると QR コードが入ります。'}</p>}
        </Group>
        <Group title="裏面（両面印刷）">
          <Select
            label="裏面"
            value={d.back}
            testid="card-back"
            options={[
              { value: 'none', label: 'なし（片面）' },
              { value: 'en', label: '英語表記' },
              { value: 'qr', label: '大きな QR コード＋ひとこと' },
              { value: 'message', label: 'メッセージ' },
            ]}
            onChange={(v) => set({ back: v })}
          />
          {d.back === 'en' && (
            <div class="form-grid">
              <Text label="Name" value={d.enName} onInput={(v) => set({ enName: v })} placeholder="Kenichi Kobayashi" />
              <Text label="Title" value={d.enTitle} onInput={(v) => set({ enTitle: v })} placeholder="Manager" />
              <Text label="Company" value={d.enCompany} onInput={(v) => set({ enCompany: v })} />
              <Text label="Address" value={d.enAddr} onInput={(v) => set({ enAddr: v })} wide />
            </div>
          )}
          {(d.back === 'qr' || d.back === 'message') && <Area label={d.back === 'qr' ? 'QR の下のひとこと' : 'メッセージ'} value={d.backText} onInput={(v) => set({ backText: v })} rows={3} />}
          {d.back !== 'none' && (
            <>
              <Seg
                label="両面印刷のとじ方（プリンタの設定と同じに）"
                value={d.flip}
                options={[
                  { value: 'long', label: '長辺とじ' },
                  { value: 'short', label: '短辺とじ' },
                ]}
                onChange={(v) => set({ flip: v })}
              />
              <Seg
                label="印刷する面"
                value={d.printSide}
                options={[
                  { value: 'both', label: '表と裏（交互）' },
                  { value: 'front', label: '表だけ' },
                  { value: 'back', label: '裏だけ' },
                ]}
                onChange={(v) => set({ printSide: v })}
              />
            </>
          )}
        </Group>
        <Group title="用紙（A4 10 面・91×55mm）">
          <Num label="枚数" unit="枚" step={1} min={1} max={200} value={d.count} onChange={(v) => set({ count: Math.round(v) })} testid="card-count" />
          <div class="start-map" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }} role="group" aria-label="開始位置">
            {Array.from({ length: per }, (_, i) => (
              <button key={i} type="button" class={`sm-cell${i + 1 === d.start ? ' on' : i + 1 < d.start ? ' used' : ''}`} aria-pressed={i + 1 === d.start} aria-label={`${i + 1} 面目から`} onClick={() => set({ start: i + 1 })}>
                {i + 1}
              </button>
            ))}
          </div>
          <div class="num-grid">
            <Num label="表の補正 横（右へ＋）" value={d.dx} min={-20} max={20} onChange={(v) => set({ dx: v })} />
            <Num label="表の補正 縦（下へ＋）" value={d.dy} min={-20} max={20} onChange={(v) => set({ dy: v })} />
            {d.back !== 'none' && <Num label="裏の補正 横（右へ＋）" value={d.bdx} min={-20} max={20} onChange={(v) => set({ bdx: v })} />}
            {d.back !== 'none' && <Num label="裏の補正 縦（下へ＋）" value={d.bdy} min={-20} max={20} onChange={(v) => set({ bdy: v })} />}
          </div>
          <Check label="名刺の枠線も印刷する（普通紙で位置を確かめる用）" checked={d.outline} onChange={(v) => set({ outline: v })} />
        </Group>
      </div>
      <div class="pv-col">
        <div class="print-row">
          {printBtn('名刺を印刷・PDF 保存')}
          <span class="print-sum" data-testid="card-summary">
            A4 {seq.length} ページ（{d.count} 枚）
          </span>
        </div>
        <Preview
          title="名刺のプレビュー"
          count={seq.length}
          w={A4.w}
          h={A4.h}
          zoom={zoom}
          setZoom={setZoom}
          pageLabel={(i) => `${i + 1} / ${seq.length} ページ（${seq[i].side === 'back' ? '裏' : '表'}）`}
          render={(i) => <CardSheet d={d} side={seq[i].side} page={seq[i].page} filled={pages[seq[i].page]} onCell={seq[i].page === 0 && seq[i].side === 'front' ? (k) => set({ start: k + 1 }) : undefined} />}
        />
      </div>
    </div>
  );
}

/** 名刺の印刷するページの並び（両面なら表・裏を交互に） */
export function cardSequence(d: CardData, n: number): { side: 'front' | 'back'; page: number }[] {
  const out: { side: 'front' | 'back'; page: number }[] = [];
  for (let p = 0; p < n; p++) {
    if (d.back === 'none' || d.printSide !== 'back') out.push({ side: 'front', page: p });
    if (d.back !== 'none' && d.printSide !== 'front') out.push({ side: 'back', page: p });
  }
  return out;
}

// ---- 差出人 ----

export function SenderPanel({ s, set, onLabel, onSample }: { s: Sender; set: (v: Partial<Sender>, key?: string) => void; onLabel: () => void; onSample: () => void }) {
  const z = checkZip(s.zip);
  return (
    <div class="sender">
      <p class="hint">はがきの左下・封筒の裏・差出人ラベルに使います。この端末のブラウザにだけ保存します。</p>
      <div class="form-grid">
        <Text label="氏名" value={s.name} onInput={(v) => set({ name: v }, 'name')} placeholder="小林 健一" auto="name" testid="sender-name" />
        <Text label="連名（名だけ・「・」で区切る）" value={s.joint} onInput={(v) => set({ joint: v }, 'joint')} placeholder="陽子" />
        <Text label="会社名・屋号" value={s.company} onInput={(v) => set({ company: v }, 'company')} auto="organization" />
        <Text label="郵便番号" value={s.zip} onInput={(v) => set({ zip: v }, 'zip')} onBlur={() => checkZip(s.zip) === 'ok' && s.zip !== normalizeZip(s.zip) && set({ zip: normalizeZip(s.zip) }, 'zip')} inputMode="numeric" auto="postal-code" error={z === 'short' || z === 'invalid' ? ZIP_MESSAGE[z] : undefined} />
        <Text label="住所 1（都道府県から番地まで）" value={s.addr1} onInput={(v) => set({ addr1: v }, 'addr1')} wide auto="street-address" testid="sender-addr1" />
        <Text label="住所 2（建物名・部屋番号）" value={s.addr2} onInput={(v) => set({ addr2: v }, 'addr2')} wide />
        <Text label="電話番号（封筒の裏・差出人ラベルに）" value={s.tel} onInput={(v) => set({ tel: v }, 'tel')} inputMode="tel" auto="tel" />
      </div>
      <div class="row-actions">
        <button type="button" class="btn primary" onClick={onLabel} disabled={isEmptySender(s)}>
          差出人ラベルを作る
        </button>
        {isEmptySender(s) && (
          <button type="button" class="btn ghost" onClick={onSample}>
            例を入れる
          </button>
        )}
      </div>
    </div>
  );
}
