import type { ResolvedTheme } from '@/settings/theme';
import type { BeaconLook } from './beacon';

export interface GlobePalette {
  land: string;
  water: string;
  green: string;
  border: string;
  road: string;
  label: string;
  halo: string;
  /** Names where it is dark, when the colours above would not stand out there. */
  nightLabel?: { text: string; halo: string };
  /** Thin edge of the planet, for when its dark side would melt into the sky. */
  limb?: string;
  /** Lights where it is night. */
  station: string;
  stationCore: string;
  /** Marks where the sun is up. */
  dayStation: string;
  dayStationCore: string;
  /** Opacity of the halo of light around each place. */
  glow: number;
  /** The station on air, and the wave that travels to it. */
  beacon: BeaconLook;
  hub: string;
  atmosphere: number;
  /** RGB and maximum alpha of the night side. */
  night: [r: number, g: number, b: number, a: number];
}

export const PALETTES: Record<ResolvedTheme, GlobePalette> = {
  dark: {
    land: '#31445d',
    water: '#0a111c',
    green: '#344a62',
    border: '#4b607e',
    road: '#3d5270',
    label: '#b9c8da',
    halo: '#0c1422',
    limb: 'rgb(150 182 226 / 0.34)',
    station: '#ff9d3c',
    stationCore: '#ffe2b3',
    dayStation: '#e8883a',
    dayStationCore: '#ffc98a',
    glow: 0.42,
    beacon: {
      color: '255 92 63',
      bright: '255 176 146',
      deep: '150 34 18',
      pale: '255 240 228',
      ground: ['27 40 58', '20 29 43'],
    },
    hub: '#8fa5c0',
    atmosphere: 0.55,
    night: [3, 6, 14, 0.44],
  },
  // A printed globe: flat cobalt sea, paper land. Red pins by day, lights where night falls.
  light: {
    land: '#f7f7f4',
    water: '#1f49d6',
    green: '#ecece7',
    border: '#aeb3c6',
    road: '#d5d7de',
    label: '#121212',
    halo: '#f7f7f4',
    nightLabel: { text: '#ffffff', halo: '#1a2358' },
    station: '#ffb93f',
    stationCore: '#ffd27a',
    dayStation: '#e63c00',
    dayStationCore: '#e63c00',
    glow: 0.4,
    beacon: {
      color: '255 77 18',
      bright: '255 164 118',
      deep: '168 38 0',
      pale: '255 240 228',
      ground: ['247 247 244', '40 54 118'],
    },
    hub: '#8ea6f5',
    limb: 'rgb(16 38 128 / 0.55)',
    atmosphere: 0,
    night: [10, 25, 92, 0.84],
  },
};
