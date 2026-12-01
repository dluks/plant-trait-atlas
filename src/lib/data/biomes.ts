/** The 14 biomes shared by Olson et al. (2001) and RESOLVE Ecoregions 2017. */
export const BIOMES = [
  'Tropical and subtropical moist broadleaf forests',
  'Tropical and subtropical dry broadleaf forests',
  'Tropical and subtropical coniferous forests',
  'Temperate broadleaf and mixed forests',
  'Temperate conifer forests',
  'Boreal forests and taiga',
  'Tropical and subtropical grasslands, savannas and shrublands',
  'Temperate grasslands, savannas and shrublands',
  'Flooded grasslands and savannas',
  'Montane grasslands and shrublands',
  'Tundra',
  'Mediterranean forests, woodlands and scrub',
  'Deserts and xeric shrublands',
  'Mangroves'
];

/**
 * One color per biome, in BIOMES order (biome id = index + 1). Hues follow the
 * usual ecological reading (greens forest, yellows grassland, sand desert);
 * neighbors in hue differ in lightness so the map reads without color alone.
 */
export const BIOME_COLORS = [
  '#255606', // tropical moist broadleaf
  '#90a10c', // tropical dry broadleaf
  '#17a293', // tropical coniferous
  '#a1c290', // temperate broadleaf and mixed
  '#064545', // temperate conifer
  '#5c6fbc', // boreal
  '#ebc30e', // tropical grasslands and savannas
  '#fce89b', // temperate grasslands
  '#1da3cd', // flooded grasslands
  '#865945', // montane grasslands
  '#c9c1b4', // tundra (warm gray, so it does not read as water)
  '#d16b66', // Mediterranean
  '#fae2cd', // deserts
  '#a53683' // mangroves
];
