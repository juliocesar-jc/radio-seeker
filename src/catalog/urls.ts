/** Directories are open to anyone: an entry must never point at the listener's own network. */
const PRIVATE_HOST =
  /^(localhost|0\.0\.0\.0|127\.[\d.]+|10\.\d+\.\d+\.\d+|192\.168\.[\d.]+|169\.254\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+|\[.*\]|.*\.(local|internal|lan))\.?$/;

export function httpUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    const web = url.protocol === 'http:' || url.protocol === 'https:';
    return web && !PRIVATE_HOST.test(url.hostname) ? url.href : '';
  } catch {
    return '';
  }
}
