// vite build の後段で dist/ に robots.txt・sitemap.xml・_headers を書き出す（C4）。
import { loadEnv } from 'vite';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { headersFile, robotsTxt, sitemapXml } from './lib/static.mjs';

const mode = process.env.MODE || 'production';
const env = { ...loadEnv(mode, process.cwd(), 'VITE_') };
const dist = join(process.cwd(), 'dist');
const today = new Date().toISOString().slice(0, 10);

await writeFile(join(dist, 'robots.txt'), robotsTxt(env));
await writeFile(join(dist, '_headers'), headersFile(env));
const sm = sitemapXml(env, today);
if (sm) await writeFile(join(dist, 'sitemap.xml'), sm);
console.log(`gen-static: robots.txt, _headers${sm ? ', sitemap.xml' : ''}`);
