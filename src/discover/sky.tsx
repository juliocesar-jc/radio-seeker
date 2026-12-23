import { useEffect, useRef } from 'react';

type Rgb = readonly [number, number, number];

/** Colour at the top of the sky and at the horizon, by hour. Between them, the air blends. */
const SKY: readonly [hour: number, zenith: Rgb, horizon: Rgb][] = [
  [0, [5, 8, 24], [18, 26, 62]],
  [3.8, [6, 10, 32], [30, 38, 86]],
  [5.2, [22, 34, 92], [196, 92, 92]],
  [6.2, [58, 92, 168], [255, 176, 112]],
  [7.6, [74, 140, 214], [255, 224, 184]],
  [9.5, [42, 126, 222], [188, 222, 244]],
  [12.5, [24, 108, 216], [160, 208, 242]],
  [15.5, [40, 120, 214], [198, 220, 234]],
  [17, [70, 108, 186], [255, 208, 140]],
  [18.1, [62, 60, 138], [255, 132, 84]],
  [19.2, [28, 28, 88], [186, 62, 104]],
  [20.6, [10, 14, 46], [54, 40, 98]],
  [22, [5, 8, 26], [20, 26, 64]],
  [24, [5, 8, 24], [18, 26, 62]],
];

const WIDTH = 480;
const HEIGHT = 96;

function skyAt(hour: number): [Rgb, Rgb] {
  const next = Math.max(
    1,
    SKY.findIndex(([h]) => h >= hour),
  );
  const [h0, top0, low0] = SKY[next - 1] as (typeof SKY)[number];
  const [h1, top1, low1] = SKY[next] as (typeof SKY)[number];
  const linear = (hour - h0) / (h1 - h0);
  const t = linear * linear * (3 - 2 * linear);
  const mix = (a: Rgb, b: Rgb): Rgb => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  return [mix(top0, top1), mix(low0, low1)];
}

/** Every sky of the day side by side: midnight at both ends, noon in the middle. */
export function Sky({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(WIDTH, HEIGHT);
    for (let x = 0; x < WIDTH; x++) {
      const [zenith, horizon] = skyAt((x / (WIDTH - 1)) * 24);
      for (let y = 0; y < HEIGHT; y++) {
        // Colour gathers near the ground, like in a real twilight.
        const depth = (y / (HEIGHT - 1)) ** 2.1;
        const at = (y * WIDTH + x) * 4;
        for (let c = 0; c < 3; c++) {
          const from = zenith[c] ?? 0;
          // Noise under one level of colour hides banding when stretched.
          image.data[at + c] = from + ((horizon[c] ?? 0) - from) * depth + Math.random() - 0.5;
        }
        image.data[at + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, []);
  return <canvas ref={ref} width={WIDTH} height={HEIGHT} className={className} />;
}
