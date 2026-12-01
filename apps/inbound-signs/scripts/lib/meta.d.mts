export function esc(s: string): string;
export function siteUrlOf(raw: string | undefined): string | null;
export function allowIndexing(env: Record<string, string | undefined>): boolean;
export function headTags(env: Record<string, string | undefined>, o: { title: string; description: string; themeColor: string; jsonLd?: object[] }): string;
