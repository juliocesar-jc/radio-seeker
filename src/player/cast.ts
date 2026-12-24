import { create } from 'zustand';

/** What Safari has instead of the standard. */
interface AirPlayElement extends HTMLAudioElement {
  webkitShowPlaybackTargetPicker?: () => void;
  webkitCurrentPlaybackTargetIsWireless?: boolean;
}

/** Speakers and TVs the browser found around, and whether the sound is on one of them. */
export const useCast = create(() => ({ available: false, connected: false }));

/** Watches for devices. The browser does the talking to them: nothing is loaded for it. */
export function watchCast(audio: HTMLAudioElement) {
  const element: AirPlayElement = audio;
  if (element.webkitShowPlaybackTargetPicker) {
    element.addEventListener('webkitplaybacktargetavailabilitychanged', (event) =>
      useCast.setState({
        available: (event as Event & { availability?: string }).availability === 'available',
      }),
    );
    element.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () =>
      useCast.setState({ connected: element.webkitCurrentPlaybackTargetIsWireless === true }),
    );
    return;
  }
  const { remote } = element;
  if (!remote?.watchAvailability) return;
  // Refused where watching all the time would cost battery: then there is no button.
  void remote.watchAvailability((available) => useCast.setState({ available })).catch(() => {});
  remote.addEventListener('connect', () => useCast.setState({ connected: true }));
  remote.addEventListener('disconnect', () => useCast.setState({ connected: false }));
}

/** Opens the list of devices of the browser. Only works inside a gesture. */
export function pickDevice(audio: HTMLAudioElement) {
  const element: AirPlayElement = audio;
  if (element.webkitShowPlaybackTargetPicker) return element.webkitShowPlaybackTargetPicker();
  // Closed without choosing, or the device went away.
  void element.remote?.prompt().catch(() => {});
}
