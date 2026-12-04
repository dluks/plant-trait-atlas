<script lang="ts">
  /**
   * Curves or Bins: how every histogram in the explorer is drawn. One setting,
   * shown in the Selection panel and in the Compare drawer.
   */
  import { setChart, view } from '#lib/app.svelte.ts';
  import type { ChartStyle } from '#lib/selection.ts';

  const OPTIONS: [ChartStyle, string][] = [
    ['curves', 'Curves'],
    ['bins', 'Bins']
  ];
</script>

<div class="seg" role="group" aria-label="Chart style">
  {#each OPTIONS as [id, name] (id)}
    <button type="button" aria-pressed={view.chart === id} onclick={() => setChart(id)}>{name}</button>
  {/each}
</div>

<style>
  .seg { display: inline-flex; flex: none; border: 1px solid var(--x-line-2); border-radius: 6px; overflow: hidden; background: var(--x-panel); }
  button { height: 30px; padding: 0 12px; border: 0; background: transparent; color: var(--x-text-2); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
  button + button { border-left: 1px solid var(--x-line-2); }
  button:hover { background: var(--x-panel-2); color: var(--x-text); }
  button[aria-pressed='true'] { background: var(--x-panel-2); color: var(--x-text); box-shadow: inset 0 -2px 0 var(--x-accent); }
  button:focus-visible { outline: 2px solid #23598c; outline-offset: -2px; }
</style>
