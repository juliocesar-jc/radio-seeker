import type { FeatureCollection } from 'geojson';
import {
  type GeoJSONSource,
  Map as MapLibre,
  Marker,
  type RasterTileSource,
  setWorkerUrl,
} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  type RefObject,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { feel, feelWhirl } from '@/lib/haptics';
import { sunAltitude, sunPosition } from '@/lib/sun';
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/settings/theme';
import { BEACON_PX, drawBeacon, poseAt } from './beacon';
import type { GlobeHover } from './hover';
import { darkness, nightTiles, registerNight } from './night';
import { landOutline } from './outline';
import { PALETTES } from './palette';
import { sendSignal } from './signal';
import { staticNoise } from './static';
import {
  buildStyle,
  CORE_OPACITY,
  glowOpacity,
  HIT_LAYERS,
  lit,
  NAME_LAYERS,
  nameColors,
  OUTLINE,
  STATIONS,
  STATIONS_FAR,
} from './style';
import { registerWorld } from './world';

setWorkerUrl(workerUrl);

const NOTHING: FeatureCollection = { type: 'FeatureCollection', features: [] };
/** Asked for together with the map, to be there when it first shows. */
const coasts: Promise<FeatureCollection> = landOutline().catch(() => NOTHING);
let drawnCoasts: FeatureCollection | null = null;
void coasts.then((shape) => {
  drawnCoasts = shape;
});

export interface GlobeHandle {
  flyTo: (at: { lat: number; lon: number }, zoom?: number, whirl?: boolean) => void;
  /** Turns the whole planet towards a point. */
  turnTo: (at: { lat: number; lon: number }) => void;
  /** Goes slowly around a point until the returned function is called. */
  orbit: (around: { lat: number; lon: number }) => () => void;
  zoomBy: (delta: number) => void;
  reset: () => void;
}

interface GlobeMapProps {
  ref: RefObject<GlobeHandle | null>;
  places: Place[];
  counts: Int32Array;
  start: { lat: number; lon: number };
  /** Opens facing `start` instead of spinning towards it. */
  settled: boolean;
  /** Place of the station on air: gets the broadcast rings. */
  playing: Place | null;
  /** What the marker of that place shows. */
  signal: 'on' | 'seeking' | 'off';
  /** Something is open over the map: it must not turn away. */
  still: boolean;
  /** Nothing of the map can be seen. */
  covered: boolean;
  /** Place under the dial's needle or open in the panel. */
  highlighted: Place | null;
  /** Written under the highlighted place. */
  highlightedName?: string;
  /** Pixels covered by panels, so targets land in the visible part. */
  offsetX: number;
  /** A city is open over the map. */
  sheet: boolean;
  onSelect: (place: Place) => void;
  onHover: (hover: GlobeHover | null) => void;
  onSettle: (centre: { lat: number; lon: number }) => void;
  onError: () => void;
  /** The planet has its land and lights: it can be shown. */
  onDrawn: () => void;
  /** Fills the array with the frequencies on air. False when the station does not allow it. */
  spectrum: (data: Uint8Array<ArrayBuffer>) => boolean;
}

const SPIN_DEGREES_PER_SECOND = 2.2;
const ORBIT_ZOOM = 5.1;
const ORBIT_DEGREES_PER_SECOND = 2.4;
const ORBIT_EASE_MS = 3200;
/** The planet arrives spinning and settles, like a globe someone just flicked. */
const FLICK_DEGREES = 70;
const FLICK_SECONDS = 0.75;
const IGNITION_MS = 2200;
const WHIRL_MS = 1100;
const NIGHT_REFRESH_MINUTES = 5;
/** Going down to a city the camera leans, and what stands on the planet is seen standing. */
const LEAN_DEGREES = 46;
const LEAN_FROM = 3.2;
const LEAN_TO = 5;
const HIT_PX = 12;
/** Left alone for this long, the planet starts turning again. */
const REST_MS = 20_000;
const DRIFT_DEGREES_PER_SECOND = 0.6;
const DRIFT_EASE_MS = 3000;
const PING_MS = 1700;
const RAISE_MS = 1300;
/** Shown by then even if something is still missing. */
const DRAWN_MS = 1500;
/** As long as the fade in the markup below. */
const SHOW_MS = 400;
/** Which names are behind the planet is only checked now and then. Faster than this it shows. */
const NAMELESS_DEGREES_PER_SECOND = 60;
/** Sources drawn as a single picture of the whole planet. */
const IN_ONE_PIECE = ['night', OUTLINE, STATIONS_FAR];

