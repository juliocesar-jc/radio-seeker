import { expect, test } from 'vitest';
import { groundLayer } from './world';

/** Fields of a protobuf message, by number. */
function read(bytes: Uint8Array) {
  const fields = new Map<number, number | Uint8Array>();
  let at = 0;
  const varint = () => {
    let value = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = bytes[at++] ?? 0;
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
  };
  while (at < bytes.length) {
    const tag = varint();
    if ((tag & 7) === 0) fields.set(tag >> 3, varint());
    else {
      const size = varint();
      expect(at + size).toBeLessThanOrEqual(bytes.length);
      fields.set(tag >> 3, bytes.subarray(at, at + size));
      at += size;
    }
  }
  return fields;
}

test('the ground is a valid layer with one polygon', () => {
  const layer = read(read(groundLayer()).get(3) as Uint8Array);
  expect(new TextDecoder().decode(layer.get(1) as Uint8Array)).toBe('ground');
  expect(layer.get(5)).toBe(4096);
  expect(layer.get(15)).toBe(2);
  const feature = read(layer.get(2) as Uint8Array);
  expect(feature.get(3)).toBe(3);
  expect([...(feature.get(4) as Uint8Array)].at(-1)).toBe(15);
});
