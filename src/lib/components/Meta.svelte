<script lang="ts">
  /**
   * Page title, description and link-preview tags. Previews need absolute
   * URLs, so they are built on the public site address (VITE_SITE_URL when
   * the site moves, the GitHub Pages address otherwise).
   */
  let { title, description, path = '' }: { title: string; description: string; path?: string } = $props();

  const SITE = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://dluks.github.io/plant-trait-atlas').replace(/\/$/, '');
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href="{SITE}/{path}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Plant Trait Atlas" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content="{SITE}/{path}" />
  <meta property="og:image" content="{SITE}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Two schematic histograms of plant height with the same mean: a uniform plantation and a mixed forest." />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  <meta name="twitter:description" content={description} />
  <meta name="twitter:image" content="{SITE}/og.png" />
</svelte:head>
