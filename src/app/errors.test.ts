import { expect, it } from 'vitest';
import { anonymous } from './errors';

it('leaves out what an address may tell about someone', () => {
  expect(anonymous('at https://a.app/together#secret-room:3:4')).toBe(
    'at https://a.app/together:3:4',
  );
  expect(anonymous('failed https://a.app/search?q=my+secret now')).toBe(
    'failed https://a.app/search now',
  );
  expect(anonymous('x'.repeat(900))).toHaveLength(300);
});
