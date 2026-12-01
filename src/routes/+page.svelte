<script lang="ts">
  import { resolve } from '$app/paths';
  import { tick } from 'svelte';
  import Schematic from '#lib/components/Schematic.svelte';

  let full = $state(false);

  async function readAbstract() {
    full = true;
    await tick();
    document.getElementById('abstract')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
</script>

<svelte:head>
  <title>Plant Trait Atlas</title>
  <meta name="description" content="Beyond the mean: a global atlas of plant trait distributions. Global maps of the full distribution of 37 plant traits. Manuscript in preparation; data under embargo." />
</svelte:head>

<div class="wrap page">
  <div class="article">
    <article class="article-main">
      <div class="art-head">
        <p class="status">Manuscript in preparation</p>
        <h1>Beyond the mean: a global atlas of plant trait distributions</h1>
        <p class="authors">Daniel Lusk<sup>1</sup>, Sophie Wolf<sup>2</sup>, Clemens Mosig<sup>2</sup>, Negin Katal<sup>1</sup>, Carsten F. Dormann<sup>1</sup>, Teja Kattenborn<sup>1</sup>, Jens Kattge<sup>3,4</sup>, Helge Bruelheide<sup>5,4</sup>, Gabriella Damasceno<sup>4,5</sup></p>
        <p class="affil"><sup>1</sup>University of Freiburg · <sup>2</sup>Leipzig University · <sup>3</sup>Max Planck Institute for Biogeochemistry · <sup>4</sup>German Centre for Integrative Biodiversity Research (iDiv) Halle-Jena-Leipzig · <sup>5</sup>Martin Luther University Halle-Wittenberg</p>
        <div class="poster-compact">
          <p><strong>AGU 2026 poster B41L-2148</strong> · Thu 10 Dec, 08:30–12:00 · Moscone South Poster Hall, San Francisco</p>
          <p>Data under embargo until publication. The Explorer shows a coarser 10 km version.</p>
        </div>
        <div class="btn-row">
          <a class="btn primary" href={resolve('explore/')}>Open the Explorer</a>
          <button class="btn" type="button" onclick={readAbstract}>Read the abstract</button>
        </div>
      </div>

      <p class="lead">Plants differ widely in their leaves, wood, roots, and internal structure, and those differences shape how they grow, use water, and survive drought. Global maps of these characteristics exist, but each location gets a single average value, hiding the variety of plants growing there. Two places can share the same average while one holds a uniform plantation and the other a mixed forest.</p>

      <figure class="figure" aria-labelledby="figcap">
        <div class="fig-panels">
          <div><p class="ftitle">Uniform plantation</p><Schematic kind="uniform" /></div>
          <div><p class="ftitle">Mixed forest</p><Schematic kind="mixed" /></div>
        </div>
        <figcaption class="figcap" id="figcap">Schematic with hypothetical values. Both communities have a mean plant height of 12 m. A map of means shows them as identical; the atlas maps the full distribution.</figcaption>
      </figure>

      <h2>The maps</h2>
      <p>We built global maps, at one-kilometer detail, describing the full range of each characteristic within a location rather than only its average. They cover 37 characteristics, built by linking millions of plant sightings, contributed largely by volunteer naturalists and expert field surveyors, to laboratory measurements, then relating these to climate and satellite data.</p>

      <h2 id="abstract">Abstract</h2>
      <p class="abstract-title">Crowdsourced biodiversity monitoring resolves plant trait distributions globally</p>
      <p class="muted small">As submitted to the AGU 2026 Annual Meeting.</p>
      <p>Plant functional traits govern resource acquisition, stress tolerance, and carbon, water, and nutrient cycles, yet global understanding of functional diversity has largely been reduced to the community-weighted mean (CWM). Recent work combining citizen science species observations with remote sensing has improved CWM mapping, but such maps still fail to capture community-level trait distributions, leaving functional diversity patterns unresolved at global scale.</p>
      <div id="absMore" hidden={!full}>
        <p>Leveraging the growing volume of crowdsourced plant species occurrences worldwide, we mapped trait distributions as probability histograms for 37 plant traits (31 leaf, wood, root, and reproductive; 6 hydraulic) globally at 1 km scale by linking GBIF occurrences and sPlot vegetation surveys to TRY trait measurements. These were modeled from climate and remote sensing data and validated by spatial cross-validation against unseen vegetation surveys, with agreement summarized by biome to test transfer across vegetation types.</p>
        <p>Histogram intersection (HI) between biome-mean predicted and observed distributions was 86-97%, whereas mean HI across grid cells within biomes was 50-59%; temperate and boreal forests ranked highest on both. Modeling histograms also improved CWM prediction: histogram-derived means outperformed per-trait CWM models for 23 traits, with R<sup>2</sup> improvement of 0.01-0.16. Each map carries an area-of-applicability mask and a cross-fold histogram-intersection variability layer as prediction quality indicators.</p>
        <p>Agreement is consistent across biomes despite large differences in sample size, suggesting that trait distribution patterns can be learned even where observations are sparse. The gap between biome-mean and grid-cell agreement separates large-scale trait structure, which the maps reproduce closely, from local detail, where model error and sampling noise in the reference histograms both contribute. Predicting all trait distributions jointly also outperforms independent per-trait CWM regression, suggesting that distributional detail may improve CWM estimation.</p>
        <p>The growing data treasure of crowdsourced biodiversity monitoring and Earth observation therefore enables prediction of within-community trait variation, yielding, to our knowledge, the first global maps of plant trait distributions.</p>
      </div>
      <button class="linkbtn" type="button" aria-expanded={full} aria-controls="absMore" onclick={() => (full = !full)}>{full ? 'Show less' : 'Read the full abstract'}</button>

      <div class="callout">
        <div>
          <h2>Explore the maps</h2>
          <p>Compare a 10 km cell with its ecoregion and biome, trait by trait.</p>
        </div>
        <a class="btn primary" href={resolve('explore/')}>Open the Explorer</a>
      </div>

      <p class="also">Also from this project: <a href={resolve('studies/trait-maps-2026/')}>Global plant trait maps, published in Nature Communications (2026)</a></p>
    </article>

    <aside class="rail" aria-label="Study details">
      <section>
        <h2>AGU 2026 poster</h2>
        <dl>
          <dt>Poster</dt><dd>B41L-2148</dd>
          <dt>Date</dt><dd>Thursday 10 December 2026</dd>
          <dt>Time</dt><dd>08:30–12:00</dd>
          <dt>Place</dt><dd>Moscone South Poster Hall, San Francisco</dd>
          <dt>Session</dt><dd>B062 Leveraging Remote Sensing for Biodiversity and Habitat Quality Assessments</dd>
        </dl>
      </section>
      <section>
        <h2>Data status</h2>
        <p>Under embargo until publication. The Explorer shows a coarser 10 km version. The full 1 km data will be released with the paper.</p>
      </section>
      <section>
        <h2>Sources</h2>
        <ul>
          <li><a href="https://www.gbif.org/">GBIF</a> <span class="muted">citizen science occurrences</span></li>
          <li><a href="https://www.idiv.de/en/splot.html">sPlot</a> <span class="muted">vegetation plots</span></li>
          <li><a href="https://www.try-db.org/">TRY</a> <span class="muted">trait measurements</span></li>
        </ul>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Daniel Lusk<br /><span class="muted">daniel.lusk [at] geosense.uni-freiburg.de</span></p>
        <p class="muted">PANOPS (DFG project 504978936), Chair of Sensor-based Geoinformatics, University of Freiburg</p>
      </section>
    </aside>
  </div>
</div>

<style>
  .art-head { display: flex; flex-direction: column; }
  .art-head .btn-row { margin: 0 0 32px; }
  .poster-compact { display: none; font-size: 14px; line-height: 1.5; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); padding: 12px 0; margin: 0 0 24px; }
  .poster-compact p { margin: 0; }
  .poster-compact p + p { margin-top: 4px; color: var(--text-2); }
  .figure { margin: 40px 0 8px; }
  .fig-panels { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .ftitle { font-size: 14px; font-weight: 600; margin: 0 0 4px; }
  @media (max-width: 980px) {
    .poster-compact { display: block; }
  }
  @media (max-width: 760px) {
    .art-head .affil { order: 5; margin: 16px 0 24px; }
    .art-head .btn-row { margin: 0; }
    .art-head .poster-compact { margin: 0 0 16px; }
    .fig-panels { grid-template-columns: 1fr; gap: 16px; }
  }
</style>
