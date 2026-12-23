import type { ResolvedTheme } from '@/settings/theme';

export interface GlobePalette {
  land: string;
  water: string;
  green: string;
  border: string;
  road: string;
  label: string;
  halo: string;
  station: string;
  stationCore: string;
  /** Opacity of the halo of light around each place. */
  glow: number;
  hub: string;
  atmosphere: number;
  /** RGB and maximum alpha of the night side. */
  night: [r: number, g: number, b: number, a: number];
}

export const PALETTES: Record<ResolvedTheme, GlobePalette> = {
  dark: {
    land: '#1f2b3d',
    water: '#0c1422',
    green: '#223244',
    border: '#3d506b',
    road: '#2f4059',
    label: '#b9c8da',
    halo: '#0c1422',
    station: '#ff9d3c',
    stationCore: '#ffe2b3',
    glow: 0.42,
    hub: '#8fa5c0',
    atmosphere: 0.55,
    night: [3, 6, 14, 0.62],
  },
  // A printed globe: flat cobalt sea, paper land, orange pins.
  light: {
    land: '#f7f7f4',
    water: '#1f49d6',
    green: '#ecece7',
    border: '#aeb3c6',
    road: '#d5d7de',
    label: '#141c4a',
    halo: '#f7f7f4',
    station: '#ff4d12',
    stationCore: '#ff4d12',
    glow: 0,
    hub: '#8ea6f5',
    atmosphere: 0,
    night: [8, 14, 66, 0.46],
  },
};
