import type { ToolId } from '../meta.ts';

/** ツールのアイコン（線画。currentColor） */
const PATHS: Record<ToolId, string> = {
  nissu: 'M4 12h16M7 8l-4 4 4 4M17 8l4 4-4 4',
  nanichigo: 'M3 6.5h8v11H3zM14 12h7M18 8.5l3.5 3.5-3.5 3.5M3 9.5h8',
  eigyoubi: 'M3.5 5.5h17v15h-17zM3.5 9.5h17M8 3v4M16 3v4M7 13h2M11 13h2M15 13h2M7 16.5h2M11 16.5h2',
  kigen: 'M6 21V4M6 4.5h11l-2.5 4 2.5 4H6',
  nenrei: 'M4 20.5h16M5.5 20.5v-7h13v7M5.5 16.5c2 1.3 4.5 1.3 6.5 0s4.5-1.3 6.5 0M12 13.5V10M12 7.5c-1-1-1-2.2 0-3.5 1 1.3 1 2.5 0 3.5z',
  wareki: 'M5 4.5h14v15H5zM9 8.5h6M12 8.5v7M9 12h6M8.5 15.5h7',
  jikan: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  shukujitsu: 'M3.5 5.5h17v15h-17zM3.5 9.5h17M8 3v4M16 3v4M12 12.2l1.2 2.3 2.5.4-1.8 1.7.4 2.5-2.3-1.2-2.3 1.2.4-2.5-1.8-1.7 2.5-.4z',
};

export function ToolIcon({ id }: { id: ToolId }) {
  return (
    <svg class="ticon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d={PATHS[id]} />
    </svg>
  );
}

const UI = {
  reset: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4h4',
  history: 'M12 4a8 8 0 1 1-7.4 5M4 4.5v4.5h4.5M12 8v4.5l3 1.8',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  keys: 'M3.5 7h17v10h-17zM7 10.5h1M10.5 10.5h1M14 10.5h1M17 10.5h.5M8 14h8',
} as const;

export function UiIcon({ name }: { name: keyof typeof UI }) {
  return (
    <svg class="uicon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d={UI[name]} />
    </svg>
  );
}
