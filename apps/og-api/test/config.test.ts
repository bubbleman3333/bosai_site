import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config';

describe('config', () => {
  it('既定値（開発）', () => {
    const c = loadConfig({});
    expect(c).toMatchObject({
      port: 8787,
      production: false,
      publicBaseUrl: 'http://localhost:8787',
      kvDriver: 'memory',
      trustProxy: 'none',
      seedDemoKeys: true,
      maxConcurrentRenders: 4,
      pngCacheMb: 64,
      adminToken: null,
    });
  });

  it('本番ではシードキー無効・テスト用の緩和は効かない', () => {
    const c = loadConfig({ NODE_ENV: 'production', RELAX_LIMITS: '1', ALLOW_PRIVATE_IMAGE_HOSTS: '1' });
    expect(c.seedDemoKeys).toBe(false);
    expect(c.relaxLimits).toBe(false);
    expect(c.allowPrivateImageHosts).toBe(false);
  });

  it('不正な値は起動時に落とす', () => {
    for (const env of [
      { PORT: 'abc' },
      { PORT: '70000' },
      { KV_DRIVER: 'redis' },
      { TRUST_PROXY: 'all' },
      { NODE_ENV: 'staging' },
      { PUBLIC_BASE_URL: 'ftp://x' },
      { ADMIN_TOKEN: 'short' },
      { SEED_DEMO_KEYS: 'yes' },
      { MAX_CONCURRENT_RENDERS: '0' },
    ]) {
      expect(() => loadConfig(env), JSON.stringify(env)).toThrow(ConfigError);
    }
  });

  it('末尾スラッシュを除く', () => {
    expect(loadConfig({ PUBLIC_BASE_URL: 'https://og.example.com/' }).publicBaseUrl).toBe('https://og.example.com');
  });
});
