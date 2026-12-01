<script lang="ts">
  import Meta from '#lib/components/Meta.svelte';
  import { asset, resolve } from '$app/paths';

  // Trait | TRY ID | unit | cross-validated Pearson r; * experimental (r < 0.5).
  const TABLE = `Conduit element length*|282|µm|0.45;Dispersal unit length*|237|mm|0.36;LDMC*|47|g g⁻¹|0.47;Leaf area|3113|mm²|0.59;Leaf C|13|mg g⁻¹|0.55;Leaf C/N ratio|146|g g⁻¹|0.57;Leaf δ15N|78|‰|0.56;Leaf dry mass|55|g|0.50;Leaf fresh mass*|163|g|0.49;Leaf length*|144|mm|0.49;Leaf N (area)|50|g m⁻²|0.63;Leaf N (mass)|14|mg g⁻¹|0.56;Leaf P|15|mg g⁻¹|0.54;Leaf thickness|46|mm|0.52;Leaf water content*|3120|g g⁻¹|0.48;Leaf width|145|mm|0.51;Plant height*|3106|m|0.45;Rooting depth|6|m|0.60;Seed germination rate*|95|days|0.47;Seed length*|27|mm|0.39;Seed mass*|26|mg|0.47;Seed number*|138|–|0.43;SLA|3117|m² kg⁻¹|0.63;SRL*|1080|cm g⁻¹|0.46;SRL (fine)*|614|cm g⁻¹|0.43;SSD|4|g cm⁻³|0.59;Stem conduit density|169|mm⁻²|0.56;Stem conduit diameter|281|µm|0.60;Stem diameter*|21|m|0.48;Wood fiber lengths*|289|µm|0.39;Wood ray density*|297|mm⁻¹|0.22`
    .split(';')
    .map((s) => {
      const [n, id, unit, r] = s.split('|');
      return { name: n.replace('*', ''), exp: n.endsWith('*'), id, unit, r: Number(r), rs: r };
    });

  let sort = $state<{ key: 'name' | 'r'; dir: number }>({ key: 'name', dir: 1 });
  const rows = $derived(
    TABLE.slice().sort((a, b) => (sort.key === 'r' ? (a.r - b.r) * sort.dir : a.name.localeCompare(b.name) * sort.dir))
  );
  function sortBy(key: 'name' | 'r') {
    sort = { key, dir: sort.key === key ? -sort.dir : key === 'r' ? -1 : 1 };
  }
  const ariaSort = (key: 'name' | 'r') => (sort.key === key ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none');

  const CITE_ARTICLE =
    'Lusk, D., Wolf, S., Svidzinska, D., … Kattenborn, T. (2026). Crowdsourced biodiversity monitoring fills gaps in global plant trait mapping. Nature Communications 17, 1203. doi:10.1038/s41467-026-68996-y';
  const CITE_DATA =
    'Lusk D., Wolf S., Svidzinska D., Kattenborn T. (2026). Global plant trait maps based on crowdsourced biodiversity monitoring and Earth observation - 1 km - All PFTs (v1.0.0). Zenodo. doi:10.5281/zenodo.14646322';
  let copied = $state('');
  async function copy(which: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copied = which;
    } catch {
      copied = `${which}-failed`;
    }
    setTimeout(() => (copied = ''), 2000);
  }
  const copyLabel = (which: string) => (copied === which ? 'Copied' : copied === `${which}-failed` ? 'Select the text to copy' : 'Copy citation');
</script>

<Meta title="Global plant trait maps (2026) · Plant Trait Atlas" description="Crowdsourced biodiversity monitoring fills gaps in global plant trait mapping. Lusk et al., Nature Communications 17, 1203 (2026)." path="studies/trait-maps-2026/" />