function toFeatures(
  places: Place[],
  counts: Int32Array,
  origin: { lat: number; lon: number },
): FeatureCollection {
  const sun = sunPosition(new Date());
  return {
    type: 'FeatureCollection',
    // Big cities are drawn last, on top. Sorting here once is much cheaper than `circle-sort-key`,
    // which costs a draw call per group of dots on every frame.
    features: [...places]
      .sort((a, b) => (counts[a.index] ?? 0) - (counts[b.index] ?? 0))
      .flatMap((place) => {
        const n = counts[place.index] ?? 0;
        if (!n) return [];
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: [place.lon, place.lat] },
          properties: {
            i: place.index,
            n,
            hub: place.isCountryHub ? 1 : 0,
            // Share of the way to the other side of the planet: when the first light gets there.
            night: darkness(sunAltitude(sun, place.lat, place.lon)),
            d: Math.acos(Math.min(1, cosAngle(origin, place))) / Math.PI,
          },
        };
      }),
  };
}

const RAD = Math.PI / 180;
const cosAngle = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.sin(a.lat * RAD) * Math.sin(b.lat * RAD) +
  Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((a.lon - b.lon) * RAD);

/** Zoom at which the planet fills most of the viewport. */
const planetZoom = (element: HTMLElement) => {
  const { clientWidth: width, clientHeight: height } = element;
  // Tall enough for the search above and the dial below, it leaves room for both.
  const tall = height * (width >= 860 && height > 480 ? 0.7 : 0.8);
  return Math.log2((Math.min(width * 1.12, tall) * Math.PI) / 512);
};

/** How far above the middle of the window the planet hangs, clear of the dial and the dock. */
const liftOf = (element: HTMLElement) =>
  element.clientHeight <= 480 ? 18 : element.clientWidth < 860 ? 64 : 52;

const lean = (zoom: number) => {
  const t = Math.min(1, Math.max(0, (zoom - LEAN_FROM) / (LEAN_TO - LEAN_FROM)));
  return LEAN_DEGREES * t * t * (3 - 2 * t);
};

/** MapLibre's own. */
const FIELD_OF_VIEW = 36.87;

/** Radius on screen of the edge of the planet, seen from MapLibre's camera. */
function limbRadius(element: HTMLElement, zoom: number, lat: number): number {
  const radius = (512 * 2 ** zoom) / (2 * Math.PI) / Math.cos(lat * RAD);
  const camera = element.clientHeight / 2 / Math.tan((FIELD_OF_VIEW * RAD) / 2);
  return (camera * radius) / Math.sqrt((radius + camera) ** 2 - radius ** 2);
}

/** The same place, counted from where the planet hangs, which is what the camera asks for. */
function cameraOffset(element: HTMLElement, offsetX: number, sheet: boolean): [number, number] {
  const [x, y] = visualOffset(element, offsetX, sheet);
  return [x, y + liftOf(element)];
}

/** Puts one of the discs around the planet in its place. */
function hang(disc: HTMLElement, size: number, within: HTMLElement) {
  disc.style.width = disc.style.height = `${size}px`;
  disc.style.top = `calc(50% - ${liftOf(within)}px)`;
}

const AIR_PX = 1000;
/** How much of the disc of air the planet hides. */
const AIR_EDGE = 0.86;

/** Which way the sun is on screen, in degrees clockwise from the top. */
function sunwards(centre: { lat: number; lon: number }): number {
  const sun = sunPosition(new Date());
  const [a, b, turn] = [
    centre.lat * RAD,
    sun.declination * RAD,
    (sun.longitude - centre.lon) * RAD,
  ];
  const right = Math.cos(b) * Math.sin(turn);
  const up = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn);
  return Math.atan2(right, up) / RAD;
}

