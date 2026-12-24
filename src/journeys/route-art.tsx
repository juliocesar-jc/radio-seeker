import type { ReactNode } from 'react';
import type { RouteId } from './routes';

/** The sky, the light, and the land in front: the few flat inks of an old travel poster. */
const INKS: Record<RouteId, [sky: string, glow: string, far: string, near: string]> = {
  dawn: ['#f7b267', '#fff1cf', '#e0645b', '#6b2d5c'],
  midnight: ['#101c4c', '#f3ecc8', '#1f2f73', '#070d2b'],
  coast: ['#8fd3e8', '#fff6d6', '#1f8a9e', '#0b4a63'],
  north: ['#0c2b4a', '#5ff0b0', '#24577f', '#dcecf5'],
  jazz: ['#3a1650', '#f6b73c', '#7a2c6b', '#170824'],
  reggae: ['#f3c63f', '#e8442e', '#1f9a5b', '#0d4a34'],
  latin: ['#f26b4e', '#ffe2a8', '#b32c5b', '#4b1140'],
  classical: ['#d9c7a3', '#fffaf0', '#a0794a', '#43301f'],
};

const rays = (cx: number, cy: number, n: number, r: number) =>
  Array.from({ length: n }, (_, i) => {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 0.5) / n) * Math.PI * 2];
    return `M${cx} ${cy}L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}L${cx + Math.cos(b) * r} ${cy + Math.sin(b) * r}Z`;
  }).join('');

