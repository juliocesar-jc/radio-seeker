import {
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { parseFilters } from '@/catalog/filters';
import { pageUnder } from '@/lib/use-back-to-close';
import { useSettings } from '@/settings/store';
import { flightTypes } from '@/station/flight';
import { Failure, NotFound } from './problems';
import { parseSearch, stringifySearch } from './search-params';
import { Shell } from './shell';

const root = createRootRoute({
  component: Shell,
  notFoundComponent: NotFound,
  errorComponent: Failure,
});

let firstVisit = true;

const globe = createRoute({
  getParentRoute: () => root,
  path: '/',
  validateSearch: parseFilters,
  beforeLoad: ({ search }) => {
    const opening = firstVisit;
    firstVisit = false;
    // Only when arriving: the globe stays one tap away afterwards.
    if (opening && useSettings.getState().start === 'discover' && !Object.keys(search).length) {
      throw redirect({ to: '/discover' });
    }
  },
  component: lazyRouteComponent(() => import('@/globe/globe-page'), 'GlobePage'),
});

const discover = createRoute({
  getParentRoute: () => root,
  path: '/discover',
  component: lazyRouteComponent(() => import('@/discover/discover-page'), 'DiscoverPage'),
});

const search = createRoute({
  getParentRoute: () => root,
  path: '/search',
  validateSearch: parseFilters,
  component: lazyRouteComponent(() => import('@/search/search-page'), 'SearchPage'),
});

const library = createRoute({
  getParentRoute: () => root,
  path: '/library',
  component: lazyRouteComponent(() => import('@/library/library-page'), 'LibraryPage'),
});

const tape = createRoute({
  getParentRoute: () => root,
  path: '/tape',
  component: lazyRouteComponent(() => import('@/library/tape-page'), 'TapePage'),
});

const car = createRoute({
  getParentRoute: () => root,
  path: '/car',
  component: lazyRouteComponent(() => import('@/modes/car-page'), 'CarPage'),
});

const tv = createRoute({
  getParentRoute: () => root,
  path: '/tv',
  component: lazyRouteComponent(() => import('@/modes/tv-page'), 'TvPage'),
});

const passport = createRoute({
  getParentRoute: () => root,
  path: '/passport',
  component: lazyRouteComponent(() => import('@/passport/passport-page'), 'PassportPage'),
});

const together = createRoute({
  getParentRoute: () => root,
  path: '/together',
  component: lazyRouteComponent(() => import('@/together/together-page'), 'TogetherPage'),
});

const station = createRoute({
  getParentRoute: () => root,
  path: '/station/$id',
  component: lazyRouteComponent(() => import('@/station/station-page'), 'StationPage'),
});

const city = createRoute({
  getParentRoute: () => root,
  path: '/city/$slug',
  component: lazyRouteComponent(() => import('@/places/city-page'), 'CityPage'),
});

const country = createRoute({
  getParentRoute: () => root,
  path: '/country/$code',
  component: lazyRouteComponent(() => import('@/places/country-page'), 'CountryPage'),
});

const genre = createRoute({
  getParentRoute: () => root,
  path: '/genre/$id',
  component: lazyRouteComponent(() => import('@/places/genre-page'), 'GenrePage'),
});

const evolution = createRoute({
  getParentRoute: () => root,
  path: '/evolution',
  component: lazyRouteComponent(() => import('@/evolution/evolution-page'), 'EvolutionPage'),
});

const privacy = createRoute({
  getParentRoute: () => root,
  path: '/privacy',
  component: lazyRouteComponent(() => import('@/settings/privacy-page'), 'PrivacyPage'),
});

/** The open player shows an address of its own; for the router, the page under it is still the page. */
const browserHistory = () =>
  createBrowserHistory({
    parseLocation: () => {
      const { pathname, search, hash, href } = new URL(pageUnder(), location.origin);
      return {
        href: href.slice(location.origin.length),
        pathname,
        search,
        hash,
        state: history.state,
      };
    },
  });

export const router = createRouter({
  history: typeof window === 'undefined' ? undefined : browserHistory(),
  routeTree: root.addChildren([
    globe,
    discover,
    search,
    library,
    tape,
    together,
    passport,
    car,
    tv,
    station,
    city,
    country,
    genre,
    evolution,
    privacy,
  ]),
  defaultPreload: 'intent',
  defaultErrorComponent: Failure,
  scrollRestoration: true,
  // Without types every visit would be a transition, and most have nothing to carry over.
  defaultViewTransition: globalThis.CSS?.supports?.('selector(:active-view-transition-type(a))')
    ? { types: flightTypes }
    : false,
  // Cleaned before the router sees it: it hands raw values to the pages next to validated ones.
  parseSearch: (search) => parseFilters(parseSearch(search)) as Record<string, unknown>,
  stringifySearch,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
