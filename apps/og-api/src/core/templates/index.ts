import { template as blog } from './blog';
import { template as event } from './event';
import { template as gradient } from './gradient';
import { template as minimal } from './minimal';
import { template as news } from './news';
import { template as paper } from './paper';
import { template as terminal } from './terminal';
import type { TemplateDef } from './types';

export const TEMPLATES: TemplateDef[] = [blog, minimal, gradient, terminal, paper, event, news];

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getTemplate(id: string): TemplateDef | undefined {
  return byId.get(id);
}

export function templateIds(): string[] {
  return TEMPLATES.map((t) => t.id);
}

export type { TemplateDef } from './types';
