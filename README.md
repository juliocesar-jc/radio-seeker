<div align="center">

<img src="public/icon.svg" alt="" width="72" />

# Radio Seeker

**Rádio ao vivo do mundo inteiro.** Gire o globo, mexa no dial ou busque por cidade, país, estilo e idioma.<br />
Sem cadastro, sem anúncios e sem cookies. O app roda inteiro no navegador.

[**Abrir o Radio Seeker**](https://radio-seeker.vercel.app) · [Antes e depois](https://radio-seeker.vercel.app/evolution) · [Privacidade](https://radio-seeker.vercel.app/privacy)

[![CI](https://github.com/juliocesar-jc/radio-seeker/actions/workflows/ci.yml/badge.svg)](https://github.com/juliocesar-jc/radio-seeker/actions/workflows/ci.yml)
[![Catálogo diário](https://github.com/juliocesar-jc/radio-seeker/actions/workflows/catalog.yml/badge.svg)](https://github.com/juliocesar-jc/radio-seeker/actions/workflows/catalog.yml)

</div>

![O globo à noite, com cada cidade com rádio acesa como uma luz](docs/globe-dark.jpg)

São cerca de 80 mil rádios de 235 países, reunidas de seis diretórios abertos e atualizadas todo dia.

## Encontrar

| Descobrir                                                                 | Buscar                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------ |
| ![Faixa do dia, para escolher a que horas ouvir](docs/discover-light.jpg) | ![Busca com filtros e contagens](docs/search-dark.jpg) |

- **Globo:** cada luz é uma cidade com rádios, e a sombra é a noite real naquele instante. Ao chegar perto, uma torre 3D marca a rádio que está tocando.
- **Dial:** arraste para sintonizar as rádios próximas, com chiado entre uma e outra.
- **Que horas você quer ouvir?** Escolha uma hora e ouça os lugares onde é essa hora agora.
- **Viagens guiadas:** oito roteiros, como "Seguir o nascer do sol", "Jazz pelo mundo" e "Cidades à beira-mar". O globo voa para uma cidade nova a cada cinco minutos.
- **Busca:** entende erro de digitação, cidades em outros idiomas e filtros combinados, com contagem. Dá para salvar buscas.
- **Surpresa:** o globo gira e para em uma rádio qualquer. Se ela estiver fora do ar, entra outra.

## Ouvir

![Modo TV, com o céu da cidade da rádio e fileiras para o controle remoto](docs/tv.jpg)

- **Player:** a tela toma a cor da rádio, e o som desenha o horizonte. Mostra a música no ar quando a rádio informa, com links para procurá-la no Spotify e no YouTube Music.
- **Som:** graves, médios e agudos em botões giratórios, volume igual em todas as rádios e gravação de trechos de até 30 segundos.
- **Ouvir junto:** abra uma sala e mande o link. Todos ouvem a mesma rádio e reagem ao vivo. Os navegadores se conectam direto uns aos outros, com mensagens cifradas.
- **Telas:** foco, com o céu real da cidade; stand-by, com o relógio e a rádio sempre à vista; carro, com botões enormes e uma escala que troca de rádio com o dedo; e TV, que funciona só com as setas do controle.
- **Despertador e timer:** o despertador repete nos dias que você escolher e aumenta o volume aos poucos.
- **Outros aparelhos:** Chromecast e AirPlay, nos navegadores que oferecem.

## Guardar

<p>
  <img src="docs/mobile-globe.jpg" alt="Globo no celular" width="24%" />
  <img src="docs/mobile-player.jpg" alt="Player no celular" width="24%" />
  <img src="docs/mobile-passport.jpg" alt="Passaporte com os carimbos dos países ouvidos" width="24%" />
  <img src="docs/mobile-car.jpg" alt="Modo carro no celular" width="24%" />
</p>

- **Biblioteca:** favoritas, nove memórias nas teclas 1 a 9, diário das músicas que tocaram e o céu de agora em cada cidade.
- **Coleções:** fitas com as suas rádios, que viram um link para mandar a alguém.
- **Passaporte:** um carimbo para cada país ouvido e o resumo do seu ano no rádio.
- **Compartilhar:** um pôster da rádio naquele instante, com a hora, o céu da cidade e um QR code.

Tudo fica no navegador, com backup em arquivo. O app tem tema claro e escuro, fala português, inglês, espanhol, francês, alemão e italiano, e pode ser instalado. Depois da primeira visita, abre e busca sem internet.

## Rodar

Requer Node 22.18 ou mais novo.

```bash
npm install
```

```bash
npm run dev
```

Na primeira vez, o `dev` baixa os diretórios de rádio e gera o catálogo.

| Comando                              | O que faz                                                      |
| ------------------------------------ | -------------------------------------------------------------- |
| `npm run build`                      | Gera em `dist` o site, as páginas para buscadores e o catálogo |
| `npm run catalog`                    | Gera o catálogo de novo, a partir dos diretórios               |
| `npm run catalog -- --listen`        | Também confere quais rádios estão no ar                        |
| `npm test`                           | Testes de unidade                                              |
| `npm run test:e2e`                   | Testes de ponta a ponta sobre `dist` (rode o `build` antes)    |
| `npm run lint` / `npm run typecheck` | Biome e TypeScript                                             |

Para usar um Chromium já instalado nos testes, defina `CHROMIUM_PATH`.

## Como funciona

```mermaid
flowchart LR
  D[Seis diretórios de rádio] --> J[Tarefa diária no GitHub Actions]
  J -->|junta, limpa, localiza e testa| B[Branch catalog]
  B --> S[Arquivos estáticos na Vercel]
  S --> W[Web Worker: busca no navegador]
  W --> U[Interface]
```

- **Catálogo:** a tarefa [`catalog.yml`](.github/workflows/catalog.yml) junta os diretórios, remove repetidas, encurta nomes poluídos, localiza cada rádio no mapa e testa um terço delas por dia. As que falham em testes seguidos saem da lista. O site lê o resultado sem precisar de uma versão nova. Se um diretório falhar e o catálogo encolher demais, a tarefa para e o anterior continua valendo.
- **Busca:** o navegador baixa um arquivo compacto, e toda a busca roda nele, em um Web Worker.
- **Buscadores e prévias de link:** o build gera páginas prontas para rádios, cidades, países e estilos, com `sitemap.xml` e dados estruturados. Ao compartilhar uma rádio, uma função na Vercel desenha a imagem dela na hora, e a CDN guarda o resultado.

| Pasta                                                                  | Conteúdo                                                   |
| ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| `scripts/catalog`, `scripts/seo`                                       | Geração do catálogo e das páginas para buscadores          |
| `src/catalog`                                                          | Formato do catálogo, motor de busca e worker               |
| `src/globe`, `src/dial`, `src/journeys`, `src/weather`                 | Globo, dial, viagens guiadas e clima                       |
| `src/discover`, `src/search`, `src/places`, `src/station`              | Descobrir, busca e páginas de cidade, país, estilo e rádio |
| `src/player`                                                           | Áudio, som, gravação, despertador, transmissão e player    |
| `src/library`, `src/passport`, `src/together`, `src/share`             | Biblioteca, passaporte, salas e pôster                     |
| `src/focus`, `src/standby`, `src/modes`                                | Telas de foco, stand-by, carro e TV                        |
| `server`, `api`                                                        | Prévia de cada rádio compartilhada (roda no servidor)      |
| `src/app`, `src/dock`, `src/ui`, `src/lib`, `src/i18n`, `src/settings` | Estrutura, peças compartilhadas, idiomas e preferências    |

**Para adicionar uma fonte de rádios,** crie em `scripts/catalog/providers` um arquivo que devolva `RawStation[]` e registre-o em `scripts/catalog/build.ts`.

## Limites conhecidos

- **Rádios só em `http://`:** o navegador não as deixa tocar dentro de um site `https://`. Elas abrem em uma janela à parte ou no player do aparelho.
- **Localização:** é exata em cerca de 29% das rádios. Nas outras, o ponto fica na cidade, no estado ou no país, e a página da rádio avisa.
- **Som protegido:** algumas rádios não deixam o navegador ler o áudio. Nelas, o horizonte fica parado, e os ajustes de som e a gravação não funcionam.
- **Despertador e timer:** precisam da aba aberta. Celulares podem pausar a página com a tela apagada.
- **Ouvir junto:** redes muito fechadas, como as de algumas empresas, podem impedir a conexão.

## Privacidade e segurança

O site não tem cookies, cadastro nem estatísticas de uso. Quando você toca uma rádio, o servidor dela vê o seu IP, como em qualquer página. A página [`/privacy`](https://radio-seeker.vercel.app/privacy) explica o resto e apaga tudo em um toque.

A única parte que roda em servidor é a função que desenha a prévia de um link de rádio. Ela só lê o catálogo público, não guarda nada e não recebe dados de quem ouve.

O [`vercel.json`](vercel.json) envia uma política de conteúdo que só deixa rodar scripts do próprio site. Endereços de rádio são conferidos na geração do catálogo e de novo no navegador, inclusive os que vêm de backups e links.

Achou um problema? Use "Relatar um problema" nas preferências ou [abra uma issue](https://github.com/juliocesar-jc/radio-seeker/issues/new).

## A primeira versão

A versão de 2024 continua em [`/old`](https://radio-seeker.vercel.app/old), e [`/evolution`](https://radio-seeker.vercel.app/evolution) compara as duas lado a lado. `public/old` é um site estático já compilado. Para gerá-lo de novo a partir do histórico do git, use `scripts/build-legacy.sh`.

## Créditos

Rádios de [Radio Browser](https://www.radio-browser.info), [laut.fm](https://laut.fm), [SomaFM](https://somafm.com), [RadioKing](https://www.radioking.com), [Icecast](https://dir.xiph.org) e [Radio Paradise](https://radioparadise.com). Lugares do [GeoNames](https://www.geonames.org). Clima do [Open-Meteo](https://open-meteo.com). Mapa do [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, com dados do [OpenStreetMap](https://www.openstreetmap.org/copyright).

Licença [Apache 2.0](LICENSE).
