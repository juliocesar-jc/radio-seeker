import type { Page } from './types.ts';

export const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** JSON inside a script element: nothing in it may close the element. */
export const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;

const SITE = 'https://radio-seeker.vercel.app';
export const absolute = (path: string) => new URL(path, SITE).href;

const setMeta = (html: string, attribute: string, name: string, content: string) =>
  html.replace(
    new RegExp(`(<meta\\s+${attribute}="${name}"\\s+content=")[^"]*(")`),
    (_, before: string, after: string) => before + escapeHtml(content) + after,
  );

/** The app's own page, already saying what it is about before any script runs. */
export function render(template: string, page: Page): string {
  const url = absolute(page.path);
  const title = `${page.title} · Radio Seeker`;
  let html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${page.lang}"`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`);
  html = setMeta(html, 'name', 'description', page.description);
  html = setMeta(html, 'property', 'og:title', page.title);
  html = setMeta(html, 'property', 'og:description', page.description);
  html = setMeta(html, 'property', 'og:image', page.image.url);
  html = setMeta(html, 'name', 'twitter:card', page.image.wide ? 'summary_large_image' : 'summary');
  const head = [
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    '<meta property="og:site_name" content="Radio Seeker" />',
    ...(page.data ? [jsonLd(page.data)] : []),
  ].join('\n    ');
  return html
    .replace('</head>', () => `  ${head}\n  </head>`)
    .replace('<!--page-->', () => `<main class="boot-page">${page.body}</main>`);
}

export const link = (path: string, text: string, detail = '') =>
  `<li><a href="${escapeHtml(path)}">${escapeHtml(text)}</a>${detail && ` <span>${escapeHtml(detail)}</span>`}</li>`;

export const list = (items: string[]) => (items.length ? `<ul>${items.join('')}</ul>` : '');

export function sitemap(paths: string[], date: string): string {
  const urls = paths.map(
    (path) => `<url><loc>${escapeHtml(absolute(path))}</loc><lastmod>${date}</lastmod></url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function sitemapIndex(files: string[], date: string): string {
  const maps = files.map(
    (file) => `<sitemap><loc>${absolute(file)}</loc><lastmod>${date}</lastmod></sitemap>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${maps.join('\n')}\n</sitemapindex>\n`;
}
