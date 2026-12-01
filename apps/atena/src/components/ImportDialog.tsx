import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ENC_LABEL, decodeAuto, type Enc } from '../lib/charset.ts';
import { contactsFromJson } from '../lib/contacts.ts';
import { parseCsv } from '../lib/csv.ts';
import { guessMapping, looksLikeHeader, rowsToContacts, type Mapping } from '../lib/mapping.ts';
import { SAMPLE_CSV } from '../lib/samples.ts';
import { FIELDS, type Contact, type FieldKey } from '../lib/types.ts';

type Source = { name: string; bytes?: Uint8Array; text?: string };

export function ImportDialog({ onClose, onDone, hasContacts }: { onClose: () => void; onDone: (list: Contact[], mode: 'append' | 'replace', note: string) => void; hasContacts: boolean }) {
  const [src, setSrc] = useState<Source | null>(null);
  const [force, setForce] = useState<Enc | ''>('');
  const [paste, setPaste] = useState('');
  const [header, setHeader] = useState(true);
  const [map, setMap] = useState<Mapping>({});
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // ダイアログの外にフォーカスが出ないように、開いたら最初のボタンへ。Esc で閉じる
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('button, input, textarea')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, textarea, summary')].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, []);

  const decoded = useMemo(() => {
    if (!src) return null;
    if (src.text !== undefined) return { text: src.text, enc: null as Enc | null, lossy: false };
    const d = decodeAuto(src.bytes!, force || undefined);
    return { text: d.text, enc: d.enc, lossy: d.lossy };
  }, [src, force]);
  const rows = useMemo(() => (decoded ? parseCsv(decoded.text) : []), [decoded]);
  const width = Math.max(0, ...rows.slice(0, 50).map((r) => r.length));
  const colName = (i: number) => (header && rows[0]?.[i]?.trim() ? `${i + 1} 列目「${rows[0][i].trim()}」` : `${i + 1} 列目`);

  useEffect(() => {
    if (!rows.length) return;
    const h = looksLikeHeader(rows[0]);
    setHeader(h);
    if (h) setMap(guessMapping(rows[0]));
    else {
      // 見出しが無いときは「氏名・郵便番号・住所1・住所2」の順と仮定
      setMap({ name: 0, zip: 1, addr1: 2, addr2: 3 });
    }
  }, [rows]);

  const preview = useMemo(() => (rows.length ? rowsToContacts(rows, map, header) : []), [rows, map, header]);

  const readFile = async (f: File) => {
    setErr('');
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (/\.json$/i.test(f.name) || f.type === 'application/json') {
      try {
        const list = contactsFromJson(JSON.parse(new TextDecoder().decode(bytes)));
        onDone(list, mode, `${f.name} から ${list.length} 件を読み込みました`);
      } catch {
        setErr('JSON を読み込めませんでした。Atena で書き出した JSON を選んでください。');
      }
      return;
    }
    if (/\.(xlsx|xls|numbers)$/i.test(f.name)) {
      setErr('Excel のファイル（.xlsx）はそのままでは読めません。Excel の「名前を付けて保存」で CSV にするか、セルをコピーして下の欄に貼り付けてください。');
      return;
    }
    setForce('');
    setSrc({ name: f.name, bytes });
  };

  const fields = FIELDS.filter((f) => f.key !== 'note');
  const used = (k: FieldKey) => map[k];

  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="imp-h" ref={box}>
        <div class="modal-head">
          <h2 id="imp-h">住所録の取り込み</h2>
          <button type="button" class="btn sm ghost" onClick={onClose} aria-label="閉じる">
            ✕
          </button>
        </div>
        {!src ? (
          <div class="imp-start">
            <div
              class={`drop${drag ? ' on' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer?.files?.[0];
                if (f) readFile(f);
              }}
            >
              <p>CSV（Excel で保存したもの）か、Atena で書き出した JSON をここにドロップ</p>
              <button type="button" class="btn primary" onClick={() => fileRef.current?.click()}>
                ファイルを選ぶ
              </button>
              <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.json,text/csv,application/json" class="sr-only" tabIndex={-1} aria-hidden="true" data-testid="file" onChange={(e) => {
                const f = (e.target as HTMLInputElement).files?.[0];
                if (f) readFile(f);
                (e.target as HTMLInputElement).value = '';
              }} />
              <p class="hint">文字コード（UTF-8・Shift_JIS など）は自動で見分けます。ファイルは外部に送信しません。</p>
            </div>
            <div class="field wide">
              <label for="paste">または、Excel の表をコピーして貼り付け（見出しの行も含めて）</label>
              <textarea id="paste" rows={5} value={paste} onInput={(e) => setPaste((e.target as HTMLTextAreaElement).value)} placeholder={'氏名\t郵便番号\t住所\n山田 太郎\t102-0082\t東京都千代田区一番町12-3'} data-testid="paste" />
            </div>
            <div class="row-actions">
              <button type="button" class="btn" disabled={!paste.trim()} onClick={() => setSrc({ name: '貼り付け', text: paste })}>
                貼り付けた内容を読む
              </button>
              <button type="button" class="btn ghost" onClick={() => setSrc({ name: '例の CSV', text: SAMPLE_CSV })}>
                例の CSV で試す
              </button>
            </div>
            {err && (
              <p class="err" role="alert">
                {err}
              </p>
            )}
          </div>
        ) : (
          <div class="imp-map">
            <p class="imp-src">
              <b>{src.name}</b>
              {decoded?.enc && <> ・文字コード: {ENC_LABEL[decoded.enc]}{force ? '（指定）' : '（自動判定）'}</>} ・{rows.length} 行
            </p>
            {decoded?.lossy && (
              <p class="err" role="alert">
                読めない文字があります。文字コードを選び直してください。
              </p>
            )}
            <div class="imp-opts">
              {src.bytes && (
                <div class="field">
                  <label for="enc">文字コード</label>
                  <select id="enc" value={force} onChange={(e) => setForce((e.target as HTMLSelectElement).value as Enc | '')} data-testid="enc">
                    <option value="">自動</option>
                    {(Object.keys(ENC_LABEL) as Enc[]).map((k) => (
                      <option key={k} value={k}>
                        {ENC_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <label class="check inline">
                <input type="checkbox" checked={header} onChange={(e) => setHeader((e.target as HTMLInputElement).checked)} /> 1 行目は見出し
              </label>
            </div>
            <fieldset class="mapping">
              <legend>列の対応（違っていれば選び直してください）</legend>
              <div class="map-grid">
                {fields.map((f) => (
                  <div class="field" key={f.key}>
                    <label for={`m-${f.key}`}>{f.label}</label>
                    <select
                      id={`m-${f.key}`}
                      data-testid={`map-${f.key}`}
                      value={used(f.key) === undefined ? '' : String(used(f.key))}
                      onChange={(e) => {
                        const v = (e.target as HTMLSelectElement).value;
                        const next = { ...map };
                        if (v === '') delete next[f.key];
                        else next[f.key] = Number(v);
                        setMap(next);
                      }}
                    >
                      <option value="">（使わない）</option>
                      {Array.from({ length: width }, (_, i) => (
                        <option key={i} value={String(i)}>
                          {colName(i)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <p class="hint">姓と名、都道府県・市区町村・住所 1 のように分かれた列は、取り込むときにつなげます。</p>
            </fieldset>
            <h3 class="imp-h3">取り込む内容（最初の 5 件）</h3>
            <div class="table-scroll">
              <table class="imp-preview" data-testid="imp-preview">
                <thead>
                  <tr>
                    <th scope="col">宛名</th>
                    <th scope="col">郵便番号</th>
                    <th scope="col">住所</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 5).map((c) => (
                    <tr key={c.id}>
                      <td>
                        {[c.company, c.name].filter(Boolean).join(' ')} {c.honorific}
                        {c.joint.length ? `・${c.joint.map((j) => j.name).join('・')}` : ''}
                      </td>
                      <td>{c.zip}</td>
                      <td>
                        {c.addr1} {c.addr2}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasContacts && (
              <fieldset class="seg">
                <legend>今の住所録に</legend>
                <div class="seg-opts">
                  <label class={mode === 'append' ? 'on' : ''}>
                    <input type="radio" name="imp-mode" checked={mode === 'append'} onChange={() => setMode('append')} />
                    <span>追加する</span>
                  </label>
                  <label class={mode === 'replace' ? 'on' : ''}>
                    <input type="radio" name="imp-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                    <span>置き換える</span>
                  </label>
                </div>
              </fieldset>
            )}
            <div class="row-actions">
              <button type="button" class="btn ghost" onClick={() => setSrc(null)}>
                戻る
              </button>
              <button type="button" class="btn primary" disabled={!preview.length} onClick={() => onDone(preview, mode, `${preview.length} 件を取り込みました`)} data-testid="do-import">
                {preview.length} 件を取り込む
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
