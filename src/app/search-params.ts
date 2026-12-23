/** Readable URLs: `?genre=jazz,blues&country=BR` instead of JSON. */
const LISTS = new Set(['genre', 'country', 'lang', 'codec', 'source']);

export function parseSearch(search: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of new URLSearchParams(search)) {
    result[key] = LISTS.has(key) ? value.split(',').filter(Boolean) : value;
  }
  return result;
}

export function stringifySearch(search: Record<string, unknown>): string {
  const pairs = Object.entries(search)
    .filter(([, value]) => value !== undefined && value !== '' && value !== false)
    .map(([key, value]) => {
      const text = Array.isArray(value)
        ? value.map((v) => encodeURIComponent(String(v))).join(',')
        : encodeURIComponent(String(value)).replaceAll('%20', '+');
      return `${encodeURIComponent(key)}=${text}`;
    });
  return pairs.length ? `?${pairs.join('&')}` : '';
}
