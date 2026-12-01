import { beforeEach, describe, expect, it } from 'vitest';
import { clearPins, colorOf, pin, ui, view } from './app.svelte';
import { NEUTRAL_COLOR, SERIES, type Selection } from './selection';

const cell = (lon: number, lat: number): Selection => ({ kind: 'cell', lon, lat });
const eco = (id: string): Selection => ({ kind: 'region', scheme: 'ecoregion', id });
const biome = (id: string): Selection => ({ kind: 'region', scheme: 'biome', id });
const rowsOf = (c: Selection, e: Selection, b: Selection) => [
  { role: 'cell' as const, sel: c },
  { role: 'ecoregion' as const, sel: e },
  { role: 'biome' as const, sel: b }
];

describe('series colors', () => {
  beforeEach(() => {
    clearPins();
    ui.rows = [];
  });

  it('never gives an unpinned row a color that a different pin holds', () => {
    for (const s of [cell(-62, -6), eco('1'), biome('1')]) pin(s);
    ui.rows = rowsOf(cell(10, 50), eco('2'), biome('4'));
    const pinned = new Set(view.pins.map(colorOf));
    const shown = ui.rows.map((r) => colorOf(r.sel));
    expect(shown.filter((c) => pinned.has(c))).toEqual([]);
    expect(shown[0]).toBe(SERIES[3]);
    expect(shown.slice(1)).toEqual([NEUTRAL_COLOR, NEUTRAL_COLOR]);
  });

  it('keeps the color a row shows when it is pinned', () => {
    pin(eco('1'));
    ui.rows = rowsOf(cell(10, 50), eco('2'), biome('4'));
    const before = ui.rows.map((r) => colorOf(r.sel));
    pin(ui.rows[1].sel);
    expect(ui.rows.map((r) => colorOf(r.sel))).toEqual(before);
    expect(new Set(before).size).toBe(3);
  });
});
