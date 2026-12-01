import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ALGOS, HMAC_ALGOS, WEAK, compareChecksum, digest, formatDigest, hashFile, hmac, type Algo, type OutFormat } from '../lib/hash.ts';
import { Base64Error, base64ToBytes, base64ToText, fromHex, textToBase64, toHex, utf8 } from '../lib/encoding.ts';
import { Check, Select, type Ctx } from './ui.tsx';

const OUT_OPTIONS: { id: OutFormat; label: string }[] = [
  { id: 'hex', label: '16 進（小文字）' },
  { id: 'HEX', label: '16 進（大文字）' },
  { id: 'base64', label: 'Base64' },
];

function DigestTable(p: { ctx: Ctx; results: Partial<Record<Algo, Uint8Array>>; out: OutFormat; focus?: Algo | null; algos?: Algo[]; label: string }) {
  return (
    <table class="digests">
      <caption class="sr-only">{p.label}</caption>
      <tbody>
        {(p.algos ?? ALGOS).map((a) => {
          const r = p.results[a];
          const v = r ? formatDigest(r, p.out) : '';
          return (
            <tr key={a} class={p.focus === a ? 'focus' : ''} data-algo={a}>
              <th scope="row">
                {a}
                {WEAK.includes(a) && <small class="weak">安全性なし</small>}
              </th>
              <td>
                <code data-testid={`digest-${a}`}>{v || '…'}</code>
              </td>
              <td>
                <button type="button" class="btn-copy" disabled={!v} aria-label={`${a} をコピー`} onClick={() => p.ctx.copy(v, a)}>
                  コピー
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Compare(p: { id: string; results: Partial<Record<Algo, Uint8Array>>; ready: boolean }) {
  const [exp, setExp] = useState('');
  const r = useMemo(() => compareChecksum(exp, p.results), [exp, p.results]);
  return (
    <div class="field compare">
      <label for={p.id}>照合する値（配布元のチェックサムを貼りつけ）</label>
      <input id={p.id} type="text" value={exp} autocomplete="off" spellcheck={false} placeholder="16 進または Base64。種類は長さで自動判別" onInput={(e) => setExp(e.currentTarget.value)} />
      {exp.trim() && p.ready && (
        <p class={`verdict ${r.match ? 'ok' : 'ng'}`} role="status" data-testid={`${p.id}-verdict`}>
          {r.match ? `✓ 一致しました（${r.algo}）` : r.algo ? `✗ 一致しません（${r.algo} として比べました）` : '✗ どのハッシュとも一致しません'}
        </p>
      )}
    </div>
  );
}

// ---------- 文字列のハッシュ ----------

export function HashTool({ ctx }: { ctx: Ctx }) {
  const [text, setText] = useState('');
  const [results, setResults] = useState<Partial<Record<Algo, Uint8Array>>>({});
  const [focus] = useState<Algo>(() => {
    const a = new URLSearchParams(ctx.init).get('algo');
    return a && (ALGOS as string[]).includes(a) ? (a as Algo) : 'SHA-256';
  });
  useEffect(() => {
    let alive = true;
    const data = utf8(text);
    Promise.all(ALGOS.map(async (a) => [a, await digest(a, data)] as const)).then((rs) => {
      if (alive) setResults(Object.fromEntries(rs));
    });
    return () => {
      alive = false;
    };
  }, [text]);
  return (
    <div class="tool" id="tool-hash">
      <section class="card result-card" aria-labelledby="hs-h">
        <h2 id="hs-h" class="card-h">文字列のハッシュ値</h2>
        <div class="field">
          <label for="hs-input">ハッシュを計算する文字列（UTF-8）</label>
          <textarea id="hs-input" rows={4} value={text} spellcheck={false} onInput={(e) => setText(e.currentTarget.value)} />
          <small class="hint">入力するそばから計算します。改行や末尾の空白も含めて計算します。</small>
        </div>
        <DigestTable ctx={ctx} results={results} out={ctx.s.hashOut} focus={focus} label="文字列のハッシュ値" />
        <Select id="hs-out" label="表示の形式" value={ctx.s.hashOut} options={OUT_OPTIONS} onChange={(v) => ctx.set({ hashOut: v })} />
        <Compare id="hs-compare" results={results} ready={Object.keys(results).length > 0} />
        <p class="note">MD5 と SHA-1 は衝突（同じハッシュになる別のデータ）が見つかっており、改ざん防止・パスワードの保存・署名には使えません。ファイルの照合や古いシステムとの互換用にとどめ、新しく使うなら SHA-256 以上を選んでください。</p>
      </section>
    </div>
  );
}

// ---------- ファイルのハッシュ ----------

const fmtSize = (n: number) => (n < 1024 ? `${n} バイト` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`);

export function FileTool({ ctx }: { ctx: Ctx }) {
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<Partial<Record<Algo, Uint8Array>>>({});
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const job = useRef(0);

  const run = async (f: File) => {
    const id = ++job.current;
    setFile(f);
    setResults({});
    setErr('');
    setProgress(0);
    if (f.size > 2 * 1073741824) {
      setErr('2 GB を超えるファイルは、ブラウザのメモリに収まらないため計算できません。');
      return;
    }
    setBusy(true);
    try {
      const r = await hashFile(f, ALGOS, (x) => id === job.current && setProgress(x));
      if (id === job.current) setResults(r);
    } catch {
      if (id === job.current) setErr('ファイルを読めませんでした。もう一度選んでください。');
    } finally {
      if (id === job.current) setBusy(false);
    }
  };

  return (
    <div class="tool" id="tool-file">
      <section class="card result-card" aria-labelledby="fh-h">
        <h2 id="fh-h" class="card-h">ファイルのハッシュ値（チェックサム）</h2>
        <p class="privacy-banner" role="note">
          <strong>
            <span aria-hidden="true">🔒 </span>ファイルはアップロードしません。</strong>この端末の中で読みこんで計算します。
        </p>
        <div
          class={`drop${drag ? ' over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const f = e.dataTransfer?.files[0];
            if (f) void run(f);
          }}
        >
          <p>ここにファイルをドラッグ＆ドロップ</p>
          <button type="button" class="btn primary" onClick={() => input.current?.click()}>
            ファイルを選ぶ
          </button>
          <input
            ref={input}
            id="fh-file"
            type="file"
            class="sr-only"
            aria-label="ハッシュを計算するファイル"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) void run(f);
              e.currentTarget.value = '';
            }}
          />
        </div>
        {file && (
          <p class="file-info" data-testid="file-info">
            {file.name}（{fmtSize(file.size)}）
          </p>
        )}
        {busy && <progress max={1} value={progress} aria-label="計算の進み具合" />}
        {err && (
          <p class="error" role="alert">
            {err}
          </p>
        )}
        {file && !err && <DigestTable ctx={ctx} results={results} out={ctx.s.hashOut} label="ファイルのハッシュ値" focus="SHA-256" />}
        <Select id="fh-out" label="表示の形式" value={ctx.s.hashOut} options={OUT_OPTIONS} onChange={(v) => ctx.set({ hashOut: v })} />
        <Compare id="fh-compare" results={results} ready={!!file && !busy && Object.keys(results).length > 0} />
        <p class="note">ダウンロードしたファイルが壊れていないか・すり替えられていないかを、配布元が公開しているチェックサム（SHA-256 など）と照らし合わせて確かめられます。</p>
      </section>
    </div>
  );
}

// ---------- HMAC ----------

export function HmacTool({ ctx }: { ctx: Ctx }) {
  const [msg, setMsg] = useState('');
  const [key, setKey] = useState('');
  const [keyHex, setKeyHex] = useState(false);
  const [out, setOut] = useState('');
  const [err, setErr] = useState('');
  const algo = ctx.s.hmacAlgo;
  useEffect(() => {
    let alive = true;
    const k = keyHex ? fromHex(key) : utf8(key);
    if (!k) {
      setErr('鍵を 16 進（0〜9・a〜f の 2 文字ずつ）で入れてください。');
      setOut('');
      return;
    }
    setErr('');
    hmac(algo, k, utf8(msg)).then((r) => alive && setOut(formatDigest(r, ctx.s.hashOut)));
    return () => {
      alive = false;
    };
  }, [msg, key, keyHex, algo, ctx.s.hashOut]);
  return (
    <div class="tool" id="tool-hmac">
      <section class="card result-card" aria-labelledby="hm-h">
        <h2 id="hm-h" class="card-h">HMAC（鍵つきハッシュ）</h2>
        <div class="field">
          <label for="hm-msg">メッセージ（UTF-8）</label>
          <textarea id="hm-msg" rows={3} value={msg} spellcheck={false} onInput={(e) => setMsg(e.currentTarget.value)} />
        </div>
        <div class="field">
          <label for="hm-key">秘密鍵</label>
          <input id="hm-key" type="text" value={key} autocomplete="off" spellcheck={false} onInput={(e) => setKey(e.currentTarget.value)} />
          <Check label="鍵を 16 進で入れる" checked={keyHex} onChange={setKeyHex} />
          <small class="hint">鍵は保存しません。ページを閉じると消えます。</small>
        </div>
        <div class="row2">
          <Select id="hm-algo" label="ハッシュ関数" value={algo} options={HMAC_ALGOS.map((a) => ({ id: a, label: `HMAC-${a}` }))} onChange={(v) => ctx.set({ hmacAlgo: v })} />
          <Select id="hm-out" label="表示の形式" value={ctx.s.hashOut} options={OUT_OPTIONS} onChange={(v) => ctx.set({ hashOut: v })} />
        </div>
        {err ? (
          <p class="error" role="alert">
            {err}
          </p>
        ) : (
          <div class="output">
            <code data-testid="hmac-out">{out || '…'}</code>
            <button type="button" class="btn-copy" disabled={!out} aria-label="HMAC をコピー" onClick={() => ctx.copy(out, `HMAC-${algo}`)}>
              コピー
            </button>
          </div>
        )}
        <p class="note">Webhook の署名の確認や API の認証（署名つきリクエスト）の動作確認に使えます。計算は Web Crypto API（ブラウザ標準の暗号機能）で行います。</p>
      </section>
    </div>
  );
}

// ---------- Base64 ----------

export function Base64Tool({ ctx }: { ctx: Ctx }) {
  const [mode, setMode] = useState<'enc' | 'dec'>('enc');
  const [url, setUrl] = useState(false);
  const [input, setInput] = useState('');
  const res = useMemo(() => {
    if (!input) return { out: '', err: '' };
    try {
      if (mode === 'enc') return { out: textToBase64(input, url), err: '' };
      return { out: base64ToText(input), err: '' };
    } catch (e) {
      if (e instanceof Base64Error && mode === 'dec') {
        // 文字として読めないときは 16 進で見せる
        try {
          const b = base64ToBytes(input);
          return { out: '', err: `${e.message}（${b.length} バイト。16 進: ${toHex(b.subarray(0, 64))}${b.length > 64 ? '…' : ''}）` };
        } catch {
          return { out: '', err: e.message };
        }
      }
      return { out: '', err: e instanceof Error ? e.message : String(e) };
    }
  }, [input, mode, url]);
  return (
    <div class="tool" id="tool-base64">
      <section class="card result-card" aria-labelledby="b64-h">
        <h2 id="b64-h" class="card-h">Base64 エンコード・デコード</h2>
        <div class="seg" role="radiogroup" aria-label="変換の向き">
          <button type="button" role="radio" aria-checked={mode === 'enc'} onClick={() => setMode('enc')}>
            エンコード（文字 → Base64）
          </button>
          <button type="button" role="radio" aria-checked={mode === 'dec'} onClick={() => setMode('dec')}>
            デコード（Base64 → 文字）
          </button>
        </div>
        <div class="field">
          <label for="b64-in">{mode === 'enc' ? '変換する文字（UTF-8）' : 'Base64 の文字列'}</label>
          <textarea id="b64-in" rows={4} value={input} spellcheck={false} onInput={(e) => setInput(e.currentTarget.value)} />
        </div>
        {mode === 'enc' ? <Check label="URL セーフ（+ / を - _ に、= を付けない）" checked={url} onChange={setUrl} /> : <p class="hint">通常・URL セーフのどちらも、改行や = の省略があっても読めます。</p>}
        <div class="field">
          <label for="b64-out">結果</label>
          <textarea id="b64-out" rows={4} value={res.out} readOnly spellcheck={false} />
        </div>
        {res.err && (
          <p class="error" role="alert">
            {res.err}
          </p>
        )}
        <div class="actions">
          <button type="button" class="btn primary" disabled={!res.out} onClick={() => ctx.copy(res.out, '結果')}>
            結果をコピー
          </button>
          <button
            type="button"
            class="btn"
            disabled={!res.out}
            onClick={() => {
              setInput(res.out);
              setMode(mode === 'enc' ? 'dec' : 'enc');
            }}
          >
            ⇅ 入れかえる
          </button>
          <button type="button" class="btn" disabled={!input} onClick={() => setInput('')}>
            クリア
          </button>
        </div>
        <p class="note">Base64 は暗号ではありません。だれでも元に戻せるので、パスワードや秘密の情報を隠す目的には使えません。</p>
      </section>
    </div>
  );
}
