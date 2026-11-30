export function AdSlot({ slot }: { slot: 'top' | 'result' }) {
  return (
    <aside class="slot" data-ad-slot={slot} aria-label="広告">
      <span class="slot-label">広告</span>
      <div class="ad-box">広告枠（300×250）</div>
    </aside>
  );
}
