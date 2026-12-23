import type { Locale } from '../i18n/locales.ts';
import { fold } from './text.ts';

/**
 * The gazetteer names cities in English or in the local language. These are the ones Portuguese and
 * Spanish speakers call something else, plus other spellings people type.
 * Key: country and folded gazetteer name. Value: Portuguese, Spanish and, if any, extra spellings.
 */
const CITY_NAMES: Record<string, [pt: string, es: string, also?: string]> = {
  'ae sharjah': ['Xarja', 'Sarja'],
  'at vienna': ['Viena', 'Viena', 'wien'],
  'be brussels': ['Bruxelas', 'Bruselas', 'bruxelles brussel'],
  'be gent': ['Gante', 'Gante', 'ghent'],
  'be antwerpen': ['Antuérpia', 'Amberes', 'antwerp anvers'],
  'bg sofia': ['Sófia', 'Sofía'],
  'ch basel': ['Basileia', 'Basilea', 'bale'],
  'ch bern': ['Berna', 'Berna', 'berne'],
  'ch geneve': ['Genebra', 'Ginebra', 'geneva'],
  'ch zurich': ['Zurique', 'Zúrich'],
  'cn beijing': ['Pequim', 'Pekín', 'peking'],
  'cn guangzhou': ['Guangzhou', 'Cantón', 'cantao canton'],
  'cn shanghai': ['Xangai', 'Shanghái'],
  'cz prague': ['Praga', 'Praga', 'praha'],
  'de berlin': ['Berlim', 'Berlín'],
  'de dresden': ['Dresden', 'Dresde'],
  'de frankfurt am main': ['Frankfurt', 'Fráncfort'],
  'de hamburg': ['Hamburgo', 'Hamburgo'],
  'de hannover': ['Hanôver', 'Hannover', 'hanover'],
  'de koln': ['Colônia', 'Colonia', 'cologne'],
  'de munich': ['Munique', 'Múnich', 'munchen muenchen'],
  'de nurnberg': ['Nuremberg', 'Núremberg', 'nuernberg'],
  'dk copenhagen': ['Copenhague', 'Copenhague', 'kobenhavn'],
  'dz algiers': ['Argel', 'Argel', 'alger'],
  'ee tallinn': ['Tallinn', 'Tallin'],
  'eg cairo': ['Cairo', 'El Cairo'],
  'es madrid': ['Madri', 'Madrid'],
  'es sevilla': ['Sevilha', 'Sevilla', 'seville'],
  'es zaragoza': ['Saragoça', 'Zaragoza'],
  'fi helsinki': ['Helsinque', 'Helsinki'],
  'fr bordeaux': ['Bordéus', 'Burdeos'],
  'fr marseille': ['Marselha', 'Marsella'],
  'fr nice': ['Nice', 'Niza'],
  'fr strasbourg': ['Estrasburgo', 'Estrasburgo'],
  'fr toulouse': ['Toulouse', 'Toulouse', 'tolosa'],
  'gb edinburgh': ['Edimburgo', 'Edimburgo'],
  'gb london': ['Londres', 'Londres'],
  'gr athens': ['Atenas', 'Atenas', 'athina'],
  'gr irakleion': ['Heraclião', 'Heraclión', 'heraklion'],
  'gr larisa': ['Larissa', 'Larisa'],
  'gr rodos': ['Rodes', 'Rodas', 'rhodes'],
  'gr thessaloniki': ['Tessalônica', 'Tesalónica', 'salonica'],
  'gr tripoli': ['Trípoli', 'Trípoli'],
  'hu budapest': ['Budapeste', 'Budapest'],
  'id jakarta': ['Jacarta', 'Yakarta'],
  'ie dublin': ['Dublin', 'Dublín'],
  'il jerusalem': ['Jerusalém', 'Jerusalén'],
  'in delhi': ['Délhi', 'Delhi'],
  'in mumbai': ['Mumbai', 'Bombay', 'bombaim'],
  'in new delhi': ['Nova Délhi', 'Nueva Delhi'],
  'ir tehran': ['Teerã', 'Teherán'],
  'is reykjavik': ['Reykjavik', 'Reikiavik'],
  'it bologna': ['Bolonha', 'Bolonia'],
  'it florence': ['Florença', 'Florencia', 'firenze'],
  'it genoa': ['Gênova', 'Génova', 'genova'],
  'it milan': ['Milão', 'Milán', 'milano'],
  'it naples': ['Nápoles', 'Nápoles', 'napoli'],
  'it padova': ['Pádua', 'Padua'],
  'it rome': ['Roma', 'Roma'],
  'it turin': ['Turim', 'Turín', 'torino'],
  'it venice': ['Veneza', 'Venecia', 'venezia'],
  'jp kyoto': ['Quioto', 'Kioto'],
  'jp tokyo': ['Tóquio', 'Tokio'],
  'kr seoul': ['Seul', 'Seúl'],
  'lb beirut': ['Beirute', 'Beirut'],
  'lt vilnius': ['Vilnius', 'Vilna'],
  'lu luxembourg': ['Luxemburgo', 'Luxemburgo'],
  'mx mexico city': ['Cidade do México', 'Ciudad de México', 'cdmx'],
  'nl amsterdam': ['Amsterdã', 'Ámsterdam', 'amsterdao amesterdao'],
  'nl rotterdam': ['Roterdã', 'Róterdam'],
  'nl the hague': ['Haia', 'La Haya', 'den haag'],
  'pa panama': ['Cidade do Panamá', 'Ciudad de Panamá'],
  'pl krakow': ['Cracóvia', 'Cracovia', 'cracow'],
  'pl warsaw': ['Varsóvia', 'Varsovia', 'warszawa'],
  'pt lisbon': ['Lisboa', 'Lisboa'],
  'pt porto': ['Porto', 'Oporto'],
  'ro bucharest': ['Bucareste', 'Bucarest', 'bucuresti'],
  'rs belgrade': ['Belgrado', 'Belgrado', 'beograd'],
  'ru moscow': ['Moscou', 'Moscú', 'moskva moscovo'],
  'ru saint petersburg': ['São Petersburgo', 'San Petersburgo'],
  'se goteborg': ['Gotemburgo', 'Gotemburgo', 'gothenburg'],
  'se stockholm': ['Estocolmo', 'Estocolmo'],
  'sg singapore': ['Singapura', 'Singapur', 'cingapura'],
  'th bangkok': ['Bangkok', 'Bangkok', 'banguecoque'],
  'tr ankara': ['Ancara', 'Ankara'],
  'tr istanbul': ['Istambul', 'Estambul'],
  'ua kyiv': ['Kiev', 'Kiev'],
  'us los angeles': ['Los Angeles', 'Los Ángeles', 'la'],
  'us new orleans': ['Nova Orleans', 'Nueva Orleans'],
  'us new york city': ['Nova York', 'Nueva York', 'nova iorque nyc'],
  'us philadelphia': ['Filadélfia', 'Filadelfia'],
  'uy montevideo': ['Montevidéu', 'Montevideo'],
  'za cape town': ['Cidade do Cabo', 'Ciudad del Cabo'],
  'za johannesburg': ['Joanesburgo', 'Johannesburgo'],
};

const find = (place: { name: string; country: string }) =>
  CITY_NAMES[`${place.country.toLowerCase()} ${fold(place.name)}`];

/** How a city is called in the interface language. */
export function cityName(place: { name: string; country: string }, locale: Locale): string {
  const known = locale === 'en' ? undefined : find(place);
  return known ? known[locale === 'pt' ? 0 : 1] : place.name;
}

/** Every other spelling of a city, folded, for search. */
export function cityAliases(place: { name: string; country: string }): string {
  const known = find(place);
  return known ? fold(known.join(' ')) : '';
}
