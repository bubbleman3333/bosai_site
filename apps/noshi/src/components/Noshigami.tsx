import { createPortal } from 'preact/compat';
import { useEffect } from 'preact/hooks';
import { useApp } from '../ctx.ts';
import { COLORS, MUSUBI, NOSHI_PRESETS, presetById, type MizuhikiColor, type Musubi } from '../data/scenes.ts';
import { PAPERS, pageCss, paperById, type PaperId } from '../lib/noshigami.ts';
import { Card, Check, Seg, SelectField, TextField } from './ui.tsx';
import { NoshiPaper, type PaperSpec } from './NoshiPaper.tsx';

const COLOR_IDS = Object.keys(COLORS) as MizuhikiColor[];
const MUSUBI_IDS = Object.keys(MUSUBI) as Musubi[];

export function Noshigami() {
  const app = useApp();
  const { ns, setNs } = app;
  const preset = presetById(ns.preset) ?? NOSHI_PRESETS[0];
  const paper = paperById(ns.paper);
  const spec: PaperSpec = {
    omote: ns.omote,
    names: ns.names,
    company: ns.company,
    musubi: (MUSUBI_IDS.includes(ns.musubi as Musubi) ? ns.musubi : preset.musubi) as Musubi,
    color: (COLOR_IDS.includes(ns.color as MizuhikiColor) ? ns.color : preset.color) as MizuhikiColor,
    noshi: ns.noshi,
    usuzumi: ns.usuzumi,
  };
  const label = `のし紙（${paper.label}）: 表書き「${spec.omote || 'なし'}」、名前「${ns.names.filter(Boolean).join('・') || 'なし'}」、${COLORS[spec.color].label}の${MUSUBI[spec.musubi].label}${spec.noshi ? '、のしあり' : ''}`;

  // 印刷する紙の大きさ（@page）と、印刷時にのし紙だけを出す印
  useEffect(() => {
    let el = document.getElementById('noshi-page') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'noshi-page';
      document.head.append(el);
    }
    el.textContent = pageCss(paper);
  }, [paper.id]);
  useEffect(() => {
    document.body.classList.add('print-noshi');
    return () => {
      document.body.classList.remove('print-noshi');
      document.getElementById('noshi-page')?.remove();
    };
  }, []);

  const pick = (id: string) => {
    const p = presetById(id) ?? NOSHI_PRESETS[0];
    setNs({ preset: p.id, omote: p.omote, musubi: p.musubi, color: p.color, noshi: p.noshi, usuzumi: false });
  };
  const namesText = ns.names.join('\n');
  const printRoot = typeof document !== 'undefined' ? document.getElementById('print-root') : null;

  return (
    <div class="stack">
      <div class="noshi-layout">
        <div class="stack">
          <Card title="のし紙の内容">
            <SelectField label="用途" value={preset.id} options={NOSHI_PRESETS.map((p) => ({ v: p.id, label: p.label, group: p.group }))} groups onChange={pick} testId="preset" />
            <TextField id="noshi-omote" label="表書き" value={ns.omote} onInput={(v) => setNs({ omote: v })} testId="noshi-omote" maxLength={12} hint="水引の上に大きく入ります（例: 御祝・内祝・志）" />
            <div class="field">
              <label for="noshi-names">名前（連名は 1 行に 1 人。上の行ほど右＝目上）</label>
              <textarea id="noshi-names" rows={3} value={namesText} data-testid="noshi-names" maxLength={100} aria-describedby="noshi-names-h" onInput={(e) => setNs({ names: (e.target as HTMLTextAreaElement).value.split('\n').slice(0, 8) })} />
              <p class="field-hint" id="noshi-names-h">
                3 人まで並べます。4 人以上は 1 行目の人と「外一同」になります。
              </p>
            </div>
            <TextField label="会社名・肩書き（名前の右に小さく）" value={ns.company} onInput={(v) => setNs({ company: v })} testId="noshi-company" maxLength={30} />
          </Card>
          <Card title="紙と水引">
            <Seg label="紙の大きさ" name="paper" value={paper.id} options={(Object.keys(PAPERS) as PaperId[]).map((id) => ({ v: id, label: PAPERS[id].label }))} onChange={(v) => setNs({ paper: v })} wrap testId="paper" />
            <div class="grid2">
              <SelectField label="水引の色" value={spec.color} options={COLOR_IDS.map((c) => ({ v: c, label: `${COLORS[c].label}（${COLORS[c].use}）` }))} onChange={(v) => setNs({ color: v })} testId="noshi-color" />
              <SelectField label="結び方" value={spec.musubi} options={MUSUBI_IDS.map((m) => ({ v: m, label: MUSUBI[m].label }))} onChange={(v) => setNs({ musubi: v })} testId="noshi-musubi" />
            </div>
            <div class="checks">
              <Check label="のし（右上の飾り）をつける" checked={ns.noshi} onChange={(v) => setNs({ noshi: v })} testId="noshi-mark" />
              <Check label="薄墨で書く（通夜・葬儀）" checked={ns.usuzumi} onChange={(v) => setNs({ usuzumi: v })} testId="noshi-usuzumi" />
            </div>
            {ns.noshi && ['kokubyaku', 'sougin', 'kiiro'].includes(spec.color) && (
              <p class="note note-warn small" data-testid="noshi-chouji-warn">
                弔事（黒白・双銀・黄白）には、のしをつけないのが一般的です。
              </p>
            )}
          </Card>
        </div>
        <Card title="仕上がり" class="preview-card" testId="preview">
          <div class="preview">
            <NoshiPaper paper={paper} spec={spec} label={label} />
          </div>
          <div class="actions">
            <button
              type="button"
              class="btn primary"
              data-testid="print"
              onClick={() => {
                app.notify('印刷の画面を開きます。用紙を同じ大きさ・余白なし・倍率 100% にしてください');
                setTimeout(() => window.print(), 80);
              }}
            >
              <span aria-hidden="true">🖨</span> 印刷する・PDF に保存
            </button>
          </div>
          <ul class="small tips">
            <li>印刷画面で用紙サイズを「{paper.id === 'tanzaku' ? 'A4' : paper.id}」、余白を「なし」、倍率を「100%（実際のサイズ）」にします。</li>
            <li>「送信先」を「PDF に保存」にすると PDF になります。コンビニのプリントにも使えます。</li>
            {paper.id === 'tanzaku' && <li>短冊は点線で切り分けます（60×200mm が 3 枚）。</li>}
          </ul>
        </Card>
      </div>
      {printRoot &&
        createPortal(
          <div class="print-sheets" aria-hidden="true">
            <NoshiPaper paper={paper} spec={spec} label={label} />
          </div>,
          printRoot,
        )}
    </div>
  );
}
