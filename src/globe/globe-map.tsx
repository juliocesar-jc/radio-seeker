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
import { type RefObject, useEffect, useImperativeHandle, useRef } from 'react';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { sunAltitude, sunPosition } from '@/lib/sun';
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/settings/theme';
import { BEACON_PX, drawBeacon, poseAt } from './beacon';
import type { GlobeHover } from './hover';
import { darkness, nightTiles, registerNight } from './night';
import { landOutline } from './outline';
import { PALETTES } from './palette';
import { sendSignal } from './signal';
import {
  buildStyle,
  glowOpacity,
  HIT_LAYERS,
  lit,
  NAME_LAYERS,
  nameColors,
  OUTLINE,
  STATIONS,
} from './style';
import { registerWorld } from './world';

setWorkerUrl(workerUrl);

const NOTHING: FeatureCollection = { type: 'FeatureCollection', features: [] };
/** Asked for together with the map, to be there when it first shows. */
const coasts: Promise<FeatureCollection> = landOutline().catch(() => NOTHING);

export interface GlobeHandle {
  flyTo: (at: { lat: number; lon: number }, zoom?: number, whirl?: boolean) => void;
  /** Turns the whole planet towards a point. */
  turnTo: (at: { lat: number; lon: number }) => void;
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
  /** Fills the array with the frequencies on air. False when the station does not allow it. */
  spectrum: (data: Uint8Array<ArrayBuffer>) => boolean;
}

const SPIN_DEGREES_PER_SECOND = 2.2;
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
const planetZoom = (element: HTMLElement) =>
  Math.log2((Math.min(element.clientWidth * 1.12, element.clientHeight * 0.8) * Math.PI) / 512);

const lean = (zoom: number) => {
  const t = Math.min(1, Math.max(0, (zoom - LEAN_FROM) / (LEAN_TO - LEAN_FROM)));
  return LEAN_DEGREES * t * t * (3 - 2 * t);
};

/** Radius on screen of the edge of the planet, seen from MapLibre's camera. */
function limbRadius(map: MapLibre): number {
  const radius = (512 * 2 ** map.getZoom()) / (2 * Math.PI) / Math.cos(map.getCenter().lat * RAD);
  const camera =
    map.getContainer().clientHeight / 2 / Math.tan((map.getVerticalFieldOfView() * RAD) / 2);
  return (camera * radius) / Math.sqrt((radius + camera) ** 2 - radius ** 2);
}

/** Distance from the canvas centre to the middle of what panels and dock leave visible. */
const visualOffset = (
  element: HTMLElement,
  offsetX: number,
  sheet: boolean,
): [x: number, y: number] => [
  offsetX / 2,
  // On phones an open city covers the lower half.
  element.clientHeight <= 480
    ? -18
    : element.clientWidth < 860
      ? sheet
        ? element.clientHeight * -0.21
        : -70
      : -30,
];

function rings(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.innerHTML = '<i></i><i></i><i></i><b></b>';
  return element;
}

function beaconCanvas(): HTMLElement {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(3, devicePixelRatio);
  canvas.width = canvas.height = BEACON_PX * ratio;
  canvas.style.width = canvas.style.height = `${BEACON_PX}px`;
  canvas.className = 'globe-beacon pointer-events-none';
  return canvas;
}

