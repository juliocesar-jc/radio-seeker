import { addProtocol } from 'maplibre-gl';

/** Land under every tile of the world map. The tiles themselves only draw the water. */
export const GROUND = 'ground';

const EXTENT = 4096;
/** Past the edges, so no seam shows between neighbours. */
const BLEED = 64;

const varint = (value: number): number[] =>
  value < 128 ? [value] : [(value & 127) | 128, ...varint(value >>> 7)];
const zigzag = (value: number) => varint(value < 0 ? -value * 2 - 1 : value * 2);
const field = (id: number, bytes: number[]) => [(id << 3) | 2, ...varint(bytes.length), ...bytes];

/** A vector tile layer with a single square, as big as the tile. */
export function groundLayer(): Uint8Array {
  const side = EXTENT + BLEED * 2;
  const geometry = [
    9, // Move to one point.
    ...zigzag(-BLEED),
    ...zigzag(-BLEED),
    26, // Line to three more.
    ...[side, 0, 0, side, -side, 0].flatMap(zigzag),
    15, // Close.
  ];
  const polygon = [(3 << 3) | 0, 3];
  const layer = [
    ...[(15 << 3) | 0, 2],
    ...field(1, [...new TextEncoder().encode(GROUND)]),
    ...field(2, [...polygon, ...field(4, geometry)]),
    ...[(5 << 3) | 0, ...varint(EXTENT)],
  ];
  return new Uint8Array(field(3, layer));
}

let registered = false;

/**
 * The world map, with land in each tile. Painting the land behind the whole map instead leaves the
 * sea white wherever a tile is still on its way. A tile is a list of layers, so adding one is
 * writing it at the end.
 */
export function registerWorld() {
  if (registered) return;
  registered = true;
  const ground = groundLayer();
  addProtocol('world', async ({ url, type }, { signal }) => {
    const response = await fetch(url.replace('world:', 'https:'), { signal });
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    if (type === 'json') {
      const about = (await response.json()) as { tiles: string[] };
      return {
        data: { ...about, tiles: about.tiles.map((tile) => tile.replace('https:', 'world:')) },
      };
    }
    const tile = new Uint8Array(await response.arrayBuffer());
    const data = new Uint8Array(tile.length + ground.length);
    data.set(tile);
    data.set(ground, tile.length);
    return { data: data.buffer };
  });
}
