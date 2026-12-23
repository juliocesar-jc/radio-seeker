import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the content policy allows the inline theme script', () => {
  const script = /<script>(.*?)<\/script>/s.exec(readFileSync('index.html', 'utf8'))?.[1] ?? '';
  const hash = createHash('sha256').update(script).digest('base64');
  expect(readFileSync('vercel.json', 'utf8')).toContain(`'sha256-${hash}'`);
});
