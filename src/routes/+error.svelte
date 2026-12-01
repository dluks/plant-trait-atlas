<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';

  const missing = $derived(page.status === 404);
</script>

<svelte:head>
  <title>{missing ? 'Page not found' : 'Something went wrong'} · Plant Trait Atlas</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<div class="wrap page">
  <div class="page-head">
    <p class="code muted">{page.status}</p>
    <h1>{missing ? 'Page not found' : 'Something went wrong'}</h1>
    <p class="lead">
      {missing ? 'There is no page at this address. It may have moved when the site was rebuilt.' : 'This page could not be loaded. Try again, or start from the home page.'}
    </p>
    <div class="btn-row">
      <a class="btn primary" href={resolve('/')}>Go to the home page</a>
      <a class="btn" href={resolve('explore/')}>Open the explorer</a>
    </div>
  </div>
</div>

<style>
  .code { font-size: 14px; font-weight: 600; letter-spacing: 0.08em; margin: 0 0 8px; }
  .page-head { min-height: 50vh; }
</style>
