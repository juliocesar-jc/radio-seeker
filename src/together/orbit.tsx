import type { CSSProperties } from 'react';
import { hash } from '@/lib/hash';
import { usePlayer } from '@/player/store';
import { StationArt } from '@/ui/station-art';
import { useTogether } from './store';

const hueOf = (callsign: string) => hash(callsign) % 360;

/** The station in the middle and everyone listening to it going around. */
export function Orbit() {
  const station = usePlayer((s) => s.station);
  const playing = usePlayer((s) => s.status === 'playing');
  const { me, others } = useTogether();
  const everyone = [{ id: 'me', callsign: me }, ...others];
  return (
    <div className="orbit" data-playing={playing || undefined}>
      <i className="orbit-ring" />
      <i className="orbit-ring orbit-far" />
      {station && (
        <div className="absolute inset-[27%]">
          <StationArt station={station} className="size-full rounded-full" large />
        </div>
      )}
      <ul>
        {everyone.map(({ id, callsign }, i) => (
          <li
            key={id}
            className="orbit-one"
            style={
              {
                '--at': `${(i / everyone.length) * 360}deg`,
                '--hue': hueOf(callsign),
              } as CSSProperties
            }
          >
            <span className="orbit-dot">{callsign.slice(0, 3)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
