const RAD = Math.PI / 180;

export interface SunPosition {
  /** Latitude where the sun is overhead. */
  declination: number;
  /** Longitude where the sun is overhead. */
  longitude: number;
}

/** Low-precision solar position (NOAA), accurate to a fraction of a degree. */
export function sunPosition(date: Date): SunPosition {
  const days = date.getTime() / 86_400_000 - 10_957.5;
  const meanLongitude = (280.46 + 0.9856474 * days) % 360;
  const anomaly = (357.528 + 0.9856003 * days) * RAD;
  const ecliptic = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const obliquity = 23.439 * RAD;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(ecliptic)) / RAD;
  const ascension = Math.atan2(Math.cos(obliquity) * Math.sin(ecliptic), Math.cos(ecliptic)) / RAD;
  const sidereal = (280.46061837 + 360.98564736629 * days) % 360;
  const longitude = ((((ascension - sidereal + 540) % 360) + 360) % 360) - 180;
  return { declination, longitude };
}

/** Sine of the sun's altitude at a point: 1 overhead, 0 at the horizon, negative at night. */
export function sunAltitude(sun: SunPosition, lat: number, lon: number): number {
  return (
    Math.sin(lat * RAD) * Math.sin(sun.declination * RAD) +
    Math.cos(lat * RAD) * Math.cos(sun.declination * RAD) * Math.cos((lon - sun.longitude) * RAD)
  );
}
