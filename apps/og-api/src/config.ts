/**
 * 環境変数の一括パース・検証（不正なら起動時に例外で落とす）。
 * process.env に直接触れないので、テストからは任意のオブジェクトを渡せる。
 */
export type TrustProxy = 'none' | 'cloudflare' | 'xff';

export interface Config {
  port: number;
  production: boolean;
  publicBaseUrl: string;
  kvDriver: 'memory' | 'sqlite';
  dataDir: string;
  trustProxy: TrustProxy;
  adminToken: string | null;
  seedDemoKeys: boolean;
  maxConcurrentRenders: number;
  /** 同時レンダリングの待ち行列の最大長 */
  maxQueue: number;
  pngCacheMb: number;
  allowPrivateImageHosts: boolean;
  /** 開発・E2E 用に分間・日次の上限を 100 倍にする（本番では常に false） */
  relaxLimits: boolean;
}

export class ConfigError extends Error {}

type Env = Record<string, string | undefined>;

function int(env: Env, name: string, def: number, min: number, max: number): number {
  const v = env[name];
  if (v === undefined || v === '') return def;
  if (!/^\d+$/.test(v)) throw new ConfigError(`${name} は整数で指定してください（${v}）`);
  const n = Number(v);
  if (n < min || n > max) throw new ConfigError(`${name} は ${min}〜${max} の範囲で指定してください（${v}）`);
  return n;
}

function bool(env: Env, name: string, def: boolean): boolean {
  const v = env[name];
  if (v === undefined || v === '') return def;
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  throw new ConfigError(`${name} は 0 または 1 で指定してください（${v}）`);
}

function oneOf<T extends string>(env: Env, name: string, values: readonly T[], def: T): T {
  const v = env[name];
  if (v === undefined || v === '') return def;
  if (!(values as readonly string[]).includes(v)) throw new ConfigError(`${name} は ${values.join(' / ')} のいずれかです（${v}）`);
  return v as T;
}

export function loadConfig(env: Env): Config {
  const nodeEnv = oneOf(env, 'NODE_ENV', ['development', 'production', 'test'] as const, 'development');
  const production = nodeEnv === 'production';
  const port = int(env, 'PORT', 8787, 1, 65535);
  const publicBaseUrl = (env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  try {
    const u = new URL(publicBaseUrl);
    if (!/^https?:$/.test(u.protocol)) throw new Error();
  } catch {
    throw new ConfigError(`PUBLIC_BASE_URL が URL として正しくありません（${publicBaseUrl}）`);
  }
  const adminToken = env.ADMIN_TOKEN || null;
  if (adminToken && adminToken.length < 24) throw new ConfigError('ADMIN_TOKEN は 24 文字以上にしてください');
  return {
    port,
    production,
    publicBaseUrl,
    kvDriver: oneOf(env, 'KV_DRIVER', ['memory', 'sqlite'] as const, 'memory'),
    dataDir: env.DATA_DIR || './.data',
    trustProxy: oneOf(env, 'TRUST_PROXY', ['none', 'cloudflare', 'xff'] as const, 'none'),
    adminToken,
    seedDemoKeys: bool(env, 'SEED_DEMO_KEYS', !production),
    maxConcurrentRenders: int(env, 'MAX_CONCURRENT_RENDERS', 4, 1, 64),
    maxQueue: int(env, 'MAX_RENDER_QUEUE', 32, 0, 1024),
    pngCacheMb: int(env, 'PNG_CACHE_MB', 64, 1, 4096),
    allowPrivateImageHosts: !production && bool(env, 'ALLOW_PRIVATE_IMAGE_HOSTS', false),
    relaxLimits: !production && bool(env, 'RELAX_LIMITS', false),
  };
}
