import type { Station } from '@/catalog/format';

const oneLine = (text: string) => text.replace(/[\r\n]+/g, ' ');

/** Plays in VLC, Winamp, Kodi, car stereos… favourites should never be locked in here. */
export function toM3u(stations: Station[]): string {
  const entries = stations.flatMap((s) => [
    `#EXTINF:-1${s.logo ? ` tvg-logo="${s.logo.replaceAll('"', '%22')}"` : ''},${oneLine(s.name)}`,
    s.stream,
  ]);
  return ['#EXTM3U', ...entries, ''].join('\n');
}

export function downloadM3u(stations: Station[]) {
  const url = URL.createObjectURL(new Blob([toM3u(stations)], { type: 'audio/x-mpegurl' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'radio-seeker.m3u';
  link.click();
  URL.revokeObjectURL(url);
}
