/**
 * Directories are open to anyone: an entry must never point at the listener's own network. A name
 * without a dot is always a machine nearby.
 */
const PRIVATE_HOST =
  /^(0\.[\d.]+|127\.[\d.]+|10\.\d+\.\d+\.\d+|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.[\d.]+|192\.168\.[\d.]+|169\.254\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+|\[.*\]|[^.]+|.*\.(local|localhost|internal|intranet|lan|home|corp|home\.arpa))\.?$/;

/** Public names that only repeat an address: "10.0.0.1.nip.io", "192-168-1-1.sslip.io". */
const ADDRESS_IN_NAME =
  /(^|[.-])(0|10|127|169[.-]254|192[.-]168|172[.-](1[6-9]|2\d|3[01]))[.-]\d+([.-]\d+)*\.(nip|sslip|xip|localtest)\.\w+\.?$/;

export const isPrivateHost = (host: string) =>
  PRIVATE_HOST.test(host) || ADDRESS_IN_NAME.test(host);

export function httpUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    const web = url.protocol === 'http:' || url.protocol === 'https:';
    return web && !isPrivateHost(url.hostname) ? url.href : '';
  } catch {
    return '';
  }
}
