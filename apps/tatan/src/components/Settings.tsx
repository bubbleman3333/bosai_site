import { useEffect, useRef } from 'preact/hooks';
import type { FontSize, Settings, Theme } from '../lib/storage.ts';

type Props = { open: boolean; settings: Settings; onChange: (s: Settings) => void; onClose: () => void };

export function SettingsDialog({ open, settings: s, onChange, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close();
  }, [open]);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...s, [k]: v });
  const radio = <K extends keyof Settings>(k: K, name: string, opts: [Settings[K], string][]) => (
    <fieldset class="seg">
      <legend>{name}</legend>
      {opts.map(([v, label]) => (
        <label key={String(v)} class={s[k] === v ? 'is-on' : ''}>
          <input type="radio" name={`set-${String(k)}`} checked={s[k] === v} onChange={() => set(k, v)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
  const check = (k: 'sound' | 'adapt' | 'showRomaji' | 'showKeyboard', label: string) => (
    <label class="chk">
      <input type="checkbox" checked={s[k]} onChange={(e) => set(k, (e.currentTarget as HTMLInputElement).checked)} />
      {label}
    </label>
  );
  return (
    <dialog ref={ref} class="dlg" aria-labelledby="set-h" onClose={onClose} onCancel={onClose}>
      <h2 id="set-h">設定</h2>
      <div class="set-grid">
        {check('sound', '効果音（打鍵・ミス・終了）')}
        {check('showRomaji', 'ローマ字ガイドを表示')}
        {check('showKeyboard', '画面のキーボードを表示')}
        {check('adapt', 'ガイドを自分の打ち方に合わせる（shi と打てば shi と表示）')}
        {radio('fontSize', '文字の大きさ', [
          ['s', '小'],
          ['m', '中'],
          ['l', '大'],
          ['xl', '特大'],
        ] as [FontSize, string][])}
        {radio('theme', '画面の色', [
          ['auto', '端末に合わせる'],
          ['light', 'ライト'],
          ['dark', 'ダーク'],
        ] as [Theme, string][])}
        {radio('layout', 'キーボードの配列', [
          ['jis', 'JIS（日本語）'],
          ['us', 'US（英語）'],
        ])}
        {radio('style', 'ローマ字ガイドの表記', [
          ['kunrei', '短い打ち方（si・tu）'],
          ['hepburn', 'ヘボン式（shi・tsu）'],
        ])}
      </div>
      <p class="hint">どの打ち方でも正解になります。ガイドの表示だけが変わります。</p>
      <form method="dialog" class="dlg-actions">
        <button class="btn btn-primary" type="submit">
          閉じる
        </button>
      </form>
    </dialog>
  );
}
