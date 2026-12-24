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
      text: 'Favoritas, coleções, histórico, músicas ouvidas, buscas, passaporte, despertador e preferências ficam no armazenamento do navegador. Nada disso é enviado para nós.',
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
      text: 'Favourites, collections, history, songs you heard, searches, passport, alarm and preferences live in your browser’s storage. None of it is sent to us.',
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
      text: 'Favoritas, colecciones, historial, canciones escuchadas, búsquedas, pasaporte, despertador y preferencias viven en el almacenamiento del navegador. Nada de eso se nos envía.',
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

const fr: PrivacyMessages = {
  title: 'Confidentialité',
  intro:
    'Radio Seeker n’a ni inscription, ni cookies, ni publicité, ni statistiques d’utilisation. Il n’a pas non plus de serveur à lui qui garde quoi que ce soit sur vous.',
  sections: [
    {
      title: 'Ce qui reste sur cet appareil',
      text: 'Favoris, collections, historique, morceaux entendus, recherches, passeport, réveil et préférences restent dans le stockage du navigateur. Rien ne nous est envoyé.',
    },
    {
      title: 'Qui voit votre adresse IP',
      text: 'Le serveur de chaque radio écoutée, les sites d’où viennent les logos et les pochettes, et Vercel, qui héberge le site. C’est le cas de toute page web. Nous demandons les logos sans dire de quelle page vient la demande.',
    },
    {
      title: 'Carte et météo',
      text: 'La carte vient d’OpenFreeMap. La météo vient d’Open-Meteo, qui reçoit les coordonnées de la ville de la radio, jamais les vôtres.',
    },
    {
      title: 'Votre position',
      text: 'Elle n’est demandée que si vous touchez « Aller là où je suis » ou « Près de moi ». Elle est utilisée ici même et oubliée quand vous fermez la page.',
    },
    {
      title: 'Écouter ensemble',
      text: 'Ne fonctionne que si vous ouvrez un salon ou y entrez. Les navigateurs se connectent directement entre eux : les personnes du salon pourraient donc découvrir votre IP. Des relais publics aident au premier contact et ne peuvent pas lire les messages, qui sont chiffrés.',
    },
  ],
  reports: 'Signaler à Radio Browser ce que j’écoute',
  reportsHint:
    'Après 10 secondes, l’annuaire reçoit le code de la radio, sans rien sur vous à part l’IP. C’est ainsi qu’il classe les plus écoutées.',
  erase: 'Tout effacer de cet appareil',
  eraseHint: 'Favoris, historique et préférences. C’est irréversible.',
  sure: 'Oui, effacer',
};

const de: PrivacyMessages = {
  title: 'Datenschutz',
  intro:
    'Radio Seeker hat keine Anmeldung, keine Cookies, keine Werbung und keine Nutzungsstatistik. Es gibt auch keinen eigenen Server, der etwas über dich speichert.',
  sections: [
    {
      title: 'Was auf diesem Gerät bleibt',
      text: 'Favoriten, Sammlungen, Verlauf, gehörte Titel, Suchen, Reisepass, Wecker und Einstellungen liegen im Speicher des Browsers. Nichts davon wird an uns gesendet.',
    },
    {
      title: 'Wer deine IP-Adresse sieht',
      text: 'Der Server jedes Senders, den du hörst, die Websites, von denen Logos und Cover kommen, und Vercel, wo diese Seite liegt. So funktioniert jede Seite im Internet. Logos rufen wir ab, ohne zu verraten, von welcher Seite die Anfrage kommt.',
    },
    {
      title: 'Karte und Wetter',
      text: 'Die Karte kommt von OpenFreeMap. Das Wetter kommt von Open-Meteo, das die Koordinaten der Stadt des Senders erhält, nie deine.',
    },
    {
      title: 'Dein Standort',
      text: 'Er wird nur abgefragt, wenn du auf „Zu meinem Standort“ oder „In meiner Nähe“ tippst. Er wird nur hier verwendet und beim Schließen der Seite vergessen.',
    },
    {
      title: 'Zusammen hören',
      text: 'Funktioniert nur, wenn du einen Raum öffnest oder betrittst. Die Browser verbinden sich direkt miteinander, deshalb könnten andere im Raum deine IP herausfinden. Öffentliche Relays helfen beim ersten Kontakt und können die verschlüsselten Nachrichten nicht lesen.',
    },
  ],
  reports: 'Radio Browser mitteilen, was ich höre',
  reportsHint:
    'Nach 10 Sekunden erhält das Verzeichnis die Kennung des Senders, außer der IP nichts über dich. So entsteht dort die Rangliste der meistgehörten Sender.',
  erase: 'Alles auf diesem Gerät löschen',
  eraseHint: 'Favoriten, Verlauf und Einstellungen. Das lässt sich nicht rückgängig machen.',
  sure: 'Ja, löschen',
};

const it: PrivacyMessages = {
  title: 'Privacy',
  intro:
    'Radio Seeker non ha registrazione, cookie, pubblicità né statistiche d’uso. Non ha nemmeno un server proprio che conservi qualcosa su di te.',
  sections: [
    {
      title: 'Cosa resta su questo dispositivo',
      text: 'Preferite, raccolte, cronologia, brani ascoltati, ricerche, passaporto, sveglia e preferenze restano nella memoria del browser. Niente di tutto questo ci viene inviato.',
    },
    {
      title: 'Chi vede il tuo indirizzo IP',
      text: 'Il server di ogni radio che ascolti, i siti da cui arrivano loghi e copertine, e Vercel, che ospita il sito. Funziona così per qualsiasi pagina web. Chiediamo i loghi senza dire da quale pagina arriva la richiesta.',
    },
    {
      title: 'Mappa e meteo',
      text: 'La mappa arriva da OpenFreeMap. Il meteo arriva da Open-Meteo, che riceve le coordinate della città della radio, mai le tue.',
    },
    {
      title: 'La tua posizione',
      text: 'Viene chiesta solo quando tocchi “Vai dove mi trovo” o “Vicino a me”. Viene usata qui e dimenticata quando chiudi la pagina.',
    },
    {
      title: 'Ascoltare insieme',
      text: 'Funziona solo quando apri una stanza o ci entri. I browser si collegano direttamente tra loro, quindi chi è nella stanza potrebbe scoprire il tuo IP. Dei ripetitori pubblici aiutano nel primo contatto e non possono leggere i messaggi, che sono cifrati.',
    },
  ],
  reports: 'Comunicare a Radio Browser cosa ascolto',
  reportsHint:
    'Dopo 10 secondi l’elenco riceve il codice della radio, senza nulla su di te a parte l’IP. È così che ordina le più ascoltate.',
  erase: 'Cancella tutto da questo dispositivo',
  eraseHint: 'Preferite, cronologia e preferenze. Non si può annullare.',
  sure: 'Sì, cancella',
};

export const PRIVACY: Record<Locale, PrivacyMessages> = { pt, en, es, fr, de, it };
