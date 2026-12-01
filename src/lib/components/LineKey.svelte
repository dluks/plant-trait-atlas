<script lang="ts">
  /** A short sample of a series' line (or its 5 to 95% band), for keys and chips. */
  let { color, dash = null, band = false, thin = false }: { color: string; dash?: string | null; band?: boolean; thin?: boolean } = $props();
</script>

<svg width="22" height="12" aria-hidden="true">
  {#if band}
    <rect x="0" y="1" width="22" height="10" fill={color} opacity="0.25" />
  {:else}
    <line x1="0" x2="22" y1="6" y2="6" stroke={color} stroke-width={thin ? 1.4 : 2} stroke-dasharray={dash ?? undefined} />
  {/if}
</svg>

<style>
  svg { flex: none; display: block; }
</style>
