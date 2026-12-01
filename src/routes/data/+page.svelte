<script lang="ts">
  import Meta from '#lib/components/Meta.svelte';
  import { resolve } from '$app/paths';
</script>

<Meta title="Data · Plant Trait Atlas" description="Access, status and sources for the plant trait distribution maps and the published global plant trait maps." path="data/" />

<div class="wrap page">
  <div class="page-head">
    <h1>Data</h1>
    <p class="lead muted">Access, status and sources for each product.</p>
  </div>
  <div class="narrow">
    <div class="data-block">
      <h2>Plant trait distributions</h2>
      <p class="muted">From <a href={resolve('/')}>Beyond the mean</a>, in preparation.</p>
      <dl class="kv">
        <dt>Status</dt><dd>Under embargo until publication</dd>
        <dt>Now available</dt><dd>A coarser 10 km version in the <a href={resolve('explore/')}>Explorer</a></dd>
        <dt>On publication</dt><dd>Full 1 km data</dd>
        <dt>Content</dt><dd>Probability histograms for 37 plant traits (31 leaf, wood, root, and reproductive; 6 hydraulic)</dd>
        <dt>Quality layers</dt><dd>Area-of-applicability mask and cross-fold histogram-intersection variability</dd>
      </dl>
    </div>
    <div class="data-block">
      <h2>Global plant trait maps (v1.0.0)</h2>
      <p class="muted">From <a href={resolve('studies/trait-maps-2026/')}>the 2026 Nature Communications study</a>.</p>
      <dl class="kv">
        <dt>Status</dt><dd>Published</dd>
        <dt>Content</dt><dd>Maps of 31 plant functional traits at 1 km, global extent. Shrubs, trees and grasses.</dd>
        <dt>Quality layers</dt><dd>Coefficient of variation and area of applicability</dd>
        <dt>Access</dt><dd><a href="https://zenodo.org/records/14646322">Download (Zenodo)</a> · <a href="https://global-traits.projects.earthengine.app/view/global-traits">Data viewer (Earth Engine)</a> · <a href="https://github.com/GeoSense-Freiburg/cit-sci-traits">Code (GitHub)</a></dd>
        <dt>Cite as</dt><dd>Lusk D., Wolf S., Svidzinska D., Kattenborn T. (2026). Global plant trait maps based on crowdsourced biodiversity monitoring and Earth observation - 1 km - All PFTs (v1.0.0). Zenodo. doi:10.5281/zenodo.14646322</dd>
      </dl>
    </div>
    <div class="data-block">
      <h2>Sources</h2>
      <dl class="kv">
        <dt><a href="https://www.gbif.org/">GBIF</a></dt><dd>Citizen science species occurrences</dd>
        <dt><a href="https://www.idiv.de/en/splot.html">sPlot</a></dt><dd>Vegetation plot surveys</dd>
        <dt><a href="https://www.try-db.org/">TRY</a></dt><dd>Plant trait measurements</dd>
      </dl>
    </div>
  </div>
</div>
