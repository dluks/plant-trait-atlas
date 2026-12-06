<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
  let menuOpen = $state(false);

  const route = $derived(page.route.id ?? '');
  const isExplore = $derived(route === '/explore');
  const section = $derived(route.startsWith('/studies') ? 'studies' : route.slice(1));
  const NAV = [
    ['explore', 'Explorer', resolve('explore/')],
    ['studies', 'Studies', resolve('studies/')],
    ['data', 'Data', resolve('data/')],
    ['about', 'About', resolve('about/')]
  ] as const;

  $effect(() => {
    document.documentElement.classList.toggle('is-explore', isExplore);
  });

  function toggleTheme() {
    const root = document.documentElement;
    const dark = (root.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
    root.dataset.theme = dark ? 'light' : 'dark';
    try {
      localStorage.setItem('pta-theme', root.dataset.theme);
    } catch {
      // Private windows may refuse storage; the choice then lasts for this page.
    }
  }

  function skip(e: MouseEvent) {
    e.preventDefault();
    const t = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('.x-map canvas') ?? document.querySelector('main');
    if (!t) return;
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus();
  }
</script>

<svelte:window onclick={(e) => { if (menuOpen && !(e.target as Element).closest('.m-menu')) menuOpen = false; }} />

<div class="shell" class:explore={isExplore}>
  <a class="skip" href="#main" onclick={skip}>Skip to content</a>
  <header class="topbar">
    <div class="tb-inner">
      <a class="brand" href={resolve('/')}>
        <svg class="mark" viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
          <path d="M1.5 15 C7 15 8.5 5 12.5 5 C16.5 5 18 15 30.5 15 Z" fill="#8cc69f" />
          <path d="M1.5 21 C7 21 7.5 11 10.5 11 C13 11 13.5 15.5 15.5 15.5 C17.5 15.5 18.5 9.5 22 9.5 C26 9.5 26.5 21 30.5 21 Z" fill="#2f8a6c" />
          <path class="mark-front" d="M1.5 27 C10 27 12.5 15 18 15 C23 15 24.5 27 30.5 27 Z" />
        </svg>Plant Trait Atlas</a>
      <nav class="nav" aria-label="Main">
        {#each NAV as [id, name, href] (id)}
          <a {href} aria-current={section === id ? 'page' : undefined}>{name}</a>
        {/each}
      </nav>
      {#if isExplore}
        <details class="m-menu" bind:open={menuOpen}>
          <summary aria-label="Menu">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 6h13M3.5 10h13M3.5 14h13" /></svg>
          </summary>
          <nav class="m-nav" aria-label="Main">
            {#each NAV as [id, name, href] (id)}
              <a {href} aria-current={section === id ? 'page' : undefined} onclick={() => (menuOpen = false)}>{name}</a>
            {/each}
          </nav>
        </details>
      {/if}
      {#if !isExplore}
        <div class="tb-right">
          <button class="icon-btn" type="button" aria-label="Switch color theme" onclick={toggleTheme}>
            <svg class="ico-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
            <svg class="ico-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          </button>
        </div>
      {/if}
    </div>
  </header>

  <main id="main">
    {@render children()}
  </main>

  {#if !isExplore}
    <footer class="footer">
      <div class="wrap">
        <p>planttraits.earth · PANOPS (DFG project 504978936) · Chair of Sensor-based Geoinformatics (geosense), University of Freiburg</p>
        <p>Occurrences: GBIF · Plots: sPlot · Traits: TRY</p>
      </div>
    </footer>
  {/if}
</div>

<style>
  .skip { position: absolute; left: 8px; top: -48px; z-index: 100; background: var(--accent); color: var(--accent-ink); padding: 8px 12px; border-radius: 6px; font-weight: 500; text-decoration: none; }
  .skip:focus { top: 8px; color: var(--accent-ink); }
  .topbar { position: sticky; top: 0; z-index: 50; background: var(--bg); border-bottom: 1px solid var(--rule); }
  .tb-inner { max-width: 1200px; margin: 0 auto; height: 56px; display: flex; align-items: center; gap: 32px; padding: 0 var(--gutter-r) 0 var(--gutter); }
  .brand { font-weight: 600; font-size: 17px; color: var(--text); text-decoration: none; letter-spacing: -0.01em; white-space: nowrap; }
  .brand:hover { color: var(--text); }
  .brand { display: inline-flex; align-items: center; gap: 8px; }
  .mark { flex: none; display: block; }
  .mark-front { fill: var(--accent); }
  .shell.explore .mark-front { fill: #23598c; }
  .nav { display: flex; gap: 4px; height: 100%; }
  .nav a { display: flex; align-items: center; padding: 0 12px; color: var(--text-2); text-decoration: none; font-size: 15px; font-weight: 500; border-bottom: 2px solid transparent; margin-bottom: -1px; }
  .nav a:hover { color: var(--text); }
  .nav a[aria-current='page'] { color: var(--text); border-bottom-color: var(--accent); }
  .tb-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }
  .icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 6px; border: 1px solid transparent; background: transparent; color: var(--text-2); cursor: pointer; padding: 0; }
  .icon-btn:hover { background: var(--bg-3); color: var(--text); }
  .icon-btn svg { width: 18px; height: 18px; }
  .ico-sun { display: none; }
  :global(:root[data-theme='dark']) .ico-sun { display: block; }
  :global(:root[data-theme='dark']) .ico-moon { display: none; }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .ico-sun { display: block; }
    :global(:root:not([data-theme='light'])) .ico-moon { display: none; }
  }
  main { outline: none; }
  /* Reading pages: the footer sits at the window bottom on short pages. */
  .shell { min-height: 100dvh; display: flex; flex-direction: column; }
  .shell main { flex: 1 0 auto; }

  /* The explorer: light chrome in both schemes, and the app fills the window. */
  /* The app is exactly one window tall; nothing inside may extend the page. */
  .shell.explore { height: 100dvh; display: flex; flex-direction: column; overflow: clip; }
  .shell.explore main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .shell.explore .topbar { position: static; background: #ffffff; border-bottom-color: #e2e6e9; }
  .shell.explore .tb-inner { max-width: none; }
  .shell.explore .brand { color: #1a2229; }
  .shell.explore .nav a { color: #47525c; }
  .shell.explore .nav a:hover, .shell.explore .nav a[aria-current='page'] { color: #1a2229; }
  .shell.explore .nav a[aria-current='page'] { border-bottom-color: #23598c; }
  .shell.explore :global(:focus-visible) { outline-color: #23598c; }

  /* Explorer on phones: one slim bar, the site links behind a menu, so the map gets the screen. */
  .m-menu { display: none; position: relative; margin-left: auto; }
  .m-menu summary { list-style: none; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 8px; color: #1a2229; cursor: pointer; }
  .m-menu summary::-webkit-details-marker { display: none; }
  .m-menu summary svg { width: 22px; height: 22px; }
  .m-menu[open] summary { background: #f1f3f5; }
  .m-nav { position: absolute; right: 0; top: calc(100% + 4px); z-index: 60; min-width: 180px; padding: 6px; background: #ffffff; border: 1px solid #e2e6e9; border-radius: 10px; box-shadow: 0 6px 24px rgba(16, 24, 32, 0.16); display: flex; flex-direction: column; }
  .m-nav a { display: flex; align-items: center; min-height: 44px; padding: 0 12px; border-radius: 6px; color: #1a2229; text-decoration: none; font-size: 16px; }
  .m-nav a[aria-current='page'] { font-weight: 600; color: #23598c; }
  @media (max-width: 760px), (max-height: 520px) and (max-width: 1100px) {
    .shell.explore .tb-inner { height: 52px; flex-wrap: nowrap; padding-top: 0; gap: 12px; }
    .shell.explore .nav { display: none; }
    .shell.explore .m-menu { display: block; order: 2; }
    .shell.explore .brand { line-height: normal; }
  }

  .footer { border-top: 1px solid var(--rule); padding: 24px 0 40px; font-size: 13px; color: var(--text-2); }
  .footer .wrap { display: flex; flex-wrap: wrap; gap: 8px 32px; justify-content: space-between; }
  .footer p { margin: 0; }

  @media (max-width: 560px) {
    .tb-inner { height: auto; flex-wrap: wrap; gap: 0; padding-top: 8px; }
    .brand { order: 1; line-height: 40px; }
    .tb-right { order: 2; }
    .nav { order: 3; flex-basis: 100%; height: 40px; margin: 0 -12px; }
    .nav a { padding: 0 12px; font-size: 15px; }
  }
</style>
