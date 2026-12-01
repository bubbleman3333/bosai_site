import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { decodeImageData, type Decoded } from '../lib/decode.ts';
import { copyText, download } from '../lib/files.ts';
import { parseContent, PARSED_LABEL, splitUrl, type Parsed } from '../lib/parse.ts';
import { Icon } from './ui.tsx';

type Result = { id: number; source: string; text: string | null; parsed: Parsed | null; at: Date; thumb?: string };

/** 画像（Blob・画像要素）から QR を探す。大きすぎる・小さすぎる画像は数段階の大きさで試す */
export async function decodeSource(src: ImageBitmap | HTMLImageElement | HTMLVideoElement): Promise<Decoded | null> {
  const w = 'videoWidth' in src ? src.videoWidth : 'naturalWidth' in src ? src.naturalWidth : src.width;
  const h = 'videoHeight' in src ? src.videoHeight : 'naturalHeight' in src ? src.naturalHeight : src.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const longest = Math.max(w, h);
  const targets = [...new Set([Math.min(longest, 1400), 900, 600, 400, 300, 240, Math.min(longest * 2, 1200)])].filter((t) => t <= Math.max(longest * 2, 400));
  for (const t of targets) {
    const k = t / longest;
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(src, 0, 0, c.width, c.height);
    const r = decodeImageData(ctx.getImageData(0, 0, c.width, c.height));
    if (r) return r;
  }
  return null;
}

async function decodeBlob(b: Blob): Promise<Decoded | null> {
  let bmp: ImageBitmap | HTMLImageElement;
  try {
    bmp = await createImageBitmap(b);
  } catch {
    // SVG などは <img> 経由で
    const url = URL.createObjectURL(b);
    try {
      bmp = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
    } catch {
      URL.revokeObjectURL(url);
      throw new Error('画像として読み込めませんでした');
    }
  }
  return decodeSource(bmp);
}

let nextId = 1;

