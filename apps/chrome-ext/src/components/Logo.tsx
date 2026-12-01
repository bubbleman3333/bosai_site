/** 値札にオレンジの紐、中央に白い ¥（assets/icon.svg と同じ形） */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true">
      <path d="M10 34 C 18 8, 46 4, 50 28" fill="none" stroke="#FF8A3D" stroke-width="9" stroke-linecap="round" />
      <path d="M42 22 H110 a12 12 0 0 1 12 12 V98 a12 12 0 0 1 -12 12 H42 L10 82 V50 Z" fill="#0FA3A3" />
      <circle cx="34" cy="42" r="9" fill="#F3FBFA" />
      <path
        d="M60 42 L76 64 L92 42 M76 64 V96 M62 70 H90 M62 82 H90"
        fill="none"
        stroke="#fff"
        stroke-width="9"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}
