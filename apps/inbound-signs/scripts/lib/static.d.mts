type Env = Record<string, string | undefined>;
export const LEGAL_PAGES: string[];
export function robotsTxt(env: Env): string;
export function sitemapXml(env: Env, lastmod: string): string | null;
export function analyticsOrigin(env: Env): string | null;
export function csp(env: Env): string;
export function headersFile(env: Env): string;
export function parseHeaders(text: string): { pattern: string; headers: Record<string, string> }[];
export function headersFor(rules: { pattern: string; headers: Record<string, string> }[], path: string): Record<string, string>;
