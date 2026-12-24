import type { Codec, Source } from '../../src/catalog/format.ts';

/** What every provider adapter must produce, before cleaning, geocoding and merging. */
export interface RawStation {
  id: string;
  source: Source;
  name: string;
  /** What was cut from a crowded name. */
  note?: string;
  stream: string;
  homepage: string;
  logo: string;
  tags: string[];
  /** ISO 3166-1 alpha-2, or '' when unknown. */
  country: string;
  region: string;
  coords: [lat: number, lon: number] | null;
  /** ISO 639-1 codes. */
  languages: string[];
  codec: Codec;
  bitrate: number;
  hls: boolean;
  /** 0–1, comparable across providers. */
  popularity: number;
  votes: number;
  trend: number;
}

export interface Provider {
  source: Source;
  /** A required provider aborts the build when it fails; the others are skipped with a warning. */
  required: boolean;
  load: () => Promise<RawStation[]>;
}
