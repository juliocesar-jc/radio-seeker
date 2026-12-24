import type { Locale } from '@/i18n';

/** Lives with its page, so the rest of the app never downloads it. */
export interface PrivacyMessages {
  title: string;
  intro: string;
  sections: { title: string; text: string }[];
  reports: string;
  reportsHint: string;
  erase: string;
  eraseHint: string;
  sure: string;
}

const pt: PrivacyMessages = {
  title: 'Privacidade',
  intro:
    'O Radio Seeker não tem cadastro, cookies, anúncios nem estatísticas de uso. Também não tem servidor próprio que guarde algo sobre você.',
  sections: [
    {
      title: 'O que fica neste aparelho',
      text: 'Favoritas, pastas, histórico, músicas ouvidas, buscas, passaporte, despertador e preferências ficam no armazenamento do navegador. Nada disso é enviado para nós.',
    },
    {
      title: 'Quem vê seu endereço IP',
      text: 'O servidor de cada rádio que você toca, os sites de onde vêm os logos e as capas, e a Vercel, que hospeda o site. É assim com qualquer página da internet. Pedimos os logos sem dizer de que página vieram.',
    },
    {
      title: 'Mapa e clima',
      text: 'O mapa vem do OpenFreeMap. O clima vem do Open-Meteo, que recebe as coordenadas da cidade da rádio, nunca as suas.',
    },
    {
      title: 'Sua localização',
      text: 'Só é pedida quando você toca em “Ir para onde estou” ou “Perto de mim”. Ela é usada aqui mesmo e esquecida quando você fecha a página.',
    },
    {
      title: 'Ouvir junto',
      text: 'Só funciona quando você abre ou entra em uma sala. Os navegadores se conectam direto uns aos outros, então quem está na sala pode descobrir seu IP. Retransmissores públicos ajudam no primeiro contato e não leem as mensagens, que são cifradas.',
    },
  ],
  reports: 'Avisar o Radio Browser do que toco',
  reportsHint:
    'Depois de 10 segundos, o diretório recebe o código da rádio, sem nada sobre você além do IP. É com isso que ele ordena as mais ouvidas.',
  erase: 'Apagar tudo deste aparelho',
  eraseHint: 'Favoritas, histórico e preferências. Não dá para desfazer.',
  sure: 'Apagar mesmo',
};

const en: PrivacyMessages = {
  title: 'Privacy',
  intro:
    'Radio Seeker has no accounts, cookies, ads or usage statistics. It also has no server of its own that stores anything about you.',
  sections: [
    {
      title: 'What stays on this device',
      text: 'Favourites, folders, history, songs you heard, searches, passport, alarm and preferences live in your browser’s storage. None of it is sent to us.',
    },
    {
      title: 'Who sees your IP address',
      text: 'The server of each station you play, the sites logos and covers come from, and Vercel, which hosts this site. Any page on the internet works like this. We ask for logos without saying which page they are for.',
    },
    {
      title: 'Map and weather',
      text: 'The map comes from OpenFreeMap. The weather comes from Open-Meteo, which receives the coordinates of the station’s city, never yours.',
    },
    {
      title: 'Your location',
      text: 'It is only requested when you tap “Go to where I am” or “Near me”. It is used right here and forgotten when you close the page.',
    },
    {
      title: 'Listening together',
      text: 'It only works when you open or join a room. Browsers connect directly to each other, so people in the room could find out your IP. Public relays help with the first contact and cannot read the messages, which are encrypted.',
    },
  ],
  reports: 'Tell Radio Browser what I play',
  reportsHint:
    'After 10 seconds the directory receives the station’s code, with nothing about you besides the IP. That is how it ranks the most played.',
  erase: 'Erase everything on this device',
  eraseHint: 'Favourites, history and preferences. This cannot be undone.',
  sure: 'Yes, erase',
};

const es: PrivacyMessages = {
  title: 'Privacidad',
  intro:
    'Radio Seeker no tiene registro, cookies, anuncios ni estadísticas de uso. Tampoco tiene un servidor propio que guarde algo sobre ti.',
  sections: [
    {
      title: 'Lo que queda en este dispositivo',
      text: 'Favoritas, carpetas, historial, canciones escuchadas, búsquedas, pasaporte, despertador y preferencias viven en el almacenamiento del navegador. Nada de eso se nos envía.',
    },
    {
      title: 'Quién ve tu dirección IP',
      text: 'El servidor de cada radio que reproduces, los sitios de donde vienen los logos y las portadas, y Vercel, que aloja el sitio. Así funciona cualquier página de internet. Pedimos los logos sin decir de qué página vienen.',
    },
    {
      title: 'Mapa y clima',
      text: 'El mapa viene de OpenFreeMap. El clima viene de Open-Meteo, que recibe las coordenadas de la ciudad de la radio, nunca las tuyas.',
    },
    {
      title: 'Tu ubicación',
      text: 'Solo se pide cuando tocas “Ir a donde estoy” o “Cerca de mí”. Se usa aquí mismo y se olvida al cerrar la página.',
    },
    {
      title: 'Escuchar juntos',
      text: 'Solo funciona cuando abres o entras en una sala. Los navegadores se conectan directamente entre sí, así que quien esté en la sala podría descubrir tu IP. Repetidores públicos ayudan en el primer contacto y no pueden leer los mensajes, que van cifrados.',
    },
  ],
  reports: 'Avisar a Radio Browser de lo que escucho',
  reportsHint:
    'Tras 10 segundos, el directorio recibe el código de la radio, sin nada sobre ti aparte de la IP. Así ordena las más escuchadas.',
  erase: 'Borrar todo de este dispositivo',
  eraseHint: 'Favoritas, historial y preferencias. No se puede deshacer.',
  sure: 'Sí, borrar',
};

export const PRIVACY: Record<Locale, PrivacyMessages> = { pt, en, es };
