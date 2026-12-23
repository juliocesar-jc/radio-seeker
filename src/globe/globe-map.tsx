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
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/settings/theme';
import { nightTiles, registerNight } from './night';
import { PALETTES } from './palette';
import { buildStyle, HIT_LAYERS, STATIONS } from './style';

setWorkerUrl(workerUrl);

export interface GlobeHandle {
  flyTo: (at: { lat: number; lon: number }, zoom?: number) => void;
  zoomBy: (delta: number) => void;
  reset: () => void;
}

export interface GlobeHover {
  place: Place;
  count: number;
  x: number;
  y: number;
}

interface GlobeMapProps {
  ref: RefObject<GlobeHandle | null>;
  places: Place[];
  counts: Int32Array;
  start: { lat: number; lon: number };
  /** Place of the station on air: gets the broadcast rings. */
  playing: Place | null;
  /** Place under the dial's needle or open in the panel. */
  highlighted: Place | null;
  /** Pixels covered by panels, so targets land in the visible part. */
  offsetX: number;
  onSelect: (place: Place) => void;
  onHover: (hover: GlobeHover | null) => void;
  onSettle: (centre: { lat: number; lon: number }) => void;
  onError: () => void;
}

const SPIN_DEGREES_PER_SECOND = 2.2;
const NIGHT_REFRESH_MINUTES = 5;
const HIT_PX = 12;

function toFeatures(places: Place[], counts: Int32Array): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: places.flatMap((place) => {
      const n = counts[place.index] ?? 0;
      if (!n) return [];
      return {
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [place.lon, place.lat] },
        properties: { i: place.index, n, hub: place.isCountryHub ? 1 : 0 },
      };
    }),
  };
}

/** Zoom at which the planet fills most of the viewport. */
const planetZoom = (element: HTMLElement) =>
  Math.log2((Math.min(element.clientWidth * 1.12, element.clientHeight * 0.8) * Math.PI) / 512);

/** Distance from the canvas centre to the middle of what panels and dock leave visible. */
const visualOffset = (element: HTMLElement, offsetX: number): [x: number, y: number] => [
  offsetX / 2,
  element.clientWidth < 860 ? -70 : -30,
];

function rings(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  element.innerHTML = '<i></i><i></i><i></i>';
  return element;
}

export function GlobeMap(props: GlobeMapProps) {
  const { ref, places, counts, playing, highlighted } = props;
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const markers = useRef<{ playing: Marker; highlighted: Marker } | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const theme = useTheme();
  const { locale, t } = useI18n();
  const now = useNow();

  // Created once. Everything that changes later goes through the effects below.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the map outlives theme and data changes.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    registerNight();
    const { start } = latest.current;
    let instance: MapLibre;
    try {
      instance = new MapLibre({
        container: element,
        style: buildStyle(PALETTES[theme], locale, toFeatures(places, counts), new Date()),
        center: [start.lon, Math.max(-28, Math.min(38, start.lat * 0.7))],
        zoom: planetZoom(element),
        minZoom: 0.4,
        maxZoom: 11.5,
        maxPitch: 0,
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
      playing: new Marker({ element: rings('globe-rings') }),
      highlighted: new Marker({ element: rings('globe-target') }),
    };

    let spinning = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = performance.now();
    const spin = (time: number) => {
      if (!spinning) return;
      frame = requestAnimationFrame(spin);
      const dt = Math.min(64, time - last) / 1000;
      last = time;
      if (document.hidden) return;
      const centre = instance.getCenter();
      instance.jumpTo({ center: [centre.lng + SPIN_DEGREES_PER_SECOND * dt, centre.lat] });
    };
    const stopSpinning = () => {
      spinning = false;
      cancelAnimationFrame(frame);
    };
    instance.once('load', () => {
      last = performance.now();
      frame = requestAnimationFrame(spin);
    });
    for (const type of ['pointerdown', 'wheel', 'keydown'] as const) {
      element.addEventListener(type, stopSpinning, { passive: true });
    }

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
      if (spinning) return;
      const [dx, dy] = visualOffset(element, latest.current.offsetX);
      const { lat, lng } = instance
        .unproject([element.clientWidth / 2 + dx, element.clientHeight / 2 + dy])
        .wrap();
      latest.current.onSettle({ lat, lon: lng });
    });

    return () => {
      stopSpinning();
      map.current = null;
      markers.current = null;
      instance.remove();
    };
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo({ lat, lon }, zoom) {
      const instance = map.current;
      const element = container.current;
      if (!instance || !element) return;
      // Counts as taking control: the idle spin must not fight the camera.
      element.dispatchEvent(new Event('pointerdown'));
      instance.flyTo({
        center: [lon, lat],
        zoom: zoom ?? Math.max(instance.getZoom(), 4.6),
        offset: visualOffset(element, latest.current.offsetX),
        speed: 0.9,
        curve: 1.5,
        essential: true,
      });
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

  const styled = useRef({ theme, locale });
  useEffect(() => {
    if (styled.current.theme === theme && styled.current.locale === locale) return;
    styled.current = { theme, locale };
    const { places, counts } = latest.current;
    map.current?.setStyle(
      buildStyle(PALETTES[theme], locale, toFeatures(places, counts), new Date()),
    );
  }, [theme, locale]);

  useEffect(() => {
    map.current?.getSource<GeoJSONSource>(STATIONS)?.setData(toFeatures(places, counts));
  }, [places, counts]);

  const period = Math.floor(now.getTime() / 60_000 / NIGHT_REFRESH_MINUTES);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `period` is the clock that moves the shadow.
  useEffect(() => {
    map.current
      ?.getSource<RasterTileSource>('night')
      ?.setTiles([nightTiles(PALETTES[theme].night, new Date())]);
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

  // MapLibre's own stylesheet makes its container `position: relative`, hence the wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={container} role="application" aria-label={t('globe.label')} className="size-full" />
    </div>
  );
}
