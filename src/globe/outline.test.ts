import { describe, expect, it } from 'vitest';
import { landOutline } from './outline';

describe('rough land', () => {
  it('has continents and no ribbon around the planet', async () => {
    const { features } = await landOutline();
    const polygons = features.flatMap((f) =>
      f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [],
    );
    expect(polygons.length).toBeGreaterThan(100);
    for (const [ring = []] of polygons) {
      const lons = ring.map(([lon = 0]) => lon);
      const lats = ring.map(([, lat = 0]) => lat);
      if (Math.max(...lons) - Math.min(...lons) < 300) continue;
      expect(Math.max(...lats) - Math.min(...lats)).toBeGreaterThan(5);
    }
  });
});
