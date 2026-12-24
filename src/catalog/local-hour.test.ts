import { expect, it } from 'vitest';
import { localHour } from './local-hour';

it('knows the hour of each place, and when it changes', () => {
  expect(localHour('America/Sao_Paulo', new Date('2026-03-20T11:59:59Z'))).toBe(8);
  expect(localHour('America/Sao_Paulo', new Date('2026-03-20T12:00:00Z'))).toBe(9);
  // A quarter of an hour of its own.
  expect(localHour('Asia/Kathmandu', new Date('2026-03-20T12:14:59Z'))).toBe(17);
  expect(localHour('Asia/Kathmandu', new Date('2026-03-20T12:15:00Z'))).toBe(18);
});
