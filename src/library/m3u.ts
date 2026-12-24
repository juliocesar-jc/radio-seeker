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

export const downloadPlaylist = (stations: Station[], name = 'radio-seeker') =>
  downloadFile(toM3u(stations), `${name}.m3u`, 'audio/x-mpegurl');

export function downloadFile(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
