import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { render, sitemap } from '../../src/seo/html.ts';

const template = readFileSync('index.html', 'utf8');
const page = {
  path: '/station/x"y',
  lang: 'pt',
  title: 'Rádio </title><script>alert(1)</script> $& "A"',
  description: 'Uma & outra',
  image: { url: 'https://a.b/c.png?x=1&y=2', wide: false },
  body: '<h1>Rádio</h1>',
  data: { name: '</script><script>alert(2)</script>' },
};

it('a page says what it is about in every place that is read', () => {
  const html = render(template, page).replace(/\s+/g, ' ');
  const safe = 'Rádio &lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt; $&amp; &quot;A&quot;';
  expect(html).toContain('<html lang="pt"');
  expect(html).toContain(`<title>${safe} · Radio Seeker</title>`);
  expect(html).toContain('name="description" content="Uma &amp; outra"');
  expect(html).toContain(`property="og:title" content="${safe}"`);
  expect(html).toContain('property="og:image" content="https://a.b/c.png?x=1&amp;y=2"');
  expect(html).toContain('name="twitter:card" content="summary"');
  expect(html).toMatch(/<link rel="canonical" href="https:[^"]+\/station\/x%22y"/);
  expect(html).toContain('<main class="boot-page"><h1>Rádio</h1></main>');
});

it('the name of a radio cannot become code', () => {
  const scripts = [...render(template, page).matchAll(/<script/g)].length;
  // The theme, the app and the data about the page.
  expect(scripts).toBe(3);
});

it('writes addresses a sitemap accepts', () =>
  expect(sitemap(['/station/a&b'], '2026-12-24')).toContain('/station/a&amp;b</loc>'));
