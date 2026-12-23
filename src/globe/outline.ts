import type { FeatureCollection, MultiPolygon, Position } from 'geojson';

const span = (values: number[]) => Math.max(...values) - Math.min(...values);

/** Small islands across the date line come as a ribbon around the whole planet. */
const isRibbon = ([ring = []]: Position[][]) =>
  span(ring.map(([lon = 0]) => lon)) > 300 && span(ring.map(([, lat = 0]) => lat)) < 5;

/** Coasts of the world in 20 KB (Natural Earth, public domain), shipped with the app. */
export async function landOutline(): Promise<FeatureCollection> {
  const [{ feature }, { default: topology }] = await Promise.all([
    import('topojson-client'),
    import('world-atlas/land-110m.json'),
  ]);
  const land = topology as unknown as Parameters<typeof feature>[0];
  const world = feature(land, land.objects.land as never) as unknown as
    | FeatureCollection<MultiPolygon>
    | FeatureCollection<MultiPolygon>['features'][number];
  const features = 'features' in world ? world.features : [world];
  return {
    type: 'FeatureCollection',
    features: features.map((part) => ({
      ...part,
      geometry: {
        type: 'MultiPolygon',
        coordinates: part.geometry.coordinates.filter((polygon) => !isRibbon(polygon)),
      },
    })),
  };
}
