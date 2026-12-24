const SIZE = 160;

/**
 * Radio noise, drawn once and kept. It is moved around by CSS alone, which goes on while the
 * browser is busy building the map.
 */
let picture: string | undefined;

export function staticNoise(): string {
  if (picture) return picture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'none';
  const image = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    // Like on an old screen, some lines carry more of it than others.
    const line = 0.45 + 0.55 * Math.sin(y * 0.8) ** 2;
    for (let x = 0; x < SIZE; x++) {
      const at = (y * SIZE + x) * 4;
      image.data[at] = image.data[at + 1] = image.data[at + 2] = 255;
      image.data[at + 3] = Math.random() ** 3 * 190 * line;
    }
  }
  ctx.putImageData(image, 0, 0);
  picture = `url(${canvas.toDataURL()})`;
  return picture;
}