export function GlobeMap(props: GlobeMapProps) {
  const { ref, places, counts, playing, signal, highlighted, highlightedName = '' } = props;
  const container = useRef<HTMLDivElement>(null);
  const limb = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const markers = useRef<{ playing: Marker; highlighted: Marker } | null>(null);
  /** Frame of the surprise spin, 0 when the planet is not being whirled. */
  const whirling = useRef(0);
  const latest = useRef(props);
  latest.current = props;
  const theme = useTheme();
  const { locale, t } = useI18n();
  const styled = useRef({ theme, locale });
  const drawn = useRef(NOTHING);
  const now = useNow();

  // Created once. Everything that changes later goes through the effects below.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the map outlives theme and data changes.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    registerNight();
    registerWorld();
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
          drawn.current,
          new Date(),
        ),
        center: [
          start.lon - (calm || settled ? 0 : FLICK_DEGREES),
          Math.max(-28, Math.min(38, start.lat * 0.7)),
        ],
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
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();

    markers.current = {
      playing: new Marker({ element: beaconCanvas() }),
      highlighted: new Marker({ element: rings('globe-target'), pitchAlignment: 'map' }),
    };

    const light = (reach: number) => {
      const { glow } = PALETTES[styled.current.theme];
      if (!instance.getLayer('station-core')) return;
      instance.setPaintProperty('station-core', 'circle-opacity', lit(reach, 0.95));
      instance.setPaintProperty('station-glow', 'circle-opacity', lit(reach, glowOpacity(glow)));
      instance.setPaintProperty('station-hub', 'circle-stroke-opacity', lit(reach, 0.75));
    };
    if (!calm) instance.once('style.load', () => light(0));

    void coasts.then((shape) => {
      drawn.current = shape;
      if (map.current) instance.getSource<GeoJSONSource>(OUTLINE)?.setData(shape);
    });
    // Tiles, fonts and logos that do not arrive are expected without a connection.
    instance.on('error', () => {});

    const trace = () => {
      if (!limb.current) return;
      const size = limbRadius(instance) * 2;
      // A leaning camera does not see a circle, but by then the edge is out of sight.
      const seen =
        !instance.getPitch() && size < 2.2 * Math.max(element.clientWidth, element.clientHeight);
      limb.current.style.display = seen ? '' : 'none';
      limb.current.style.width = `${size}px`;
      limb.current.style.height = `${size}px`;
    };
    trace();
    instance.on('move', trace);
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
      last = time;
      if (document.hidden || latest.current.covered) return;
      const centre = instance.getCenter();
      const flick =
        (FLICK_DEGREES / FLICK_SECONDS) * Math.exp(-(time - begun) / 1000 / FLICK_SECONDS);
      const speed = drifting
        ? DRIFT_DEGREES_PER_SECOND * Math.min(1, (time - begun) / DRIFT_EASE_MS)
        : SPIN_DEGREES_PER_SECOND + flick;
      instance.jumpTo({ center: [centre.lng + speed * dt, centre.lat] });
    };
    // Only when seen from space: a listener who went down to a city wants to stay there.
    const rest = () => {
      clearTimeout(resting);
      if (calm) return;
      resting = setTimeout(() => {
        const busy = latest.current.still || latest.current.covered || document.hidden;
        const near = instance.getZoom() > planetZoom(element) + 0.8;
        if (busy || near || whirling.current || instance.isMoving()) return rest();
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
    instance.once('load', () => {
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
    });
    for (const type of ['pointerdown', 'wheel', 'keydown'] as const) {
      element.addEventListener(type, stopSpinning, { passive: true });
    }

    // Now and then one of the lights in sight sends a ring out: somebody is on air there.
    const ping = new Marker({ element: rings('globe-ping'), pitchAlignment: 'map' });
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
      if (spinning || whirling.current) return;
      const [dx, dy] = visualOffset(element, latest.current.offsetX, latest.current.sheet);
      const { lat, lng } = instance
        .unproject([element.clientWidth / 2 + dx, element.clientHeight / 2 + dy])
        .wrap();
      latest.current.onSettle({ lat, lon: lng });
    });

    return () => {
      stopSpinning();
      clearTimeout(resting);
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
          offset: visualOffset(element, latest.current.offsetX, latest.current.sheet),
          speed: 0.9,
          curve: 1.5,
        });
      if (!whirl || matchMedia('(prefers-reduced-motion: reduce)').matches) return land();

      const from = instance.getCenter();
      const [zoomFrom, zoomTo] = [instance.getZoom(), planetZoom(element)];
      // Once around, plus whatever is missing, always turning the same way.
      const turn = 360 + ((((lon - from.lng) % 360) + 360) % 360);
      const start = performance.now();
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
    zoomBy(delta) {
      container.current?.dispatchEvent(new Event('pointerdown'));
      map.current?.easeTo({ zoom: map.current.getZoom() + delta, duration: 350 });
    },
    reset() {
      const element = container.current;
      if (element) map.current?.flyTo({ zoom: planetZoom(element), speed: 0.9 });
    },
  }));

  useEffect(() => {
    if (styled.current.theme === theme && styled.current.locale === locale) return;
    styled.current = { theme, locale };
    const { places, counts, start } = latest.current;
    map.current?.setStyle(
      buildStyle(
        PALETTES[theme],
        locale,
        toFeatures(places, counts, start),
        drawn.current,
        new Date(),
      ),
    );
  }, [theme, locale]);

  useEffect(() => {
    map.current
      ?.getSource<GeoJSONSource>(STATIONS)
      ?.setData(toFeatures(places, counts, latest.current.start));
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
    map.current?.getSource<GeoJSONSource>(STATIONS)?.setData(toFeatures(places, counts, start));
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

  // The signal travels from the last city to the new one.
  const last = useRef<Place | null>(null);
  useEffect(() => {
    const from = last.current;
    last.current = playing;
    if (!map.current || !from || !playing || from.index === playing.index) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    return sendSignal(map.current, from, playing, PALETTES[styled.current.theme].signal);
  }, [playing]);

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
    let frame = 0;
    let level = 0;
    const draw = () => {
      const zoom = instance.getZoom();
      drawBeacon(ctx, poseAt(instance, playing), look, {
        signal,
        level,
        time: calm ? 0.2 : performance.now() / 1000,
        scale: Math.min(1.25, Math.max(0.72, 0.5 + zoom * 0.14)),
      });
    };
    draw();
    // Standing still, it is only drawn again when the camera moves.
    if (calm || signal === 'off') {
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
      <div ref={container} role="application" aria-label={t('globe.label')} className="size-full" />
      <div
        ref={limb}
        aria-hidden="true"
        className="globe-limb pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
        style={{ borderColor: PALETTES[theme].limb ?? 'transparent' }}
      />
    </div>
  );
}
