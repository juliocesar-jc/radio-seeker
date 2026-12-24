import type { Room } from '@trystero-p2p/nostr';
import { create } from 'zustand';
import { catalog } from '@/catalog/client';
import { isActive, usePlayer } from '@/player/store';
import {
  isNewer,
  newCallsign,
  newRoom,
  REACTIONS,
  type Reaction,
  readCallsign,
  readReaction,
  readTuned,
  type Tuned,
} from './protocol';
import { RELAYS } from './relays';

const APP = 'radio-seeker.vercel.app';
/** Each browser is connected to every other one: beyond this, phones would suffer. */
export const MAX_LISTENERS = 12;
/** Nobody can flood the others. */
const REACTION_GAP = 120;

export interface Listener {
  id: string;
  callsign: string;
}

interface Together {
  /** The room we are in. */
  room: string | null;
  /** Relays answered; before that the room only exists here. */
  reached: boolean;
  me: string;
  others: Listener[];
  /** The latest thing thrown in the air, and by whom. */
  thrown: { n: number; reaction: Reaction; by: string } | null;
  panel: boolean;
  open: () => void;
  close: () => void;
  enter: (room?: string) => Promise<string>;
  leave: () => void;
  react: (reaction: Reaction) => void;
}

let connection: Room | null = null;
let tuned: Tuned | null = null;
let send: ((message: Tuned) => void) | null = null;
let sendReaction: ((n: number) => void) | null = null;
let unfollow: (() => void) | null = null;
let thrown = 0;
/** Grows with each room entered, so late answers of an older one are ignored. */
let visit = 0;

/** Puts the station of the room on, unless this listener is taking a break. */
async function follow(next: Tuned) {
  if (!isNewer(next, tuned)) return;
  tuned = next;
  const { station, status, play } = usePlayer.getState();
  if (station?.id === next.id && isActive(status)) return;
  const found = await catalog.find(next.id).catch(() => null);
  // Another turn of the dial may have come while looking it up.
  if (!found || tuned !== next) return;
  if (usePlayer.getState().status === 'paused') usePlayer.setState({ station: found });
  else play(found);
}

export const useTogether = create<Together>((set, get) => ({
  room: null,
  reached: false,
  me: newCallsign(),
  others: [],
  thrown: null,
  panel: false,
  open: () => set({ panel: true }),
  close: () => set({ panel: false }),

  async enter(room = newRoom()) {
    if (get().room === room) return room;
    get().leave();
    const mine = ++visit;
    set({ room, others: [], reached: false });
    const { joinRoom, getRelaySockets } = await import('@trystero-p2p/nostr');
    if (mine !== visit) return room;
    connection = joinRoom(
      {
        appId: APP,
        // Relays see neither the room nor what the browsers tell each other through them.
        password: room,
        maxUsers: MAX_LISTENERS,
        relayConfig: { urls: RELAYS, warnOnRelayFailure: false },
      },
      room,
    );
    const tune = connection.makeAction<Tuned>('tune');
    const hello = connection.makeAction<string>('hello');
    const air = connection.makeAction<number>('air');
    const last = new Map<string, number>();

    tune.onMessage((message) => {
      const next = readTuned(message);
      if (next) void follow(next);
    });
    hello.onMessage((message, { peerId }) => {
      const callsign = readCallsign(message);
      if (!callsign) return;
      set(({ others }) => ({
        others: [...others.filter((o) => o.id !== peerId), { id: peerId, callsign }],
      }));
    });
    air.onMessage((message, { peerId }) => {
      const reaction = readReaction(message);
      const now = performance.now();
      if (!reaction || now - (last.get(peerId) ?? 0) < REACTION_GAP) return;
      last.set(peerId, now);
      const by = get().others.find((o) => o.id === peerId)?.callsign ?? '';
      set({ thrown: { n: ++thrown, reaction, by } });
    });
    connection.onPeerJoin(({ peerId }) => {
      void hello.send(get().me, { target: peerId });
      if (tuned) void tune.send(tuned, { target: peerId });
    });
    connection.onPeerLeave(({ peerId }) =>
      set(({ others }) => ({ others: others.filter((o) => o.id !== peerId) })),
    );

    send = (message) => void tune.send(message).catch(() => {});
    sendReaction = (n) => void air.send(n).catch(() => {});

    // Whoever opens the room brings the station along; a guest takes the one that is on.
    const checking = setInterval(() => {
      if (!Object.values(getRelaySockets()).some((s) => s.readyState === WebSocket.OPEN)) return;
      clearInterval(checking);
      if (mine === visit) set({ reached: true });
    }, 300);
    const stop = usePlayer.subscribe(({ station }, before) => {
      if (!station || station.id === before.station?.id || station.id === tuned?.id) return;
      tuned = { id: station.id, turn: (tuned?.turn ?? 0) + 1 };
      send?.(tuned);
    });
    unfollow = () => {
      stop();
      clearInterval(checking);
    };
    return room;
  },

  leave() {
    visit++;
    unfollow?.();
    void connection?.leave();
    connection = null;
    tuned = null;
    send = null;
    sendReaction = null;
    unfollow = null;
    set({ room: null, others: [], reached: false, thrown: null });
  },

  react(reaction) {
    sendReaction?.(REACTIONS.indexOf(reaction));
    set(({ me }) => ({ thrown: { n: ++thrown, reaction, by: me } }));
  },
}));

/** Opens a room around the station that is on. */
export async function openRoom() {
  const { station } = usePlayer.getState();
  await useTogether.getState().enter();
  if (!station) return;
  tuned = { id: station.id, turn: 1 };
  send?.(tuned);
}