<div class="wrap page">
  <p class="crumbs"><a href={resolve('studies/')}>Studies</a> / Nature Communications 2026</p>
  <div class="article">
    <article class="article-main">
      <p class="status">Published in Nature Communications 17, 1203 (2026)</p>
      <h1>Crowdsourced biodiversity monitoring fills gaps in global plant trait mapping</h1>
      <p class="authors">Lusk D., Wolf S., Svidzinska D., et al.</p>
      <details class="authors-all">
        <summary>Show all 49 authors</summary>
        <p>Daniel Lusk, Sophie Wolf, Daria Svidzinska, Carsten F. Dormann, Jens Kattge, Helge Bruelheide, Francesco Maria Sabatini, Gabriella Damasceno, Álvaro Moreno Martínez, Cyrille Violle, Daniel Hending, Georg J. A. Hähn, Solana Tabeni, Shyam Phartyal, Fernando Gonçalves, Holger Kreft, Marco Schmidt, Han Chen, Behlül Güler, Jiri Dolezal, Remigiusz Pielech, Anaclara Guido, Ciara Dwyer, Francesca Napoleone, Jacob Willie, André Luís Gasper, Manuel J. Macía, Milan Chytrý, Jonathan Lenoir, Dinesh Thakur, Jürgen Dengler, Sebastian Świerszcz, Jan Altman, Ladislav Mucina, Ashish N. Nerlekar, Kaoru Kakinuma, Pravin Rawat, Zvjezdana Stančić, Riccardo Testolin, Mohamed Z. Hatim, Flávio Rodrigues, Jürgen Homeier, Marcia C. M. Marques, James K. McCarthy, M. A. El-Sheikh, Kirill Korznikov, Kilian Gerberding, Teja Kattenborn.</p>
      </details>
      <div class="btn-row">
        <a class="btn primary" href="https://doi.org/10.1038/s41467-026-68996-y">Paper <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3H3v10h10v-3M9 3h4v4M13 3L7 9" /></svg></a>
        <a class="btn" href="https://global-traits.projects.earthengine.app/view/global-traits">Data viewer</a>
        <a class="btn" href="https://zenodo.org/records/14646322">Download</a>
        <a class="btn" href="https://github.com/GeoSense-Freiburg/cit-sci-traits">Code</a>
      </div>

      <figure class="thumb">
        <a href={asset('figures/lusk2026-fig3-trait-maps.webp')} aria-label="Open the full figure">
          <img
            src={asset('figures/lusk2026-fig3-americas.webp')}
            width="1440"
            height="864"
            loading="lazy"
            alt="Maps of six traits (leaf N per area, SLA, stem conduit diameter, rooting depth, leaf area and stem specific density) over Central and South America, each with its color scale."
          />
        </a>
        <figcaption class="figcap">Six of the 31 trait maps at 1 km over Central and South America, cropped from Lusk et al. (2026), Fig. 3, CC BY 4.0. <a href={asset('figures/lusk2026-fig3-trait-maps.webp')}>Full figure</a> with Europe and Africa.</figcaption>
      </figure>

      <h2>Abstract</h2>
      <p>Plant functional traits are fundamental to ecosystem dynamics and Earth system processes, but their global characterization is limited by the availability of field surveys and trait measurements. Recent expansions in biodiversity data aggregation, including large collections of vegetation surveys, citizen science observations, and trait measurements, offer new opportunities to overcome these constraints. Here we demonstrate that combining these diverse data sources with high-resolution Earth observation data enables accurate modeling of key plant traits at up to 1 km resolution. Our approach achieves high predictive power, reaching correlations up to 0.63 (15 of 31 traits exceeding 0.50) and improved spatial transferability, effectively bridging gaps in under-sampled regions. By capturing a broad range of traits with high spatial coverage, these maps can enhance our understanding of plant community properties and ecosystem functioning globally, and can serve as useful tools in modeling global biogeochemical processes and informing worldwide conservation efforts. Ultimately, our framework highlights the power and necessity of crowdsourced biodiversity data in high-resolution plant trait modeling. We anticipate that advancements in biodiversity data collection and remote sensing capabilities will further refine global trait mapping, fostering a dynamic trait-based understanding of the biosphere.</p>

      <h2>Methods</h2>
      <p>Vegetation occurrences from citizen science sources (CIT) and vegetation plot surveys (SCI) were matched with mean trait values by species name with trait databases. This served to produce three training data sets (CIT, SCI, and a combination of the two) used to extrapolate community-level trait values as a function of environmental and Earth observation data. Ensemble gradient-boosting was used for trait modeling. Earth observation datasets used as predictors include: MODIS surface reflectance, SoilGrids2.0 soil properties, WorldClim Bioclimatic variables, and the Vegetation Optical Depth Climate Archive (VODCA).</p>

      <h2>Usage notes</h2>
      <p>Maps of 31 plant functional traits as defined in the TRY Plant Trait Database at 1 km resolution and global extent, extrapolated by ensemble models trained on ~40 million citizen science species observations from GBIF and sPlot vegetation plots with TRY trait data and global Earth observation datasets. Use the coefficient of variation and area of applicability layers, and check per-trait model performance (raster metadata, Table A.1). Current maps cover shrubs, trees and grasses.</p>

      <h2 id="traits">Traits and model performance</h2>
      <p class="muted small">Cross-validated Pearson <i>r</i> for each of the 31 traits. * Experimental (<i>r</i> &lt; 0.5).</p>
      <div class="table-wrap">
        <table class="traits">
          <thead>
            <tr>
              <th scope="col" aria-sort={ariaSort('name')}><button class="sortbtn" type="button" onclick={() => sortBy('name')}>Trait</button></th>
              <th scope="col" class="num">TRY ID</th>
              <th scope="col">Unit</th>
              <th scope="col" class="num" aria-sort={ariaSort('r')}><button class="sortbtn" type="button" onclick={() => sortBy('r')}>Pearson <i>r</i></button></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as t (t.id)}
              <tr class:exp={t.exp}>
                <td>{#if t.name === 'Leaf δ15N'}Leaf δ<sup>15</sup>N{:else}{t.name}{/if}{t.exp ? ' *' : ''}</td>
                <td class="num">{t.id}</td>
                <td>{t.unit}</td>
                <td class="num">{t.rs}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <h2>How to cite</h2>
      <div class="cite">
        <p class="who">Article</p>
        <p>{CITE_ARTICLE}</p>
        <button class="btn sm" type="button" onclick={() => copy('article', CITE_ARTICLE)}>{copyLabel('article')}</button>
      </div>
      <div class="cite">
        <p class="who">Dataset</p>
        <p>{CITE_DATA}</p>
        <button class="btn sm" type="button" onclick={() => copy('data', CITE_DATA)}>{copyLabel('data')}</button>
      </div>
    </article>

    <aside class="rail" aria-label="Publication details">
      <section>
        <h2>Publication</h2>
        <dl>
          <dt>Journal</dt><dd>Nature Communications 17, 1203</dd>
          <dt>Year</dt><dd>2026</dd>
          <dt>DOI</dt><dd><a class="doi" href="https://doi.org/10.1038/s41467-026-68996-y">10.1038/s41467-026-68996-y</a></dd>
          <dt>Traits</dt><dd>31, at 1 km</dd>
        </dl>
      </section>
      <section>
        <h2>Data and code</h2>
        <ul>
          <li><a href="https://global-traits.projects.earthengine.app/view/global-traits">Data viewer</a> <span class="muted">Google Earth Engine</span></li>
          <li><a href="https://zenodo.org/records/14646322">Download</a> <span class="muted">Zenodo</span></li>
          <li><a href="https://github.com/GeoSense-Freiburg/cit-sci-traits">Code</a> <span class="muted">GitHub</span></li>
        </ul>
      </section>
      <section>
        <h2>Related</h2>
        <ul>
          <li><a href="https://www.nature.com/articles/s41559-022-01904-x">Wolf et al. (2022)</a> <span class="muted">Citizen science plant observations encode global trait patterns. Nature Ecology &amp; Evolution</span></li>
          <li><a href={resolve('/')}>Beyond the mean</a> <span class="muted">trait distributions, in preparation</span></li>
        </ul>
      </section>
    </aside>
  </div>
</div>

<style>
  .authors-all { font-size: 14px; color: var(--text-2); margin: 4px 0 0; }
  .authors-all summary { cursor: pointer; color: var(--accent); font-weight: 500; width: max-content; }
  .authors-all p { margin: 8px 0 0; }
  .thumb { margin: 32px 0 0; }
  .thumb > a { display: block; cursor: zoom-in; }
  .thumb img { display: block; width: 100%; height: auto; background: #ffffff; border-radius: 4px; }
  .doi { white-space: nowrap; font-size: 13px; }
  .table-wrap { overflow-x: auto; margin: 0 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { text-align: left; font-weight: 600; color: var(--text-2); border-bottom: 1px solid var(--rule-2); padding: 8px 12px 8px 0; white-space: nowrap; }
  td { border-bottom: 1px solid var(--rule); padding: 7px 12px 7px 0; vertical-align: middle; }
  .num { text-align: right; }
  tr.exp td { color: var(--text-2); }
  .sortbtn { background: none; border: 0; padding: 0; cursor: pointer; font-weight: 600; color: var(--text-2); display: inline-flex; gap: 4px; align-items: center; }
  .sortbtn:hover { color: var(--text); }
  .cite { border-top: 1px solid var(--rule); padding: 16px 0 4px; margin: 0; font-size: 15px; }
  .cite .who { font-weight: 600; font-size: 14px; margin: 0 0 4px; }
  .cite p { margin: 0 0 12px; }
</style>
