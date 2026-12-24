import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const policies = (
  JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  }
).headers.flatMap(({ source, headers }) =>
  headers.filter((h) => h.key === 'Content-Security-Policy').map((h) => ({ source, ...h })),
);

it.each([
  ['index.html', '/((?!old(?:/|$)).*)'],
  ['public/old/index.html', '/old(.*)'],
])('the policy of %s allows its inline scripts, and no others', (file, source) => {
  const policy = policies.find((p) => p.source === source)?.value ?? '';
  const allowed = /script-src ([^;]+)/.exec(policy)?.[1]?.split(' ') ?? [];
  const scripts = [...readFileSync(file, 'utf8').matchAll(/<script>(.*?)<\/script>/gs)];
  const hashes = scripts.map(
    ([, body = '']) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`,
  );
  expect(new Set(allowed)).toEqual(new Set(["'self'", ...hashes]));
});
