import type { FeatureCollection } from 'geojson';
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { Locale } from '@/i18n';
import { NIGHT_MAX_ZOOM, nightShape, nightTiles } from './night';
import type { GlobePalette } from './palette';
import { SIGNAL } from './signal';
import { GROUND } from './world';

export const STATIONS = 'stations';
/**
 * The same places in a single piece for the whole planet. Cut in tiles, some of them were always
 * late when the globe was spun fast, and their lights went out for a moment.
 */
export const STATIONS_FAR = 'stations-far';
/** Closer than this the single piece is not precise enough, and the tiles take over. */
const NEAR = 5;
export const OUTLINE = 'outline';
/** From the look of a place under the sun to the look of the same place at night. */
const byNight = (day: string | number, night: string | number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['get', 'night'],
  0.15,
  day,
  0.7,
  night,
];

/** Light shines at night; by day it is only a mark on the map. */
export const glowOpacity = (glow: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  0,
  byNight(glow * 0.12, glow),
  NEAR + 0.5,
  byNight(glow * 0.08, glow * 0.7),
  NEAR + 1,
  0,
];
export const CORE_OPACITY: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  NEAR + 0.5,
  0.95,
  NEAR + 1,
  0,
];
/** The tiles come in while the single piece is still there. */
const comingIn = (opacity: number | ExpressionSpecification): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  NEAR,
  0,
  NEAR + 0.5,
  opacity,
];

/** How far the first wave of light has travelled: 1 lights every place up. */
export function lit(reach: number, opacity: number | ExpressionSpecification) {
  if (reach >= 1) return opacity;
  const arrived = ['/', ['-', reach * 1.2, ['get', 'd']], 0.14];
  return ['*', 0.9, ['max', 0, ['min', 1, arrived]]] as unknown as ExpressionSpecification;
}

export const HIT_LAYERS = ['station-core', 'station-core-near', 'station-hub'];

const FONT = ['Noto Sans Regular'];

/** Colours of the names: light ones where the shadow of the planet falls. */
export function nameColors(palette: GlobePalette, now: Date) {
  const { label, halo, nightLabel } = palette;
  if (!nightLabel) return { text: label, halo };
  const byShadow = (night: string, day: string) =>
    ['case', ['within', nightShape(now)], night, day] as ExpressionSpecification;
  return { text: byShadow(nightLabel.text, label), halo: byShadow(nightLabel.halo, halo) };
}

export const NAME_LAYERS = ['country-names', 'city-names'];
const NAMES_FADE = { duration: 120, delay: 0 };

