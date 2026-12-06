<script lang="ts">
  import { EXAMPLE_CELL, select, ui, view } from '#lib/app.svelte.ts';
  import CompareDock from './CompareDock.svelte';
  import LayersPanel from './LayersPanel.svelte';
  import SelectionPanel from './SelectionPanel.svelte';

  /** Height of the area the sheet slides over. */
  let { area = 0 }: { area?: number } = $props();

  // Three resting heights: a strip, half the screen, and nearly all of it.
  const heights = $derived({
    peek: Math.round(Math.min(view.selection ? 132 : 156, area * 0.4)),
    half: Math.round(area * 0.56),
    full: Math.max(0, area - 12)
  });
  let drag: number | null = $state(null);
  const height = $derived(drag ?? heights[ui.sheet]);
  // Held sideways, the sheet is a fixed column beside the map instead.
  let side = $state(false);
  $effect(() => {
    const q = matchMedia('(max-height: 520px) and (min-aspect-ratio: 1/1)');
    const set = () => (side = q.matches);
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  });
  $effect(() => {
    if (drag === null) ui.sheetInset = side ? 0 : Math.min(heights[ui.sheet], heights.half);
  });
  $effect(() => () => {
    ui.sheetInset = 0;
  });

  // Dragging the handle or the header moves the sheet; letting go settles on the nearest height.
  let start: { y: number; h: number; t: number } | null = null;
  function down(e: PointerEvent) {
    if (side || (e.target as HTMLElement).closest('button:not(.handle), a, select, input')) return;
    start = { y: e.clientY, h: height, t: performance.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!start) return;
    const dy = e.clientY - start.y;
    if (drag === null && Math.abs(dy) < 6) return;
    drag = Math.max(heights.peek, Math.min(heights.full, start.h - dy));
  }
  function up(e: PointerEvent) {
    if (!start) return;
    const s = start;
    start = null;
    if (drag === null) {
      step();
      return;
    }
    const v = (e.clientY - s.y) / Math.max(1, performance.now() - s.t); // px per ms, positive is down
    const h = drag - v * 180;
    const order = ['peek', 'half', 'full'] as const;
    ui.sheet = order.reduce((best, k) => (Math.abs(heights[k] - h) < Math.abs(heights[best] - h) ? k : best), order[0]);
    drag = null;
  }
  // A tap on the handle steps the sheet up, or back down from the top.
  const step = () => (ui.sheet = ui.sheet === 'peek' ? 'half' : ui.sheet === 'half' ? 'full' : 'half');
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowUp') ui.sheet = ui.sheet === 'peek' ? 'half' : 'full';
    else if (e.key === 'ArrowDown') ui.sheet = ui.sheet === 'full' ? 'half' : 'peek';
    else return;
    e.preventDefault();
  }

  function back() {
    ui.mtab = 'selection';
    ui.sheet = view.selection ? 'half' : 'peek';
  }
  function example() {
    select({ ...EXAMPLE_CELL });
    ui.mtab = 'selection';
    ui.sheet = 'half';
    ui.flyCell++;
  }
  // A new view or a new place starts at the top.
  let body: HTMLElement | undefined = $state();
  $effect(() => {
    void ui.mtab;
    void view.selection;
    if (body) body.scrollTop = 0;
  });
  const TITLE = { layers: 'Map layers', compare: 'Compare', selection: '' } as const;
</script>

<section
  class="sheet"
  class:dragging={drag !== null}
  class:side
  style:--h="{height}px"
  aria-label={ui.mtab === 'layers' ? 'Map layers' : ui.mtab === 'compare' ? 'Compare' : 'Selection'}
>
  <div class="grab" role="presentation" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
    {#if !side}
      <button class="handle" type="button" aria-label="Resize panel. Arrow keys move it up and down." onclick={(e) => e.detail === 0 && step()} onkeydown={key}><span></span></button>
    {/if}
    {#if ui.mtab !== 'selection'}
      <div class="bar">
        <h2>{TITLE[ui.mtab]}</h2>
        <button class="done" type="button" onclick={back}>Done</button>
      </div>
    {/if}
  </div>
  <div class="body" bind:this={body} class:scroll={ui.sheet !== 'peek' || side}>
    {#if ui.mtab === 'layers'}
      <LayersPanel compact />
    {:else if ui.mtab === 'compare'}
      <CompareDock />
    {:else if view.selection}
      <div class="sel"><SelectionPanel compact /></div>
    {:else}
      <div class="intro">
        <p class="lead">Tap anywhere on the map to see the plant trait distributions there.</p>
        <button class="x-btn ex" type="button" onclick={example}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17.5s-5.5-5-5.5-9a5.5 5.5 0 0 1 11 0c0 4-5.5 9-5.5 9z" /><circle cx="10" cy="8.5" r="2" /></svg>Show an example
        </button>
      </div>
    {/if}
  </div>
</section>

<style>
  .sheet {
    position: absolute; left: 0; right: 0; bottom: 0; z-index: 4; height: var(--h);
    display: flex; flex-direction: column; background: var(--x-panel);
    border-radius: 14px 14px 0 0; box-shadow: 0 -2px 14px rgba(16, 24, 32, 0.16);
    transition: height 260ms cubic-bezier(0.2, 0.7, 0.2, 1);
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
  .sheet.dragging { transition: none; }
  .grab { flex: none; touch-action: none; cursor: grab; }
  .handle { display: flex; justify-content: center; align-items: center; width: 100%; height: 22px; border: 0; background: transparent; padding: 0; cursor: grab; }
  .handle span { width: 40px; height: 5px; border-radius: 3px; background: #c4cbd1; }
  .bar { display: flex; align-items: center; justify-content: space-between; padding: 0 12px 8px 16px; border-bottom: 1px solid var(--x-line); }
  .bar h2 { margin: 0; font-size: 16px; font-weight: 600; }
  .done { height: 36px; padding: 0 14px; border-radius: 18px; border: 0; background: var(--x-accent); color: var(--x-accent-ink); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
  .body { flex: 1; min-height: 0; overflow: hidden; overscroll-behavior: contain; }
  .body.scroll { overflow-y: auto; }
  /* The chart first, then the places and pins, then all traits. */
  .sel { display: flex; flex-direction: column; }
  .sel :global(.p-sec.focus) { order: -1; }
  .intro { padding: 2px 16px 16px; }
  .lead { margin: 0 0 12px; font-size: 15px; line-height: 1.45; color: var(--x-text); }
  .ex { height: 44px !important; padding: 0 16px !important; font-size: 15px !important; border-radius: 22px !important; }
  .ex svg { width: 18px; height: 18px; }
  @media (prefers-reduced-motion: reduce) { .sheet { transition: none; } }
  /* Sideways: a column on the right, always open. */
  .sheet.side { position: relative; height: auto; border-radius: 0; box-shadow: none; border-left: 1px solid var(--x-line); padding-bottom: 0; }
  .sheet.side .grab { cursor: default; }
</style>
