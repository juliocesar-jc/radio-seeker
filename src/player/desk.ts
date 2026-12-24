import { createLeveller, useSound } from './sound';

const LISTEN_EVERY = 400;

/** The mixing desk between a station and the loudspeaker: tone, an even level, and a tape output. */
export function createDesk(ctx: AudioContext, source: AudioNode) {
  const band = (type: BiquadFilterType, frequency: number) => {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    return filter;
  };
  const bass = band('lowshelf', 140);
  const mid = band('peaking', 1400);
  mid.Q.value = 0.7;
  const treble = band('highshelf', 5200);
  const even = ctx.createGain();
  // Only touches what would be distorted after turning things up.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.12;
  source.connect(bass).connect(mid).connect(treble).connect(even).connect(limiter);

  const meter = ctx.createAnalyser();
  meter.fftSize = 2048;
  source.connect(meter);
  const wave = new Float32Array(meter.fftSize);
  const leveller = createLeveller();
  let level = 1;
  let gain = 1;

  const setGain = (to: number, seconds: number) => {
    if (Math.abs(to - gain) < 0.01) return;
    gain = to;
    even.gain.setTargetAtTime(to, ctx.currentTime, seconds);
  };

  setInterval(() => {
    // The element already took the listener's volume away: too quiet, there is nothing to measure.
    if (ctx.state !== 'running' || level < 0.02) return;
    meter.getFloatTimeDomainData(wave);
    let sum = 0;
    for (const v of wave) sum += v * v;
    const wanted = leveller.hear(Math.sqrt(sum / wave.length) / level);
    setGain(useSound.getState().even ? wanted : 1, 1.2);
  }, LISTEN_EVERY);

  const apply = (sound: Pick<ReturnType<typeof useSound.getState>, 'bass' | 'mid' | 'treble'>) => {
    for (const [filter, value] of [
      [bass, sound.bass],
      [mid, sound.mid],
      [treble, sound.treble],
    ] as const) {
      filter.gain.setTargetAtTime(value, ctx.currentTime, 0.04);
    }
  };
  apply(useSound.getState());
  useSound.subscribe(apply);

  let tape: MediaStreamAudioDestinationNode | null = null;
  return {
    output: limiter,
    setLevel(value: number) {
      level = value;
    },
    /** Another station: what was learned about the last one is of no use. */
    reset() {
      leveller.reset();
      setGain(1, 0.05);
    },
    /** What is heard, ready to be recorded. */
    tape() {
      if (!tape) {
        tape = ctx.createMediaStreamDestination();
        limiter.connect(tape);
      }
      return tape.stream;
    },
  };
}
