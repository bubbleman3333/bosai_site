export const REQUIRED_DIST: string[];
export function checkRelease(input: {
  env: Record<string, string | undefined>;
  distFiles: string[];
  legal: Record<string, string>;
  dicts: Record<string, { meta: { reviewed: boolean } }>;
}): { errors: string[]; warnings: string[] };