/** The whole planet is looked at from close to the equator. */
const openingLat = (start: { lat: number }) => Math.max(-28, Math.min(38, start.lat * 0.7));

/** Distance from the canvas centre to the middle of what panels and dock leave visible. */
const visualOffset = (
  element: HTMLElement,
  offsetX: number,
  sheet: boolean,
): [x: number, y: number] => [
  offsetX / 2,
  // On phones an open city covers the lower half.
  sheet && element.clientHeight > 480 && element.clientWidth < 860
    ? element.clientHeight * -0.21
    : -liftOf(element),
];

function rings(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.innerHTML = '<i></i><i></i><i></i><b></b>';
  return element;
}

/**
 * Crossing the date line, MapLibre renames every tile to the next copy of the world. A globe has no
 * other copy of a tile that covers it all, so it threw that one away and loaded it again, and for
 * a moment the planet had no lights, land or night.
 */
function keepAcrossDateLine(map: MapLibre) {
  const { tileManagers } = map.style as unknown as {
    tileManagers?: Record<string, { handleWrapJump?: (lng: number) => void }>;
  };
  for (const id of IN_ONE_PIECE) {
    const manager = tileManagers?.[id];
    if (manager?.handleWrapJump) manager.handleWrapJump = () => {};
  }
}

function setStations(map: MapLibre, stations: FeatureCollection) {
  for (const id of [STATIONS_FAR, STATIONS]) map.getSource<GeoJSONSource>(id)?.setData(stations);
}

function beaconCanvas(): HTMLElement {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(3, devicePixelRatio);
  canvas.width = canvas.height = BEACON_PX * ratio;
  canvas.style.width = canvas.style.height = `${BEACON_PX}px`;
  canvas.className = 'globe-beacon pointer-events-none';
  return canvas;
}

const Static = () => (
  <>
    <div className="tuning-static" style={{ backgroundImage: staticNoise() }} />
    <div className="tuning-band" />
  </>
);

/** Most listeners open the planet about this far from the equator. */
const USUAL_LAT = 16;

/** The planet while not even its cities are known: noise on every frequency. */
export function UntunedPlanet() {
  const disc = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  useLayoutEffect(() => {
    const element = disc.current;
    if (!element?.parentElement) return;
    const zoom = planetZoom(element.parentElement);
    hang(
      element,
      limbRadius(element.parentElement, zoom, USUAL_LAT) * 2 - 4,
      element.parentElement,
    );
  }, []);
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <div
        ref={disc}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
        style={{ background: PALETTES[theme].water }}
      >
        <Static />
      </div>
    </div>
  );
}

/**
 * The sea is there at once, before the browser gets busy with the map. Land, night and lights come
 * in over it, all together.
 */
export function GlobeMap(props: GlobeMapProps) {
  const sea = useRef<HTMLDivElement>(null);
  const opening = useRef(props.start);
  const [painted, setPainted] = useState(false);
  const theme = useTheme();
  useLayoutEffect(() => {
    const element = sea.current;
    if (!element?.parentElement) return;
    const zoom = planetZoom(element.parentElement);
    const size = limbRadius(element.parentElement, zoom, openingLat(opening.current)) * 2 - 2;
    hang(element, size, element.parentElement);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setPainted(true));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        ref={sea}
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
        style={{ background: PALETTES[theme].water }}
      >
        <Static />
      </div>
      {painted && <Planet {...props} sea={sea} />}
    </div>
  );
}

