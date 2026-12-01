// Twemoji (c) Twitter, Inc and other contributors — CC-BY 4.0 https://creativecommons.org/licenses/by/4.0/
const files = import.meta.glob('../assets/animals/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Twemoji コードポイント → 画像 URL */
export function animalUrl(code: string): string | undefined {
  return files[`../assets/animals/${code}.svg`];
}
