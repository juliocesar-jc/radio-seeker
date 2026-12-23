import type { FeatureCollection } from 'geojson';

/** Coasts of the world in 20 KB (Natural Earth, public domain), shipped with the app. */
export async function landOutline(): Promise<FeatureCollection> {
  const [{ feature }, { default: topology }] = await Promise.all([
    import('topojson-client'),
    import('world-atlas/land-110m.json'),
  ]);
  const land = topology as unknown as Parameters<typeof feature>[0];
  const shape = feature(land, land.objects.land as never) as unknown;
  return shape as FeatureCollection;
}