function Planet(props: GlobeMapProps & { sea: RefObject<HTMLDivElement | null> }) {
  const { ref, sea, places, counts, start, settled, playing, signal, highlighted } = props;
  const { highlightedName = '' } = props;
  const container = useRef<HTMLDivElement>(null);
  const limb = useRef<HTMLDivElement>(null);
  const air = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const markers = useRef<{ playing: Marker; highlighted: Marker } | null>(null);
  /** Somebody is only looking, and the camera goes around the tower. */
  const orbiting = useRef(false);
  /** Frame of the surprise spin, 0 when the planet is not being whirled. */
  const whirling = useRef(0);
  const latest = useRef(props);
  latest.current = props;
  const theme = useTheme();
  const { locale, t } = useI18n();
  const styled = useRef({ theme, locale });
  const now = useNow();

  // Created once. Everything that changes later goes through the effects below.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the map outlives theme and data changes.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    registerNight();
    registerWorld();
    element.style.opacity = '0';
    const { start, settled } = latest.current;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let instance: MapLibre;
    try {
      instance = new MapLibre({
        container: element,
        style: buildStyle(
          PALETTES[theme],
          locale,
          toFeatures(places, counts, start),
          drawnCoasts ?? NOTHING,
          new Date(),
        ),
        center: [start.lon - (calm || settled ? 0 : FLICK_DEGREES), openingLat(start)],
        zoom: planetZoom(element),
        minZoom: 0.4,
        maxZoom: 11.5,
        maxPitch: 60,
        touchPitch: false,
        transformCameraUpdate: ({ zoom }) => ({ pitch: lean(zoom) }),
        dragRotate: false,
        pitchWithRotate: false,
        // `MapCredits` shows them in a place that nothing covers.
        attributionControl: false,
        fadeDuration: 150,
      });
    } catch {
      latest.current.onError();
      return;
    }
    map.current = instance;
    const lift = () =>
      instance.setPadding({ top: 0, left: 0, right: 0, bottom: liftOf(element) * 2 });
    lift();
    instance.on('resize', lift);
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();

    markers.current = {
      playing: new Marker({ element: beaconCanvas(), opacityWhenCovered: '0' }),
      highlighted: new Marker({
        element: rings('globe-target'),
        pitchAlignment: 'map',
        opacityWhenCovered: '0',
      }),
    };

    const light = (reach: number) => {
      const { glow } = PALETTES[styled.current.theme];
      if (!instance.getLayer('station-core')) return;
      for (const opacity of ['circle-opacity', 'circle-stroke-opacity'] as const)
        instance.setPaintProperty('station-core', opacity, lit(reach, CORE_OPACITY));
      instance.setPaintProperty('station-glow', 'circle-opacity', lit(reach, glowOpacity(glow)));
      instance.setPaintProperty('station-hub', 'circle-stroke-opacity', lit(reach, 0.75));
    };
    if (!calm) instance.once('style.load', () => light(ignited ? 1 : 0));
    instance.on('styledata', () => keepAcrossDateLine(instance));

    let hasCoasts = drawnCoasts !== null;
    if (!hasCoasts)
      void coasts.then((shape) => {
        if (map.current) instance.getSource<GeoJSONSource>(OUTLINE)?.setData(shape);
        hasCoasts = true;
      });
    // Tiles, fonts and logos that do not arrive are expected without a connection.
    instance.on('error', () => {});

    const trace = () => {
      if (!limb.current) return;
      const size = limbRadius(element, instance.getZoom(), instance.getCenter().lat) * 2;
      // A leaning camera does not see a circle, but by then the edge is out of sight.
      const seen =
        !instance.getPitch() && size < 2.2 * Math.max(element.clientWidth, element.clientHeight);
      limb.current.style.display = seen ? '' : 'none';
      if (seen) hang(limb.current, size, element);
      if (air.current) {
        air.current.style.display = seen ? '' : 'none';
        if (seen) {
          const { lat, lng } = instance.getCenter();
          const scale = size / AIR_EDGE / AIR_PX;
          air.current.style.top = `calc(50% - ${liftOf(element)}px)`;
          air.current.style.transform = `translate(-50%, -50%) scale(${scale}) rotate(${sunwards({ lat, lon: lng })}deg)`;
        }
      }
      if (!sea.current) return;
      sea.current.style.display = instance.getPitch() ? 'none' : '';
      hang(sea.current, size - 2, element);
    };
    trace();
    instance.on('move', trace);

    let nameless = false;
    let naming: ReturnType<typeof setTimeout> | undefined;
    let before = { ...instance.getCenter(), time: performance.now() };
    const showNames = (shown: boolean) => {
      if (nameless !== shown) return;
      nameless = !shown;
      for (const layer of NAME_LAYERS)
        if (instance.getLayer(layer))
          instance.setPaintProperty(layer, 'text-opacity', shown ? 1 : 0);
    };
    instance.on('move', () => {
      const { lat, lng } = instance.getCenter();
      const time = performance.now();
      if (time - before.time < 8) return;
      const turned = Math.acos(
        Math.min(1, cosAngle({ lat, lon: lng }, { ...before, lon: before.lng })),
      );
      const speed = turned / RAD / ((time - before.time) / 1000);
      before = { lat, lng, time };
      // Up close nothing is behind the planet, however fast the ground goes by.
      if (speed > NAMELESS_DEGREES_PER_SECOND && instance.getZoom() < LEAN_TO) showNames(false);
      else if (speed < NAMELESS_DEGREES_PER_SECOND / 2) showNames(true);
      clearTimeout(naming);
      naming = setTimeout(() => showNames(true), 200);
    });
    instance.on('resize', trace);

    let spinning = !calm && !settled;
    let ignited = calm;
    let begun = 0;
    let frame = 0;
    let last = performance.now();
    let drifting = false;
    let resting: ReturnType<typeof setTimeout> | undefined;
    const spin = (time: number) => {
      if (!spinning) return;
      frame = requestAnimationFrame(spin);
      const dt = Math.min(64, time - last) / 1000;
      // The flick follows the clock, so a slow phone also ends up facing its own home.
      const leftAt = (at: number) => FLICK_DEGREES * Math.exp((begun - at) / 1000 / FLICK_SECONDS);
      const flick = drifting ? 0 : leftAt(last) - leftAt(time);
      last = time;
      if (document.hidden || latest.current.covered) return;
      const centre = instance.getCenter();
      const speed = drifting
        ? DRIFT_DEGREES_PER_SECOND * Math.min(1, (time - begun) / DRIFT_EASE_MS)
        : SPIN_DEGREES_PER_SECOND;
      instance.jumpTo({ center: [centre.lng + speed * dt + flick, centre.lat] });
    };
    // Only when seen from space: a listener who went down to a city wants to stay there.
    const rest = () => {
      clearTimeout(resting);
      if (calm) return;
      resting = setTimeout(() => {
        const busy = latest.current.still || latest.current.covered || document.hidden;
        const near = instance.getZoom() > planetZoom(element) + 0.8;
        if (busy || near || orbiting.current || whirling.current || instance.isMoving())
          return rest();
        spinning = true;
        drifting = true;
        begun = last = performance.now();
        frame = requestAnimationFrame(spin);
      }, REST_MS);
    };
    const stopSpinning = () => {
      cancelAnimationFrame(whirling.current);
      whirling.current = 0;
      spinning = false;
      cancelAnimationFrame(frame);
      rest();
    };
    let drawn = false;
    // Not at `load`, which waits for the whole network.
    const arrive = () => {
      if (drawn || !map.current) return;
      drawn = true;
      clearTimeout(waiting);
      instance.off('render', look);
      element.style.opacity = '';
      setTimeout(() => sea.current?.style.setProperty('opacity', '0'), SHOW_MS);
      latest.current.onDrawn();
      last = performance.now();
      begun = last;
      frame = requestAnimationFrame(spin);
      const ignite = (time: number) => {
        if (ignited || !map.current) return;
        const reach = Math.min(1, Math.max(0, (time - begun) / IGNITION_MS));
        light(reach);
        ignited = reach === 1;
        requestAnimationFrame(ignite);
      };
      requestAnimationFrame(ignite);
    };
    const waiting = setTimeout(arrive, DRAWN_MS);
    const look = () => {
      if (!hasCoasts || !instance.getLayer('station-core')) return;
      if (IN_ONE_PIECE.every((id) => instance.isSourceLoaded(id))) arrive();
      else instance.triggerRepaint();
    };
    instance.on('render', look);
    for (const type of ['pointerdown', 'wheel', 'keydown'] as const) {
      element.addEventListener(type, stopSpinning, { passive: true });
    }

    // Now and then one of the lights in sight sends a ring out: somebody is on air there.
    const ping = new Marker({
      element: rings('globe-ping'),
      pitchAlignment: 'map',
      opacityWhenCovered: '0',
    });
    const pinging = setInterval(() => {
      if (calm || document.hidden || latest.current.covered) return;
      const { lat, lng } = instance.getCenter();
      for (let tries = 0; tries < 30; tries++) {
        const { places, counts } = latest.current;
        const place = places[Math.floor(Math.random() * places.length)];
        if (!place || place.isCountryHub || (counts[place.index] ?? 0) < 4) continue;
        if (cosAngle(place, { lat, lon: lng }) < 0.5) continue;
        ping.remove();
        ping.setLngLat([place.lon, place.lat]).addTo(instance);
        return;
      }
    }, PING_MS * 4);

    /** The biggest place close to the pointer: dots are small and fingers are not. */
    const placeNear = (x: number, y: number, reach: number) => {
      const found = instance.queryRenderedFeatures(
        [
          [x - reach, y - reach],
          [x + reach, y + reach],
        ],
        { layers: HIT_LAYERS },
      );
      let best: { place: Place; n: number } | null = null;
      let bestScore = Number.NEGATIVE_INFINITY;
      for (const feature of found) {
        const place = latest.current.places[feature.properties.i as number];
        if (!place) continue;
        const at = instance.project([place.lon, place.lat]);
        const n = feature.properties.n as number;
        const score =
          Math.log2(n + 1) - Math.hypot(at.x - x, at.y - y) / 3 - (place.isCountryHub ? 4 : 0);
        if (score > bestScore) {
          best = { place, n };
          bestScore = score;
        }
      }
      return best;
    };

    instance.on('click', ({ point }) => {
      const coarse = matchMedia('(pointer: coarse)').matches;
      const hit = placeNear(point.x, point.y, coarse ? HIT_PX * 1.8 : HIT_PX);
      if (hit) latest.current.onSelect(hit.place);
    });
    instance.on('mousemove', ({ point }) => {
      if (instance.isMoving()) return latest.current.onHover(null);
      const hit = placeNear(point.x, point.y, HIT_PX / 2);
      instance.getCanvas().style.cursor = hit ? 'pointer' : '';
      if (!hit) return latest.current.onHover(null);
      const at = instance.project([hit.place.lon, hit.place.lat]);
      latest.current.onHover({ place: hit.place, count: hit.n, x: at.x, y: at.y });
    });
    instance.on('mouseout', () => latest.current.onHover(null));
    instance.on('movestart', () => latest.current.onHover(null));
    instance.on('moveend', () => {
      if (spinning || whirling.current || orbiting.current) return;
      const [dx, dy] = visualOffset(element, latest.current.offsetX, latest.current.sheet);
      const { lat, lng } = instance
        .unproject([element.clientWidth / 2 + dx, element.clientHeight / 2 + dy])
        .wrap();
      latest.current.onSettle({ lat, lon: lng });
    });

    return () => {
      stopSpinning();
      clearTimeout(resting);
      clearTimeout(waiting);
      clearTimeout(naming);
      clearInterval(pinging);
      map.current = null;
      markers.current = null;
      instance.remove();
    };
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo({ lat, lon }, zoom, whirl = false) {
      const instance = map.current;
      const element = container.current;
      if (!instance || !element) return;
      // Counts as taking control: the idle spin must not fight the camera.
      element.dispatchEvent(new Event('pointerdown'));
      const land = () =>
        instance.flyTo({
          center: [lon, lat],
          zoom: zoom ?? Math.max(instance.getZoom(), 4.6),
          offset: cameraOffset(element, latest.current.offsetX, latest.current.sheet),
          speed: 0.9,
          curve: 1.5,
        });
      if (!whirl || matchMedia('(prefers-reduced-motion: reduce)').matches) return land();

      const from = instance.getCenter();
      const [zoomFrom, zoomTo] = [instance.getZoom(), planetZoom(element)];
      // Once around, plus whatever is missing, always turning the same way.
      const turn = 360 + ((((lon - from.lng) % 360) + 360) % 360);
      const start = performance.now();
      feelWhirl(turn, WHIRL_MS);
      const spin = (now: number) => {
        const t = Math.min(1, (now - start) / WHIRL_MS);
        const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
        const out = Math.min(1, t * 2.5);
        instance.jumpTo({
          center: [from.lng + turn * eased, from.lat + (lat * 0.7 - from.lat) * eased],
          zoom: zoomFrom + (zoomTo - zoomFrom) * out,
        });
        if (t < 1) whirling.current = requestAnimationFrame(spin);
        else {
          whirling.current = 0;
          land();
        }
      };
      whirling.current = requestAnimationFrame(spin);
    },
    turnTo({ lat, lon }) {
      const element = container.current;
      if (!element) return;
      element.dispatchEvent(new Event('pointerdown'));
      map.current?.flyTo({ center: [lon, lat * 0.8], zoom: planetZoom(element), speed: 0.9 });
    },
    orbit({ lat, lon }) {
      const instance = map.current;
      const element = container.current;
      if (!instance || !element) return () => {};
      element.dispatchEvent(new Event('pointerdown'));
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      orbiting.current = true;
      instance.easeTo({
        center: [lon, lat],
        zoom: ORBIT_ZOOM,
        duration: calm ? 0 : ORBIT_EASE_MS,
      });
      let frame = 0;
      let last = performance.now();
      const start = last + ORBIT_EASE_MS;
      const turn = (now: number) => {
        frame = requestAnimationFrame(turn);
        const dt = Math.min(64, now - last) / 1000;
        last = now;
        if (now < start || document.hidden) return;
        const speed = ORBIT_DEGREES_PER_SECOND * Math.min(1, (now - start) / ORBIT_EASE_MS);
        instance.setBearing(instance.getBearing() + speed * dt);
      };
      if (!calm) frame = requestAnimationFrame(turn);
      return () => {
        cancelAnimationFrame(frame);
        orbiting.current = false;
        if (map.current) instance.easeTo({ bearing: 0, offset: [0, 0], duration: calm ? 0 : 900 });
      };
    },
    zoomBy(delta) {
      container.current?.dispatchEvent(new Event('pointerdown'));
      map.current?.easeTo({ zoom: map.current.getZoom() + delta, duration: 350 });
    },
    reset() {
      const element = container.current;
      if (element) map.current?.flyTo({ zoom: planetZoom(element), speed: 0.9 });
    },
  }));

  const shownCounts = useRef(counts);
  useEffect(() => {
    if (styled.current.theme === theme && styled.current.locale === locale) return;
    styled.current = { theme, locale };
    const { places, counts, start } = latest.current;
    map.current?.setStyle(
      buildStyle(
        PALETTES[theme],
        locale,
        toFeatures(places, counts, start),
        drawnCoasts ?? NOTHING,
        new Date(),
      ),
    );
  }, [theme, locale]);

  useEffect(() => {
    // The rest of the catalogue often brings the same numbers, and drawing them again would be felt.
    const known = shownCounts.current;
    if (known?.length === counts.length && known.every((n, i) => n === counts[i])) return;
    shownCounts.current = counts;
    if (map.current) setStations(map.current, toFeatures(places, counts, latest.current.start));
  }, [places, counts]);

  const period = Math.floor(now.getTime() / 60_000 / NIGHT_REFRESH_MINUTES);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `period` is the clock that moves the shadow.
  useEffect(() => {
    map.current
      ?.getSource<RasterTileSource>('night')
      ?.setTiles([nightTiles(PALETTES[theme].night, new Date())]);
    const names = nameColors(PALETTES[styled.current.theme], new Date());
    for (const layer of NAME_LAYERS) {
      if (!map.current?.getLayer(layer)) continue;
      map.current.setPaintProperty(layer, 'text-color', names.text);
      map.current.setPaintProperty(layer, 'text-halo-color', names.halo);
    }
    const { places, counts, start } = latest.current;
    if (map.current) setStations(map.current, toFeatures(places, counts, start));
  }, [period]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !markers.current) return;
    const show = (marker: Marker, place: Place | null) => {
      if (place) marker.setLngLat([place.lon, place.lat]).addTo(instance);
      else marker.remove();
    };
    show(markers.current.playing, playing);
    show(markers.current.highlighted, highlighted?.index === playing?.index ? null : highlighted);
  }, [playing, highlighted]);

  useEffect(() => {
    const name = markers.current?.highlighted.getElement().querySelector('b');
    if (name) name.textContent = highlightedName;
  }, [highlightedName]);

  // One ring leaves the place when the camera gets there.
  const named = highlightedName !== '' ? highlighted : null;
  useEffect(() => {
    const instance = map.current;
    const element = markers.current?.highlighted.getElement();
    if (!instance || !element || !named) return;
    const land = () => element.classList.add('is-landed');
    element.classList.remove('is-landed');
    instance.once('moveend', land);
    return () => void instance.off('moveend', land);
  }, [named]);

  // The signal travels from the last city to the new one, and the first time from the listener's.
  const last = useRef<{ lat: number; lon: number } | null>(settled ? playing : start);
  /** When the wave gets there. The tower goes up with it. */
  const arrives = useRef(0);
  useEffect(() => {
    const from = last.current;
    if (!map.current || !playing) return;
    last.current = playing;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { lasts, stop } = sendSignal(
      map.current,
      from,
      playing,
      PALETTES[styled.current.theme].beacon,
    );
    arrives.current = performance.now() + lasts;
    return stop;
  }, [playing]);

  /** When the tower started to be put up, and where. */
  const raised = useRef<{ index: number; at: number } | null>(null);

  // Where it is playing beats with the actual sound.
  useEffect(() => {
    const instance = map.current;
    const canvas = markers.current?.playing.getElement() as HTMLCanvasElement | undefined;
    const ctx = canvas?.getContext('2d');
    if (!playing || !instance || !canvas || !ctx) return;
    canvas.dataset.state = signal;
    const look = PALETTES[theme].beacon;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const data = new Uint8Array(1024);
    if (raised.current?.index !== playing.index) raised.current = null;
    /** It waits for the camera, or nobody would see it go up. */
    const built = () => {
      if (calm) return 1;
      const at = instance.project([playing.lon, playing.lat]);
      const { clientWidth, clientHeight } = instance.getContainer();
      const inSight =
        !whirling.current &&
        performance.now() > arrives.current &&
        at.x > 0 &&
        at.y > 0 &&
        at.x < clientWidth &&
        at.y < clientHeight &&
        canvas.style.opacity !== '0';
      if (!raised.current) {
        if (!inSight) return 0;
        raised.current = { index: playing.index, at: performance.now() };
        feel('land');
      }
      return Math.min(1, (performance.now() - raised.current.at) / RAISE_MS);
    };
    const night = darkness(sunAltitude(sunPosition(new Date()), playing.lat, playing.lon));
    let frame = 0;
    let level = 0;
    const draw = () => {
      const zoom = instance.getZoom();
      drawBeacon(ctx, poseAt(instance, playing), look, {
        signal,
        level,
        time: calm ? 0.2 : performance.now() / 1000,
        scale: Math.min(1.45, Math.max(0.74, 0.42 + zoom * 0.2)),
        built: built(),
        night,
      });
    };
    draw();
    // Standing still, it is only drawn again when the camera moves.
    if (calm || (signal === 'off' && built() === 1)) {
      instance.on('move', draw);
      return () => void instance.off('move', draw);
    }
    const beat = () => {
      frame = requestAnimationFrame(beat);
      if (latest.current.covered || document.hidden) return;
      let bass = 0;
      if (signal === 'on' && latest.current.spectrum(data))
        for (let i = 1; i < 9; i++) bass += data[i] ?? 0;
      const target = (bass / 8 / 255) ** 3;
      level += (target - level) * (target > level ? 0.5 : 0.14);
      draw();
    };
    frame = requestAnimationFrame(beat);
    return () => cancelAnimationFrame(frame);
  }, [playing, signal, theme]);

  // MapLibre's own stylesheet makes its container `position: relative`, hence the wrapper.
  return (
    <div className="absolute inset-0">
      <div
        ref={air}
        aria-hidden="true"
        className="globe-air pointer-events-none absolute left-1/2"
        style={{ width: AIR_PX, height: AIR_PX }}
      />
      <div
        ref={container}
        role="application"
        aria-label={t('globe.label')}
        className="size-full transition-opacity duration-400"
      />
      <div
        ref={limb}
        aria-hidden="true"
        className="globe-limb pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
        style={{ borderColor: PALETTES[theme].limb ?? 'transparent' }}
      />
    </div>
  );
}
