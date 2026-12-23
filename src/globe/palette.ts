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
    hub: '#8fa5c0',
    atmosphere: 0.55,
    night: [3, 6, 14, 0.62],
  },
  light: {
    land: '#f7f9f8',
    water: '#b4d0e2',
    green: '#e3ece2',
    border: '#a9bccb',
    road: '#dbe4ea',
    label: '#33495c',
    halo: '#f7f9f8',
    station: '#e5502c',
    stationCore: '#a82608',
    hub: '#5e788f',
    atmosphere: 0.75,
    night: [24, 48, 92, 0.34],
  },
};
