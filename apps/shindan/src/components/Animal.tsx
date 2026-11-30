import type { TypeDef } from '../quizzes/types';
import { animalUrl } from '../data/animals';

export function Animal({ type, class: cls, decorative = false }: { type: TypeDef; class?: string; decorative?: boolean }) {
  const src = animalUrl(type.twemoji);
  if (!src) return <span class={cls} aria-hidden="true">{type.emoji}</span>;
  return <img class={cls} src={src} alt={decorative ? '' : type.name} width={72} height={72} loading="lazy" />;
}
