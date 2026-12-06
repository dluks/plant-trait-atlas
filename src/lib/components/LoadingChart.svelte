<script lang="ts">
  // A placeholder chart while distributions load: twenty bars rising and falling in a wave.
  let { height = 160, label = 'Loading distributions', mini = false }: { height?: number; label?: string; mini?: boolean } = $props();
  const bars = Array.from({ length: 20 }, (_, i) => {
    const x = (i + 0.5) / 20;
    // A soft two-humped outline, so the placeholder reads as a distribution.
    const h = 0.18 + 0.62 * Math.exp(-((x - 0.36) ** 2) / 0.02) + 0.4 * Math.exp(-((x - 0.7) ** 2) / 0.012);
    return { i, h: Math.min(1, h) };
  });
</script>

<div class="lc" class:mini style:height="{height}px" role="status" aria-live="polite">
  <div class="bars" aria-hidden="true">
    {#each bars as b (b.i)}<span style:height="{b.h * 100}%" style:animation-delay="{b.i * 60}ms"></span>{/each}
  </div>
  {#if !mini}<p class="lt"><span class="spin" aria-hidden="true"></span>{label}</p>{:else}<span class="sr-only">{label}</span>{/if}
</div>

<style>
  .lc { display: flex; flex-direction: column; gap: 10px; }
  .bars { flex: 1; min-height: 0; display: flex; align-items: flex-end; gap: 3px; padding: 0 4px; border-bottom: 1px solid var(--x-line-2, #cdd3d8); }
  .mini .bars { gap: 2px; padding: 0 2px; }
  .bars span { flex: 1; background: #c9d6e2; border-radius: 2px 2px 0 0; transform-origin: bottom; animation: wave 1.2s ease-in-out infinite; }
  .lt { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 13px; color: var(--x-text-2, #47525c); }
  .spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #c9d6e2; border-top-color: #23598c; animation: spin 0.8s linear infinite; }
  @keyframes wave { 0%, 100% { transform: scaleY(0.35); opacity: 0.55; } 50% { transform: scaleY(1); opacity: 1; } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .bars span { animation: none; opacity: 0.7; }
    .spin { animation-duration: 2.4s; }
  }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
