/** HSL hue and its perceptual (OKLCH) counterpart, so every hue gets the same visual weight. */
const ANCHORS = [
  [0, 27],
  [30, 55],
  [60, 105],
  [120, 145],
  [180, 195],
  [240, 264],
  [300, 328],
  [360, 387],
] as const;

export function perceptualHue(hue: number): number {
  const at = ((hue % 360) + 360) % 360;
  const next = ANCHORS.findIndex(([h]) => h > at);
  const [h0, p0] = ANCHORS[next - 1] ?? ANCHORS[0];
  const [h1, p1] = ANCHORS[next] ?? ANCHORS[7];
  return (p0 + ((at - h0) / (h1 - h0)) * (p1 - p0)) % 360;
}