/** A quiet map: land, water, borders and names. The stations are what shines. */
export function buildStyle(
  palette: GlobePalette,
  locale: Locale,
  stations: FeatureCollection,
  coasts: FeatureCollection,
  now: Date,
): StyleSpecification {
  const name: ExpressionSpecification = [
    'coalesce',
    ['get', `name:${locale}`],
    ['get', 'name:latin'],
    ['get', 'name'],
  ];
  const names = nameColors(palette, now);
  const isHub: ExpressionSpecification = ['==', ['get', 'hub'], 1];
  const isPlace: ExpressionSpecification = ['==', ['get', 'hub'], 0];
  // Area grows with the number of stations, and dots keep up with the zoom.
  const radius = (scale: number): ExpressionSpecification => [
    'interpolate',
    ['exponential', 1.35],
    ['zoom'],
    0,
    ['*', scale, ['+', 0.7, ['*', 0.16, ['^', ['get', 'n'], 0.42]]]],
    4,
    ['*', scale, ['+', 1.7, ['*', 0.5, ['^', ['get', 'n'], 0.42]]]],
    10,
    ['*', scale, ['+', 5, ['*', 1.5, ['^', ['get', 'n'], 0.42]]]],
  ];

  const lights = (
    source: string,
    suffix: string,
    glow: ExpressionSpecification,
    core: ExpressionSpecification,
    zooms: { minzoom?: number; maxzoom?: number },
  ): LayerSpecification[] => [
    {
      id: `station-glow${suffix}`,
      type: 'circle',
      source,
      ...zooms,
      filter: isPlace,
      paint: {
        'circle-radius': radius(4),
        'circle-color': byNight(palette.dayStation, palette.station),
        'circle-blur': 1,
        'circle-opacity': glow,
      },
    },
    {
      id: `station-core${suffix}`,
      type: 'circle',
      source,
      ...zooms,
      filter: isPlace,
      paint: {
        'circle-radius': radius(1),
        'circle-color': byNight(palette.dayStationCore, palette.stationCore),
        'circle-opacity': core,
        'circle-stroke-color': byNight(palette.dayStation, palette.station),
        'circle-stroke-opacity': core,
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 2, 0, 6, 2],
      },
    },
  ];

  return {
    version: 8,
    projection: { type: 'globe' },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sky: {
      'atmosphere-blend': [
        'interpolate',
        ['linear'],
        ['zoom'],
        0,
        palette.atmosphere,
        5,
        palette.atmosphere * 0.6,
        7,
        0,
      ],
    },
    sources: {
      world: { type: 'vector', url: 'world://tiles.openfreemap.org/planet' },
      night: {
        type: 'raster',
        tiles: [nightTiles(palette.night, now)],
        tileSize: 256,
        maxzoom: NIGHT_MAX_ZOOM,
      },
      [STATIONS]: { type: 'geojson', data: stations },
      [STATIONS_FAR]: { type: 'geojson', data: stations, maxzoom: 0 },
      // In one piece too, for the same reason.
      [OUTLINE]: { type: 'geojson', data: coasts, maxzoom: 0, tolerance: 0 },
      [SIGNAL]: {
        type: 'geojson',
        lineMetrics: true,
        data: { type: 'FeatureCollection', features: [] },
      },
    },
    layers: [
      // Until the detailed map arrives, or without a connection: sea, and a rough drawing of the land.
      { id: 'sea', type: 'background', paint: { 'background-color': palette.water } },
      {
        id: OUTLINE,
        type: 'fill',
        source: OUTLINE,
        paint: { 'fill-color': palette.land, 'fill-antialias': true },
      },
      // Each tile brings its own land and covers the rough drawing with it.
      {
        id: GROUND,
        type: 'fill',
        source: 'world',
        'source-layer': GROUND,
        paint: { 'fill-color': palette.land, 'fill-antialias': false },
      },
      {
        id: 'green',
        type: 'fill',
        source: 'world',
        'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'farmland']]],
        paint: { 'fill-color': palette.green, 'fill-opacity': 0.7 },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'world',
        'source-layer': 'water',
        paint: { 'fill-color': palette.water },
      },
      {
        id: 'roads',
        type: 'line',
        source: 'world',
        'source-layer': 'transportation',
        minzoom: 6,
        filter: [
          'in',
          ['get', 'class'],
          ['literal', ['motorway', 'trunk', 'primary', 'secondary']],
        ],
        paint: {
          'line-color': palette.road,
          'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 6, 0.5, 12, 3],
        },
      },
      {
        id: 'regions',
        type: 'line',
        source: 'world',
        'source-layer': 'boundary',
        minzoom: 3.5,
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': palette.border, 'line-opacity': 0.45, 'line-width': 0.6 },
      },
      {
        id: 'countries',
        type: 'line',
        source: 'world',
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: {
          'line-color': palette.border,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 6, 1.4],
        },
      },
      {
        id: 'night',
        type: 'raster',
        source: 'night',
        paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' },
      },
      {
        id: 'station-hub',
        type: 'circle',
        source: STATIONS_FAR,
        // From far away these rings would only clutter the planet.
        minzoom: 2.4,
        maxzoom: 7,
        filter: isHub,
        paint: {
          'circle-radius': radius(1.5),
          'circle-color': 'transparent',
          'circle-stroke-color': palette.hub,
          'circle-stroke-width': 1.2,
          'circle-stroke-opacity': 0.75,
        },
      },
      {
        id: SIGNAL,
        type: 'line',
        source: SIGNAL,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 3.5, 6, 5],
          'line-gradient': [
            'interpolate',
            ['linear'],
            ['line-progress'],
            0,
            'rgba(0,0,0,0)',
            1,
            'rgba(0,0,0,0)',
          ],
        },
      },
      ...lights(STATIONS_FAR, '', glowOpacity(palette.glow), CORE_OPACITY, { maxzoom: NEAR + 1 }),
      ...lights(
        STATIONS,
        '-near',
        comingIn(byNight(palette.glow * 0.08, palette.glow * 0.7)),
        comingIn(0.95),
        { minzoom: NEAR - 0.5 },
      ),
      {
        id: 'country-names',
        type: 'symbol',
        source: 'world',
        'source-layer': 'place',
        minzoom: 1.8,
        maxzoom: 6,
        filter: ['==', ['get', 'class'], 'country'],
        layout: {
          'text-field': name,
          'text-font': FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 5, 15],
          'text-letter-spacing': 0.08,
          'text-max-width': 7,
          'symbol-sort-key': ['get', 'rank'],
        },
        paint: {
          'text-color': names.text,
          'text-halo-color': names.halo,
          'text-halo-width': 1.2,
          'text-opacity-transition': NAMES_FADE,
        },
      },
      {
        id: 'city-names',
        type: 'symbol',
        source: 'world',
        'source-layer': 'place',
        minzoom: 3.6,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: {
          'text-field': name,
          'text-font': FONT,
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 10, 16],
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 0.9,
          'symbol-sort-key': ['get', 'rank'],
        },
        paint: {
          'text-color': names.text,
          'text-halo-color': names.halo,
          'text-halo-width': 1.4,
          'text-opacity-transition': NAMES_FADE,
        },
      },
    ],
  };
}
