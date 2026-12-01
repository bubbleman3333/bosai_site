import { useEffect, useRef, useState } from 'preact/hooks';
import type { PhotoSpec } from '../lib/specs.ts';

/**
 * カメラで撮影する（getUserMedia）。映像は端末の中だけで使い、録画・送信はしない。
 * 画面は鏡のように表示するが、撮った写真は反転しない向きで渡す。
 */
export function Camera(props: { spec: PhotoSpec; onCapture: (c: HTMLCanvasElement) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [timer, setTimer] = useState(3);
  const [count, setCount] = useState(0);
  const tick = useRef(0);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  useEffect(() => {
    let alive = true;
    setReady(false);
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('このブラウザではカメラを使えません。「写真を選ぶ」から撮影済みの写真を読み込んでください。');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (!alive) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stop();
        stream.current = s;
        const v = video.current!;
        v.srcObject = s;
        v.play().catch(() => {});
        setReady(true);
      })
      .catch(() => {
        if (alive) setError('カメラを使えませんでした。ブラウザの設定でカメラへのアクセスを許可するか、「写真を選ぶ」から読み込んでください。');
      });
    return () => {
      alive = false;
    };
  }, [facing]);

  useEffect(() => () => {
    clearInterval(tick.current);
    stop();
  }, []);

  const capture = () => {
    const v = video.current!;
    if (!v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    stop();
    props.onCapture(c);
  };

  const shoot = () => {
    if (count) return;
    if (!timer) return capture();
    setCount(timer);
    let n = timer;
    tick.current = window.setInterval(() => {
      n -= 1;
      setCount(n);
      if (n <= 0) {
        clearInterval(tick.current);
        capture();
      }
    }, 1000);
  };

  const aspect = `${props.spec.w} / ${props.spec.h}`;
  return (
    <div class="camera">
      <div class="camera-stage">
        <video ref={video} class={facing === 'user' ? 'mirror' : ''} playsInline muted data-testid="camera-video" aria-label="カメラの映像" />
        <div class="camera-guide" style={{ aspectRatio: aspect }} aria-hidden="true">
          <span class="camera-oval" />
        </div>
        {count > 0 && (
          <p class="camera-count" aria-live="assertive">
            {count}
          </p>
        )}
        {!ready && !error && <p class="camera-msg">カメラを準備しています…</p>}
      </div>
      {error && (
        <p class="msg warn" role="alert">
          {error}
        </p>
      )}
      <p class="hint">楕円に顔を合わせ、肩まで入るように撮ります。映像は端末の中だけで使い、録画・送信はしません。</p>
      <div class="camera-actions">
        <label class="inline">
          タイマー
          <select value={timer} onChange={(e) => setTimer(Number((e.target as HTMLSelectElement).value))}>
            <option value={0}>なし</option>
            <option value={3}>3 秒</option>
            <option value={5}>5 秒</option>
            <option value={10}>10 秒</option>
          </select>
        </label>
        <button type="button" class="btn" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}>
          カメラを切り替え
        </button>
        <button type="button" class="btn primary" disabled={!ready || count > 0} onClick={shoot}>
          {count > 0 ? `${count} 秒後に撮影` : '撮影する'}
        </button>
        <button
          type="button"
          class="btn ghost"
          onClick={() => {
            clearInterval(tick.current);
            stop();
            props.onClose();
          }}
        >
          やめる
        </button>
      </div>
    </div>
  );
}
