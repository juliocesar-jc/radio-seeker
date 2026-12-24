const SIDE_POINTS = 22;
const CORNER_POINTS = 14;

/** Points around a square with round corners, each with the direction that leaves it. */
export function outline(half: number, corner: number) {
  const inner = half - corner;
  // The top side, from left to right, and the corner after it. The other three are this one turned.
  const side = [
    ...Array.from({ length: SIDE_POINTS }, (_, i) => ({
      x: inner * ((2 * i) / SIDE_POINTS - 1),
      y: -half,
      nx: 0,
      ny: -1,
    })),
    ...Array.from({ length: CORNER_POINTS }, (_, i) => {
      const angle = (i / CORNER_POINTS) * (Math.PI / 2);
      const [nx, ny] = [Math.sin(angle), -Math.cos(angle)];
      return { x: inner + nx * corner, y: -inner + ny * corner, nx, ny };
    }),
  ];
  return [0, 1, 2, 3].flatMap((quarter) => {
    const [cos, sin] = [Math.cos((quarter * Math.PI) / 2), Math.sin((quarter * Math.PI) / 2)];
    return side.map((point) => {
      const x = point.x * cos - point.y * sin;
      const y = point.x * sin + point.y * cos;
      return {
        x,
        y,
        nx: point.nx * cos - point.ny * sin,
        ny: point.nx * sin + point.ny * cos,
        angle: Math.atan2(y, x),
      };
    });
  });
}
