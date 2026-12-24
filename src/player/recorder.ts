import { create } from 'zustand';

export const MAX_SECONDS = 30;
const KINDS = [
  ['audio/mp4', 'm4a'],
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/ogg;codecs=opus', 'ogg'],
] as const;

export interface Clip {
  file: File;
  seconds: number;
}

/** Epoch in ms when the recording started, and what came out of the last one. */
export const useRecorder = create<{ since: number | null; clip: Clip | null }>(() => ({
  since: null,
  clip: null,
}));

let recorder: MediaRecorder | null = null;
let limit: ReturnType<typeof setTimeout> | undefined;

const supported = () =>
  KINDS.find(([type]) => globalThis.MediaRecorder?.isTypeSupported?.(type)) ?? null;
export const canRecord = () => supported() !== null;

/** Letters, numbers and spaces: what every file system takes. */
export const clipName = (station: string, now: Date) => {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const name = station
    .replace(/[^\p{L}\p{N} .-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+/, '')
    .slice(0, 60)
    .trim();
  return `${name || 'Radio'} ${day} ${two(now.getHours())}h${two(now.getMinutes())}`;
};

/** Stays in this browser until the listener saves it. */
export function startRecording(stream: MediaStream, station: string) {
  const kind = supported();
  if (!kind || recorder) return;
  const [type, extension] = kind;
  const parts: Blob[] = [];
  const since = Date.now();
  recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 128_000 });
  recorder.ondataavailable = ({ data }) => parts.push(data);
  recorder.onstop = () => {
    recorder = null;
    clearTimeout(limit);
    const seconds = Math.min(MAX_SECONDS, Math.round((Date.now() - since) / 1000));
    const name = `${clipName(station, new Date(since))}.${extension}`;
    const file = new File(parts, name, { type: type.split(';')[0] });
    useRecorder.setState({ since: null, clip: file.size && seconds ? { file, seconds } : null });
  };
  recorder.start();
  limit = setTimeout(stopRecording, MAX_SECONDS * 1000);
  useRecorder.setState({ since, clip: null });
}

export function stopRecording() {
  if (recorder?.state === 'recording') recorder.stop();
}
