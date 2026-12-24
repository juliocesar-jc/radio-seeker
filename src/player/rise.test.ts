import { describe, expect, it } from 'vitest';
import { edgeAt, opens } from './rise';

describe('pulling the player out of the dock', () => {
  it('starts out of sight, and catches the finger', () => {
    expect(edgeAt(0, 740, 844)).toBe(844);
    expect(edgeAt(-40, 740, 844)).toBe(844);
    // Far enough, the edge is right where the finger is.
    expect(edgeAt(200, 740, 844)).toBe(540);
    expect(edgeAt(400, 740, 844)).toBe(340);
  });

  it('never jumps, and never goes past the top', () => {
    let last = 844;
    for (let up = 0; up <= 740; up++) {
      const now = edgeAt(up, 740, 844);
      expect(last - now).toBeGreaterThanOrEqual(0);
      expect(last - now).toBeLessThan(2.5);
      last = now;
    }
    expect(edgeAt(900, 740, 844)).toBe(0);
  });

  it('opens when far enough or fast enough, unless the finger is on its way back', () => {
    expect(opens(60, 0)).toBe(false);
    expect(opens(150, 0)).toBe(true);
    expect(opens(60, -900)).toBe(true);
    expect(opens(10, -900)).toBe(false);
    expect(opens(200, 900)).toBe(false);
  });
});
