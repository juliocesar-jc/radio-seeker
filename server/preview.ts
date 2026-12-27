/**
 * What someone sees when a station's link is sent to them. The site has a page ready for the best
 * known ones; this writes the page of any other, and draws the picture of them all.
 */
import sharp from 'sharp';
import { createI18n, loadLocale } from '@/i18n';
import { absolute, render } from '@/seo/html';
import { languageOf } from '@/seo/languages';
import { stationPage, stylesOf, whereabouts } from '@/seo/station';
import { asset } from './assets';
import { ART, drawCard } from './card';
import { findStation } from './catalog';
import { copyLogo, fetchLogo } from './logo';
import { writer } from './text';

const DAY = 24 * 60 * 60;
const ID = /^[\w.:-]{1,80}$/;

const template = () => asset('index.html').toString('utf8');
/** Kept by the CDN: the same link sent to a group is drawn once. */
const kept = (days: number) => `max-age=${days * DAY}, stale-while-revalidate=${30 * DAY}`;

const page = (html: string, status: number, days: number) =>
  new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'CDN-Cache-Control': days ? kept(days) : 'no-store',
    },
  });

const inItsLanguage = async (country: string) => {
  const locale = languageOf(country);
  await loadLocale(locale);
  return createI18n(locale);
};

async function sharedPage(id: string): Promise<Response> {
  try {
    const station = ID.test(id) ? await findStation(id) : null;
    if (!station) return page(template(), 404, 0);
    return page(
      render(template(), stationPage(await inItsLanguage(station.country), station)),
      200,
      1,
    );
  } catch (error) {
    // The app itself still opens, with the preview of the site.
    console.error('Preview page', id, error);
    return page(template(), 200, 0);
  }
}

const siteCard = () =>
  new Response(null, {
    status: 302,
    headers: { Location: absolute('/og.jpg'), 'Cache-Control': 'public, max-age=60' },
  });

const jpeg = (picture: Buffer) =>
  new Response(new Uint8Array(picture), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': `public, max-age=${DAY}`,
      'CDN-Cache-Control': kept(7),
    },
  });

/** Only of stations in the catalog: this never fetches an address someone asks for. */
async function sharedLogo(id: string): Promise<Response> {
  const none = new Response(null, {
    status: 404,
    headers: { 'Cache-Control': 'public, max-age=600' },
  });
  try {
    const station = ID.test(id) ? await findStation(id) : null;
    const logo = station?.logo ? await copyLogo(station.logo, 640) : null;
    return logo ? jpeg(logo) : none;
  } catch (error) {
    console.error('Preview logo', id, error);
    return none;
  }
}

async function sharedCard(id: string): Promise<Response> {
  try {
    const station = ID.test(id) ? await findStation(id) : null;
    if (!station) return siteCard();
    const i18n = await inItsLanguage(station.country);
    const text = `${station.name}…${whereabouts(i18n, station)}${stylesOf(i18n, station.genres)}`;
    const [logo, write] = await Promise.all([
      fetchLogo(station.logo, ART * 2),
      writer(text, station.country),
    ]);
    const picture = await sharp(Buffer.from(drawCard(i18n, station, logo, write)))
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return jpeg(picture);
  } catch (error) {
    console.error('Preview card', id, error);
    return siteCard();
  }
}

/** Reached as `/station/:id` or `/og/station/:id.jpg`, whichever address the server passes on. */
export function GET(request: Request): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url, 'https://local.test');
  const picture = searchParams.get('card') ?? /^\/og\/station\/([^/]+)\.jpg$/.exec(pathname)?.[1];
  if (picture) return sharedCard(decodeURIComponent(picture));
  const logo = searchParams.get('logo') ?? /^\/og\/logo\/([^/]+)\.jpg$/.exec(pathname)?.[1];
  if (logo) return sharedLogo(decodeURIComponent(logo));
  const id = searchParams.get('page') ?? /^\/station\/([^/]+)\/?$/.exec(pathname)?.[1] ?? '';
  return sharedPage(decodeURIComponent(id));
}
