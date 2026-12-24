/**
 * Packs what draws the previews of shared links into `build`, with the fonts, the flags and the page
 * it needs, so nothing has to be found on the machine that runs it.
 */
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = `${root}build`;

await rm(out, { recursive: true, force: true });
await build({
  root,
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  resolve: { alias: { '@': `${root}src` } },
  define: { 'process.env.NODE_ENV': '"production"' },
  ssr: { noExternal: true, external: ['sharp', 'fontkit'] },
  build: { ssr: `${root}server/preview.ts`, outDir: out, target: 'node22', emptyOutDir: true },
});
await mkdir(`${out}/fonts`);
await Promise.all([
  cp(`${root}dist/index.html`, `${out}/index.html`),
  cp(`${root}node_modules/flag-icons/flags/4x3`, `${out}/flags`, { recursive: true }),
  ...['latin', 'latin-ext', 'vietnamese'].map((name) =>
    cp(
      `${root}node_modules/@fontsource-variable/archivo/files/archivo-${name}-standard-normal.woff2`,
      `${out}/fonts/${name}.woff2`,
    ),
  ),
]);
console.log(`Previews packed: ${(await readdir(out)).length} entries in build`);