const SCENES: Record<RouteId, (inks: (typeof INKS)[RouteId]) => ReactNode> = {
  dawn: ([, glow, far, near]) => (
    <>
      <path d={rays(90, 128, 18, 220)} fill={glow} opacity="0.3" />
      <circle className="route-sun" cx="90" cy="128" r="34" fill={glow} />
      <path d="M0 150L34 118L62 142L104 104L146 146L180 122V240H0Z" fill={far} />
      <path d="M0 182C40 158 78 176 110 168S160 158 180 166V240H0Z" fill={near} />
    </>
  ),
  midnight: ([, glow, far, near]) => (
    <>
      {[
        [22, 26],
        [60, 58],
        [38, 92],
        [146, 88],
        [104, 24],
        [160, 34],
        [84, 104],
      ].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={i % 2 ? 1.6 : 1} fill={glow} />
      ))}
      <path d="M128 34a24 24 0 1 0 20 38a20 20 0 0 1 -20 -38Z" fill={glow} />
      <path
        d="M0 150H18V120H40V150H52V98H74V150H92V130H116V150H128V108H150V150H180V240H0Z"
        fill={far}
      />
      <path d="M0 176H26V152H50V176H70V136H96V176H118V160H142V176H156V142H180V240H0Z" fill={near} />
      {[
        [34, 162],
        [78, 148],
        [86, 162],
        [128, 168],
        [166, 154],
        [58, 112],
        [136, 122],
      ].map(([x, y]) => (
        <rect key={x} x={x} y={y} width="4" height="5" fill={glow} />
      ))}
    </>
  ),
  coast: ([, glow, far, near]) => (
    <>
      <circle className="route-sun" cx="126" cy="66" r="26" fill={glow} />
      <path d="M0 132H180V240H0Z" fill={far} />
      <path d="M96 132C104 96 122 84 132 104S156 126 180 124V132Z" fill={near} />
      <path
        className="route-boat"
        d="M46 128V86L74 128ZM42 128V96L24 128ZM20 132H80L70 144H30Z"
        fill={glow}
      />
      <path d="M0 166Q22 156 45 166T90 166T135 166T180 166V240H0Z" fill={near} opacity="0.55" />
      <path d="M0 192Q22 182 45 192T90 192T135 192T180 192V240H0Z" fill={near} />
    </>
  ),
  north: ([, glow, far, near]) => (
    <>
      <path
        className="route-aurora"
        d="M-10 84C36 20 66 112 104 56S160 40 196 66V96C160 72 132 88 108 100S36 84 -10 124Z"
        fill={glow}
        opacity="0.75"
      />
      <path
        className="route-aurora"
        d="M-10 58C40 14 74 76 112 34S166 16 196 36V52C160 34 130 48 110 62S36 60 -10 88Z"
        fill={glow}
        opacity="0.35"
      />
      <path d="M0 162L42 108L70 142L112 94L180 166V240H0Z" fill={far} />
      <path
        d="M42 108L56 125L46 130L34 124L30 123ZM112 94L130 113L116 120L104 112L96 112Z"
        fill={near}
      />
      <path d="M0 186C50 170 110 188 180 172V240H0Z" fill={near} />
    </>
  ),
  jazz: ([, glow, far, near]) => (
    <>
      <path d="M50 0L8 240H172L130 0Z" fill={far} />
      <path d="M72 0L46 240H134L108 0Z" fill={glow} opacity="0.32" />
      <ellipse cx="90" cy="206" rx="62" ry="12" fill={glow} />
      <path
        d="M112 62C104 58 98 64 100 74L108 140C112 170 104 190 84 190S56 172 62 152S88 136 92 120L98 126C98 146 78 150 76 162S82 176 90 170S96 150 92 126L86 74C84 56 98 46 114 52Z"
        fill={near}
      />
      <path d="M56 128C40 128 34 146 44 160L70 150Z" fill={near} />
    </>
  ),
  reggae: ([, glow, far, near]) => (
    <>
      <circle className="route-sun" cx="90" cy="96" r="42" fill={glow} />
      <path d="M0 148C50 130 130 130 180 148V240H0Z" fill={far} />
      <path
        d="M128 200C124 150 130 116 140 84C120 78 108 88 100 102C104 78 122 66 140 74C132 56 116 54 104 60C118 42 140 46 148 68C158 52 174 50 184 58V70C170 64 158 70 152 78C168 80 178 92 180 108C170 92 158 86 148 88C140 118 138 154 142 200Z"
        fill={near}
      />
      <path d="M0 196C60 178 120 190 180 180V240H0Z" fill={near} />
    </>
  ),
  latin: ([, glow, far, near]) => (
    <>
      <circle className="route-sun" cx="52" cy="58" r="28" fill={glow} />
      <path d="M0 240V122H44V96L66 82L88 96V122H104V240Z" fill={far} />
      <path d="M96 240V104H180V240Z" fill={near} />
      <path d="M12 240V186a12 12 0 0 1 24 0V240ZM54 240V176a13 13 0 0 1 26 0V240Z" fill={near} />
      <path d="M112 240V180a13 13 0 0 1 26 0V240ZM150 240V180a13 13 0 0 1 26 0V240Z" fill={glow} />
      <path d="M112 126h22v24h-22ZM150 126h22v24h-22Z" fill={glow} opacity="0.8" />
      <path d="M0 74Q90 112 180 64" fill="none" stroke={near} strokeWidth="1.5" />
      {[24, 54, 84, 114, 144].map((x, i) => (
        <path key={x} d={`M${x} ${[82, 88, 90, 86, 78][i]}h16l-8 15Z`} fill={i % 2 ? glow : far} />
      ))}
    </>
  ),
  classical: ([, glow, far, near]) => (
    <>
      <circle cx="90" cy="92" r="60" fill={glow} />
      <path d="M26 92L90 48L154 92Z" fill={far} />
      <path d="M32 98H148V108H32ZM24 184H156V196H24Z" fill={far} />
      {[40, 65, 90, 115, 134].map((x) => (
        <path key={x} d={`M${x - 3} 112H${x + 9}V180H${x - 3}Z`} fill={far} />
      ))}
      <path d="M0 200C60 188 120 192 180 200V240H0Z" fill={near} />
      <path
        d="M14 214V150C14 138 22 138 22 150V214M160 214V150C160 138 168 138 168 150V214"
        stroke={near}
        strokeWidth="13"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
};

export function RouteArt({ id, className }: { id: RouteId; className?: string }) {
  const inks = INKS[id];
  return (
    <svg
      viewBox="0 0 180 240"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <rect width="180" height="240" fill={inks[0]} />
      {SCENES[id](inks)}
    </svg>
  );
}
