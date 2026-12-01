/**
 * 端末の機能: 画面を消さない（Wake Lock）・通知・振動・全画面。対応していないブラウザでは何もしない。
 */

type Sentinel = { release: () => Promise<void>; released?: boolean; addEventListener?: (t: string, f: () => void) => void };
let lock: Sentinel | null = null;
let wanted = false;

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

async function acquire() {
  if (!wakeLockSupported() || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
  try {
    lock = (await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock.request('screen')) as Sentinel;
    lock.addEventListener?.('release', () => {
      lock = null;
    });
  } catch {
    lock = null;
  }
}

/** 画面を消さない（on）／ふつうに戻す（off）。タブが表に戻ったら取り直す */
export function setWakeLock(on: boolean): void {
  wanted = on;
  if (on) void acquire();
  else if (lock) {
    void lock.release().catch(() => {});
    lock = null;
  }
}
export const wakeLockActive = () => !!lock && !lock.released;

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible') void acquire();
  });
}

export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notifyPermission = (): NotificationPermission | 'unsupported' => (notifySupported() ? Notification.permission : 'unsupported');

export async function requestNotify(): Promise<NotificationPermission | 'unsupported'> {
  if (!notifySupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/** 通知を出す（許可されているときだけ）。Android の Chrome は Service Worker 経由でないと出せない */
export async function notify(title: string, body: string, tag: string): Promise<void> {
  if (!notifySupported() || Notification.permission !== 'granted') return;
  const opts: NotificationOptions = { body, tag, icon: `${import.meta.env.BASE_URL}icon-192.png`, requireInteraction: false };
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) {
      await reg.showNotification(title, opts);
      return;
    }
  } catch {
    /* 下へ */
  }
  try {
    new Notification(title, opts);
  } catch {
    /* 出せない環境 */
  }
}

export function vibrate(pattern: number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* 非対応 */
  }
}

/** 本当の全画面（対応していれば）。iPhone の Safari などは非対応なので、画面いっぱいの表示だけにする */
export async function enterFullscreen(): Promise<void> {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    /* 非対応・拒否 */
  }
}
export async function exitFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    /* 無視 */
  }
}
