import { template as blog } from './blog';
import type { TemplateDef } from './types';

export const TEMPLATES: TemplateDef[] = [blog];

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getTemplate(id: string): TemplateDef | undefined {
  return byId.get(id);
}

export function templateIds(): string[] {
  return TEMPLATES.map((t) => t.id);
}

export type { TemplateDef } from './types';