export function Read(props: { active: boolean; toast: (m: string, k?: 'ok' | 'err') => void; onUse: (text: string) => void }) {
  const [results, setResults] = useState<Result[]>([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const add = (r: Omit<Result, 'id' | 'at'>) => setResults((prev) => [{ ...r, id: nextId++, at: new Date() }, ...prev].slice(0, 30));

  const readBlobs = async (blobs: { blob: Blob; name: string }[]) => {
    if (!blobs.length) return;
    setBusy(true);
    let found = 0;
    for (const { blob, name } of blobs) {
      if (!blob.type.startsWith('image/')) {
        add({ source: name, text: null, parsed: null });
        continue;
      }
      try {
        const d = await decodeBlob(blob);
        if (d) found += 1;
        add({ source: name, text: d?.text ?? null, parsed: d ? parseContent(d.text) : null, thumb: URL.createObjectURL(blob) });
      } catch {
        add({ source: name, text: null, parsed: null });
      }
    }
    setBusy(false);
    props.toast(found ? `${found} 件の QR コードを読み取りました` : 'QR コードが見つかりませんでした', found ? 'ok' : 'err');
  };

  // 貼り付け（Ctrl+V）
  useEffect(() => {
    if (!props.active) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = [...(e.clipboardData?.items ?? [])].filter((i) => i.kind === 'file' && i.type.startsWith('image/'));
      if (!items.length) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      readBlobs(items.map((i, k) => ({ blob: i.getAsFile()!, name: `貼り付けた画像${items.length > 1 ? ` ${k + 1}` : ''}` })).filter((x) => x.blob));
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [props.active]);

  const pasteButton = async () => {
    try {
      const items = await navigator.clipboard.read();
      const blobs: { blob: Blob; name: string }[] = [];
      for (const it of items) {
        const type = it.types.find((t) => t.startsWith('image/'));
        if (type) blobs.push({ blob: await it.getType(type), name: '貼り付けた画像' });
      }
      if (!blobs.length) props.toast('クリップボードに画像がありません。スクリーンショットをコピーしてからお試しください', 'err');
      else readBlobs(blobs);
    } catch {
      props.toast('クリップボードを読めませんでした。Ctrl+V（⌘+V）で貼り付けてください', 'err');
    }
  };

  return (
    <div class="read">
      <div
        class={`drop${drag ? ' over' : ''}`}
        data-testid="drop"
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          readBlobs([...(e.dataTransfer?.files ?? [])].map((f) => ({ blob: f, name: f.name })));
        }}
      >
        <p class="drop-title">QR コードの画像をここにドラッグ、または</p>
        <div class="read-btns">
          <button type="button" class="btn primary" onClick={() => fileRef.current?.click()}>
            {Icon.image}画像を選ぶ
          </button>
          <button type="button" class="btn" onClick={pasteButton}>
            {Icon.paste}貼り付けて読み取る
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple class="sr-only" tabIndex={-1} aria-label="QR コードの画像を選ぶ" data-testid="read-file" onChange={(e) => {
          const input = e.target as HTMLInputElement;
          readBlobs([...(input.files ?? [])].map((f) => ({ blob: f, name: f.name })));
          input.value = '';
        }} />
        <p class="hint">スクリーンショットをコピーして Ctrl+V（Mac は ⌘+V）でも読み取れます。画像は外部に送信しません。</p>
      </div>
      <Camera active={props.active} onFound={(text) => add({ source: 'カメラ', text, parsed: parseContent(text) })} toast={props.toast} />
      {busy && <p class="busy" role="status">読み取っています…</p>}
      <section aria-labelledby="results-h" class="results">
        <div class="results-head">
          <h2 id="results-h" class="panel-h">
            読み取り結果{results.length ? `（${results.length} 件）` : ''}
          </h2>
          {results.length > 0 && (
            <button type="button" class="btn small ghost" onClick={() => setResults([])}>
              結果を消す
            </button>
          )}
        </div>
        {results.length === 0 ? (
          <p class="hint">まだ読み取っていません。</p>
        ) : (
          <ol class="result-list">
            {results.map((r) => (
              <li key={r.id}>
                <ResultCard r={r} toast={props.toast} onUse={props.onUse} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Camera(props: { active: boolean; onFound: (text: string) => void; toast: (m: string, k?: 'ok' | 'err') => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [continuous, setContinuous] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const last = useRef<{ text: string; at: number } | null>(null);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
  };

  const start = async (id = deviceId) => {
    setMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg('このブラウザではカメラを使えません（https のページで開いているか確認してください）。画像の読み取りをお使いください。');
      return;
    }
    try {
      stop();
      const s = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current = s;
      const v = videoRef.current!;
      v.srcObject = s;
      await v.play().catch(() => undefined);
      setOn(true);
      const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      setDevices(list);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setMsg(
        name === 'NotAllowedError'
          ? 'カメラの使用が許可されていません。ブラウザのアドレスバーのカメラのアイコンなどから許可してください。'
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? 'カメラが見つかりませんでした。'
            : 'カメラを起動できませんでした。ほかのアプリがカメラを使っていないか確認してください。',
      );
    }
  };

  // 読み取りのループ
  useEffect(() => {
    if (!on) return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      if (stopped) return;
      const v = videoRef.current;
      if (v && v.readyState >= 2) {
        const r = await decodeSource(v);
        if (r && !stopped) {
          const now = Date.now();
          if (!(last.current && last.current.text === r.text && now - last.current.at < 4000)) {
            last.current = { text: r.text, at: now };
            props.onFound(r.text);
            navigator.vibrate?.(60);
            props.toast('QR コードを読み取りました');
            if (!continuous) {
              stop();
              return;
            }
          }
        }
      }
      timer = window.setTimeout(tick, 180);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [on, continuous]);

  // タブを離れたらカメラを止める
  useEffect(() => {
    if (!props.active) stop();
  }, [props.active]);
  useEffect(() => stop, []);

  return (
    <section class="camera" aria-labelledby="camera-h">
      <h2 id="camera-h" class="sr-only">
        カメラで読み取る
      </h2>
      <div class="camera-bar">
        {on ? (
          <button type="button" class="btn" onClick={stop}>
            カメラを止める
          </button>
        ) : (
          <button type="button" class="btn primary" onClick={() => start()}>
            {Icon.camera}カメラで読み取る
          </button>
        )}
        <label class="inline-check">
          <input type="checkbox" checked={continuous} onChange={(e) => setContinuous((e.target as HTMLInputElement).checked)} />
          続けて読み取る
        </label>
        {on && devices.length > 1 && (
          <label class="inline-select">
            カメラ
            <select
              value={deviceId}
              onChange={(e) => {
                const id = (e.target as HTMLSelectElement).value;
                setDeviceId(id);
                start(id);
              }}
            >
              <option value="">自動（背面）</option>
              {devices.map((d, i) => (
                <option value={d.deviceId} key={d.deviceId}>
                  {d.label || `カメラ ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div class="video-wrap" hidden={!on}>
        <video ref={videoRef} playsInline muted aria-label="カメラの映像" data-testid="video" />
        <div class="aim" aria-hidden="true" />
      </div>
      {on && <p class="hint">QR コードを枠の中に映してください。映像は保存・送信しません。</p>}
      {msg && (
        <p class="field-error" role="alert">
          {msg}
        </p>
      )}
    </section>
  );
}

function ResultCard(props: { r: Result; toast: (m: string, k?: 'ok' | 'err') => void; onUse: (text: string) => void }) {
  const { r } = props;
  const copy = async (t: string, what: string) => props.toast((await copyText(t)) ? `${what}をコピーしました` : 'コピーできませんでした', 'ok');
  if (!r.text || !r.parsed) {
    return (
      <article class="result fail" data-testid="result">
        <p class="result-src">{r.source}</p>
        <p>QR コードが見つかりませんでした。QR コードの部分を大きめに切り取った画像や、ピントの合った写真でお試しください。</p>
      </article>
    );
  }
  const p = r.parsed;
  return (
    <article class="result" data-testid="result" data-type={p.type}>
      <div class="result-head">
        {r.thumb && <img src={r.thumb} alt="" class="thumb" />}
        <div>
          <p class="result-src">
            {r.source}・{r.at.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
          <p class="type-badge">{PARSED_LABEL[p.type]}</p>
        </div>
      </div>
      <Body p={p} copy={copy} />
      <details class="raw">
        <summary>読み取った文字そのまま</summary>
        <pre data-testid="raw">{r.text}</pre>
      </details>
      <div class="row-btns">
        <button type="button" class="btn small" onClick={() => copy(r.text!, '読み取った文字')}>
          {Icon.copy}文字をコピー
        </button>
        <button type="button" class="btn small ghost" onClick={() => props.onUse(r.text!)}>
          この内容で QR コードを作る
        </button>
      </div>
    </article>
  );
}

function Body(props: { p: Parsed; copy: (t: string, what: string) => void }) {
  const { p, copy } = props;
  const [force, setForce] = useState(false);
  switch (p.type) {
    case 'url': {
      const s = splitUrl(p.url);
      const blocked = /^(javascript|data|file|vbscript):/i.test(p.url) || p.checks.some((c) => c.message.includes('開けません'));
      const danger = p.checks.some((c) => c.level === 'danger');
      return (
        <div class="url-check">
          <p class="url-line" data-testid="url-line">
            <span class="dim">{s.before}</span>
            <strong>{s.host}</strong>
            <span class="dim">{s.after}</span>
          </p>
          <p class="hint">太字が行き先のドメインです。知っているサイトか確認してから開いてください。</p>
          <ul class="checks">
            {p.checks.map((c) => (
              <li class={c.level} key={c.message}>
                {c.message}
              </li>
            ))}
          </ul>
          {!blocked &&
            (danger && !force ? (
              <button type="button" class="btn small danger" onClick={() => setForce(true)}>
                危険を理解したうえで開く…
              </button>
            ) : (
              <a class="btn small primary" href={p.url} target="_blank" rel="noopener noreferrer nofollow">
                このページを開く（新しいタブ）
              </a>
            ))}
        </div>
      );
    }
    case 'wifi':
      return (
        <dl class="kv">
          <dt>ネットワーク名</dt>
          <dd>
            <span data-testid="wifi-ssid">{p.ssid}</span>
            <button type="button" class="btn tiny" onClick={() => copy(p.ssid, 'ネットワーク名')}>
              コピー
            </button>
          </dd>
          <dt>暗号化</dt>
          <dd>{p.auth === 'nopass' ? 'なし' : p.auth}</dd>
          {p.auth !== 'nopass' && (
            <>
              <dt>パスワード</dt>
              <dd>
                <code data-testid="wifi-pass">{p.password}</code>
                <button type="button" class="btn tiny" onClick={() => copy(p.password, 'パスワード')}>
                  コピー
                </button>
              </dd>
            </>
          )}
          {p.hidden && (
            <>
              <dt>種類</dt>
              <dd>非表示のネットワーク</dd>
            </>
          )}
        </dl>
      );
    case 'contact':
      return (
        <>
          <dl class="kv">
            {p.name && (
              <>
                <dt>氏名</dt>
                <dd data-testid="contact-name">
                  {p.name}
                  {p.kana && <span class="dim">（{p.kana}）</span>}
                </dd>
              </>
            )}
            {p.org && (
              <>
                <dt>所属</dt>
                <dd>
                  {p.org} {p.title}
                </dd>
              </>
            )}
            {p.tels.map((t, i) => (
              <Fragment key={i}>
                <dt>電話</dt>
                <dd>
                  <a href={`tel:${t}`}>{t}</a>
                </dd>
              </Fragment>
            ))}
            {p.emails.map((m, i) => (
              <Fragment key={i}>
                <dt>メール</dt>
                <dd>{m}</dd>
              </Fragment>
            ))}
            {p.urls.map((u, i) => (
              <Fragment key={i}>
                <dt>URL</dt>
                <dd>{u}</dd>
              </Fragment>
            ))}
            {p.address && (
              <>
                <dt>住所</dt>
                <dd>{p.address}</dd>
              </>
            )}
            {p.note && (
              <>
                <dt>メモ</dt>
                <dd>{p.note}</dd>
              </>
            )}
          </dl>
          <button type="button" class="btn small primary" onClick={() => download(p.vcf, 'contact.vcf', 'text/vcard')}>
            連絡先を保存（.vcf）
          </button>
        </>
      );
    case 'email':
      return (
        <>
          <dl class="kv">
            <dt>宛先</dt>
            <dd>{p.to}</dd>
            {p.subject && (
              <>
                <dt>件名</dt>
                <dd>{p.subject}</dd>
              </>
            )}
            {p.body && (
              <>
                <dt>本文</dt>
                <dd class="pre">{p.body}</dd>
              </>
            )}
          </dl>
          <a class="btn small primary" href={`mailto:${p.to}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(p.body)}`}>
            メールアプリで開く
          </a>
        </>
      );
    case 'tel':
      return (
        <p>
          <a class="btn small primary" href={`tel:${p.tel}`}>
            {p.tel} に電話をかける
          </a>
        </p>
      );
    case 'sms':
      return (
        <>
          <dl class="kv">
            <dt>宛先</dt>
            <dd>{p.tel}</dd>
            {p.body && (
              <>
                <dt>本文</dt>
                <dd class="pre">{p.body}</dd>
              </>
            )}
          </dl>
          <a class="btn small primary" href={`sms:${p.tel}${p.body ? `?body=${encodeURIComponent(p.body)}` : ''}`}>
            SMS を開く
          </a>
        </>
      );
    case 'geo':
      return (
        <>
          <p>{p.lat !== null ? `緯度 ${p.lat}、経度 ${p.lng}` : p.query}</p>
          <a class="btn small primary" href={p.mapUrl} target="_blank" rel="noopener noreferrer nofollow">
            地図で開く（Google マップ）
          </a>
        </>
      );
    case 'event':
      return (
        <>
          <dl class="kv">
            <dt>予定</dt>
            <dd data-testid="event-title">{p.title}</dd>
            <dt>日時</dt>
            <dd>
              {p.start}
              {p.end && ` 〜 ${p.end}`}
            </dd>
            {p.location && (
              <>
                <dt>場所</dt>
                <dd>{p.location}</dd>
              </>
            )}
            {p.description && (
              <>
                <dt>説明</dt>
                <dd class="pre">{p.description}</dd>
              </>
            )}
          </dl>
          <button type="button" class="btn small primary" onClick={() => download(p.ics, 'event.ics', 'text/calendar')}>
            カレンダーに追加（.ics を保存）
          </button>
        </>
      );
    case 'text':
      return <p class="pre text-result">{p.text}</p>;
  }
}
