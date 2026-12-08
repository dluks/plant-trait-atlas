<script lang="ts">
  import Meta from '#lib/components/Meta.svelte';
  import { resolve } from '$app/paths';
</script>

<Meta title="Studies · Plant Trait Atlas" description="Global maps of plant functional traits from crowdsourced biodiversity data and Earth observation." path="studies/" />

<div class="wrap page">
  <div class="page-head">
    <h1>Studies</h1>
    <p class="lead muted">Global maps of plant functional traits from crowdsourced biodiversity data and Earth observation.</p>
  </div>
  <ul class="study-list">
    <li class="study-item">
      <div class="study-meta"><strong>In preparation</strong>AGU 2026 poster B41L-2148</div>
      <div>
        <h2><a href={resolve('/')}>Beyond the mean: a global atlas of plant trait distributions</a></h2>
        <p>Lusk D., Kattenborn T., Wolf S., et al.</p>
        <p>Global maps of the full distribution of 37 plant traits at 1 km, beyond the community-weighted mean.</p>
        <div class="link-row"><a href={resolve('/')}>Study page</a><a href={resolve('explore/')}>Explorer</a></div>
      </div>
    </li>
    <li class="study-item">
      <div class="study-meta"><strong>Published 2026</strong>Nature Communications 17, 1203</div>
      <div>
        <h2><a href={resolve('studies/trait-maps-2026/')}>Crowdsourced biodiversity monitoring fills gaps in global plant trait mapping</a></h2>
        <p>Lusk D., Wolf S., Svidzinska D., et al.</p>
        <p>Maps of 31 plant functional traits at 1 km resolution and global extent.</p>
        <div class="link-row">
          <a href={resolve('studies/trait-maps-2026/')}>Study page</a>
          <a href="https://doi.org/10.1038/s41467-026-68996-y">Paper</a>
          <a href="https://zenodo.org/records/14646322">Data</a>
          <a href="https://github.com/GeoSense-Freiburg/cit-sci-traits">Code</a>
        </div>
      </div>
    </li>
  </ul>
</div>

<style>
  .study-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--rule); max-width: 860px; }
  .study-item { padding: 32px 0; border-bottom: 1px solid var(--rule); display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 32px; }
  .study-meta { font-size: 14px; color: var(--text-2); }
  .study-meta strong { display: block; color: var(--text); font-weight: 600; font-size: 15px; margin-bottom: 2px; }
  .study-item h2 { margin: 0 0 8px; font-size: 22px; }
  h2 a { color: var(--text); text-decoration: none; }
  h2 a:hover { color: var(--accent); text-decoration: underline; }
  .study-item p { margin: 0 0 8px; color: var(--text-2); font-size: 15px; }
  .link-row { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 15px; margin-top: 12px; }
  .link-row a { font-weight: 500; }
  @media (max-width: 760px) {
    .study-item { grid-template-columns: 1fr; gap: 8px; }
  }
</style>
