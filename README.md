# Radio Seeker

Rádio ao vivo do mundo inteiro: gire o globo, mexa no dial ou busque por cidade, país, estilo e idioma. Sem cadastro e sem backend.

![O globo à noite, com cada rádio como uma luz de cidade](docs/globe-dark.jpg)

| Descobrir                                                                 | Buscar                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------ |
| ![Faixa do dia, para escolher a que horas ouvir](docs/discover-light.jpg) | ![Busca com filtros e contagens](docs/search-dark.jpg) |

<p>
  <img src="docs/mobile-globe.jpg" alt="Globo no celular, tema claro" width="260" />
  <img src="docs/mobile-player.jpg" alt="Tela de reprodução no celular" width="260" />
</p>

## O que tem

- **Globo**: cada ponto é um lugar com rádios, e a sombra é a noite real naquele instante. Toque em uma cidade para ver as rádios dela.
- **Dial**: arraste para sintonizar as rádios próximas, do oeste para o leste, com chiado entre uma e outra.
- **Que horas você quer ouvir?**: escolha uma hora e ouça os lugares onde é essa hora agora.
- **Busca**: tolera erro de digitação e acento, entende cidades em outros idiomas e combina filtros com contagem. Um mundo de pontos acende onde estão os resultados. O endereço da página guarda a busca.
- **Surpresa**: o globo gira e para em uma rádio qualquer do mundo. Se ela estiver fora do ar, a próxima entra sozinha.
- **Seguir o nascer do sol**: uma viagem pelas cidades onde está amanhecendo naquele momento, uma a cada cinco minutos.
- **Modo foco**: tela cheia com o céu e a hora da cidade da rádio, o som desenhando o horizonte e um timer de 25 ou 50 minutos. Os controles somem sozinhos. Tecla `Z`.
- **Compartilhar**: um pôster da rádio naquele instante, com a hora e o céu da cidade, o som e um QR code, em formato story ou paisagem.
- **Player**: a tela toma a cor da rádio e o som desenha o horizonte. Mostra a música no ar quando a rádio informa e tem timer para dormir, despertador, janela flutuante (Chrome e Edge no computador), reconexão automática e controles do sistema.
- **Biblioteca**: nove memórias, tocadas com as teclas 1 a 9 e reorganizadas por toque ou teclado. Mostra o céu de cada cidade das suas favoritas e um diário das músicas que tocaram. Tudo fica no navegador, com backup em arquivo e exportação em `.m3u`. As favoritas da versão antiga são importadas.
- Tema claro e escuro, português, inglês e espanhol, instalável como app. Depois da primeira visita, abre e busca sem internet.

## Antes e depois

A primeira versão continua funcionando em `/old`, com o código original. Em `/evolution` dá para comparar as duas arrastando uma agulha e rodar a mesma busca nos dois mecanismos.

| 2024                                                                | 2026                                                              |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| ![Tela inicial da versão antiga](public/evolution/old-home.jpg)     | ![Tela inicial da versão nova](public/evolution/new-home.jpg)     |
| ![Busca por jazz na versão antiga](public/evolution/old-search.jpg) | ![Busca por jazz na versão nova](public/evolution/new-search.jpg) |

`public/old` é um site estático já compilado. Para gerá-lo de novo a partir do histórico do git, use `scripts/build-legacy.sh`.

## Rodar

Requer Node 22.18 ou mais novo.

```bash
npm install
```

```bash
npm run dev
```

Na primeira vez, o `dev` baixa os diretórios de rádio e gera o catálogo.

| Comando                              | O que faz                                                   |
| ------------------------------------ | ----------------------------------------------------------- |
| `npm run catalog`                    | Gera o catálogo de novo                                     |
| `npm run build`                      | Gera o catálogo e a versão de produção em `dist`            |
| `npm test`                           | Testes de unidade                                           |
| `npm run test:e2e`                   | Testes de ponta a ponta sobre `dist` (rode o `build` antes) |
| `npm run lint` / `npm run typecheck` | Biome e TypeScript                                          |

Para usar um Chromium já instalado nos testes de ponta a ponta, defina `CHROMIUM_PATH`.

## Como funciona

```
diretórios ──► scripts/catalog ──► public/catalog (JSON estático) ──► Web Worker ──► interface
```

`scripts/catalog` junta Radio Browser, laut.fm, SomaFM e RadioKing, remove repetidas, padroniza estilos e idiomas e localiza cada rádio. O navegador baixa um arquivo compacto (cerca de 1,6 MB comprimido) e toda a busca roda nele, dentro de um Web Worker.

O catálogo é um retrato do momento do build. **Para atualizar as rádios, publique de novo.**

| Pasta                                                                               | Conteúdo                                            |
| ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| `src/catalog`                                                                       | Formato do catálogo, motor de busca e worker        |
| `src/globe`, `src/dial`, `src/discover`, `src/search`, `src/library`, `src/station` | Uma pasta por recurso                               |
| `src/player`                                                                        | Áudio, reconexão, música no ar e tela de reprodução |
| `src/share`, `src/focus`                                                            | Pôster para compartilhar e modo foco                |
| `src/dock`, `src/app`                                                               | Dock, rotas e estrutura da página                   |
| `src/ui`, `src/lib`, `src/i18n`, `src/settings`                                     | Peças compartilhadas                                |

### Adicionar uma fonte de rádios

Crie um arquivo em `scripts/catalog/providers` que devolva `RawStation[]` e registre-o em `scripts/catalog/build.ts`.

## Limites conhecidos

- Rádios que só transmitem em `http://` não tocam em um site `https://`. Elas ficam ocultas por padrão, com a opção de mostrar.
- A localização é exata em cerca de 29% das rádios. Nas demais, o ponto fica na cidade, no estado ou no país, e a página da rádio avisa quando é aproximada.
- O horizonte do player só acompanha o som quando a rádio permite. No iPhone e nas outras, ele é ilustrativo.

- O despertador e o timer precisam da aba aberta. Celulares podem pausar a página com a tela apagada.
- Quem recebe o link em um app de conversa vê a imagem padrão do site: o pôster vai como arquivo.

## Segurança

O `vercel.json` envia uma política de conteúdo (CSP) restrita: só roda script do próprio site. Ela autoriza o script de tema do `index.html` pelo hash, e `scripts/headers.test.ts` avisa se os dois divergirem. Endereços de rádio são validados no build e de novo no navegador, inclusive os que vêm das favoritas salvas e de um backup. O que a rádio diz que está tocando entra só como texto curto.

## Créditos

Dados de [Radio Browser](https://www.radio-browser.info), [laut.fm](https://laut.fm), [SomaFM](https://somafm.com) e [RadioKing](https://www.radioking.com). Mapa de [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, dados do [OpenStreetMap](https://www.openstreetmap.org/copyright).

Licença [MIT](LICENSE).
