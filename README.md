# page-mascot

Um bichinho pixelado que mora atrás de um elemento qualquer da sua página —
uma foto, uma logo, um botão — espia de vez em quando e, se clicado, sai pra
passear pelas bordas dos elementos da página até decidir voltar sozinho ou ser
chamado de volta.

Zero dependências, sem build step, sem nenhum asset de imagem ou áudio externo
(o som é sintetizado na hora via Web Audio API). Funciona com mouse e toque.

## Instalação

Copie `page-mascot.css` e `page-mascot.js` para dentro do seu projeto e
carregue os dois na página:

```html
<link rel="stylesheet" href="page-mascot.css">
<script src="page-mascot.js" defer></script>
```

Ou, sem copiar nada pro seu projeto, carregue direto de uma Release do
GitHub (arquivo minificado, único, gerado automaticamente a cada versão —
troque `vX.Y.Z` pela versão desejada, veja as disponíveis em
[Releases](https://github.com/caiofalcaosilva/page-mascot/releases)):

```html
<link rel="stylesheet" href="https://github.com/caiofalcaosilva/page-mascot/releases/download/vX.Y.Z/page-mascot.css">
<script src="https://github.com/caiofalcaosilva/page-mascot/releases/download/vX.Y.Z/page-mascot.min.js" defer></script>
```

Tipos TypeScript (`page-mascot.d.ts`) e hooks prontos para **React** e **Vue 3**
(`integrations/react.jsx`, `integrations/vue.js`) estão incluídos no pacote.

## Uso

Marque o elemento que vai controlar o bichinho (clicar nele faz o bichinho
sair; clicar de novo o chama de volta):

### Sem escrever JS

```html
<div id="meu-avatar" data-page-mascot></div>
```

Com opções (um JSON dentro do próprio atributo):

```html
<div id="meu-avatar" data-page-mascot='{"color":"#4287f5"}'></div>
```

### Com JavaScript

```js
var mascot = PageMascot.init({
  trigger: "#minha-foto", // seletor CSS, um Element, ou uma lista dos dois
  lang: "en",
});
```

Qualquer elemento serve de gatilho: uma `<img>`, um `<div>`, um logo em SVG, um
botão. A biblioteca o envolve automaticamente num wrapper transparente (não
muda o layout) só pra ter onde ancorar o bichinho.

Passar uma **lista** em `trigger` (por exemplo `["#logo-header", "#logo-footer"]`)
faz o mesmo bichinho "morar" em qualquer um dos elementos marcados — ele espia
e aparece em qualquer um deles conforme o que estiver visível na tela no
momento.

## Opções

| Opção | Tipo | Padrão | Descrição |
|---|---|---|---|
| `trigger` | `string \| Element \| Array` | obrigatório | O que controla o bichinho. Uma lista faz o mesmo bichinho morar em vários lugares. |
| `size` | `number` | `44` | Tamanho (px) do sprite. |
| `color` | `string` | `"#f15b45"` | Cor do corpo. |
| `eyeColor` | `string` | `"#0e0d0d"` | Cor dos olhos/sobrancelhas/boca. |
| `bubbleBg` / `bubbleFg` | `string` | `"#1a1a1a"` / `"#f2f2f2"` | Cores do balão de fala. |
| `landingSelectors` | `string` | `"a, button, [data-pm-landing]"` | Seletor dos elementos cujas bordas servem de poleiro. Marque elementos extras com `data-pm-landing`. |
| `sound` | `boolean` | `true` | Liga/desliga todo o áudio. |
| `music` | `boolean` | `true` | Liga/desliga só a música de fundo. |
| `volume` | `number` (0–1) | `1` | Volume geral. |
| `musicNotes` | `number[]` | riff temático da espécie | Notas (Hz) da música de fundo. Cada `species` já tem seu próprio riff, onda (timbre) e efeitos sonoros (passo, pulo, pouso, emergir, ser pego); isto só sobrescreve a melodia, mantendo o resto. |
| `lang` | `"pt" \| "en" \| "es"` | `"pt"` | Idioma dos textos padrão. |
| `goodbyeMessage` | `string` | depende do `lang` | Mensagem ao voltar sozinho. |
| `pokePhrases` / `dragPhrases` | `string[]` | depende do `lang` | Frases ao ser cutucado / arrastado. |
| `playful` | `boolean` | `true` | `false` tira o pulinho+balão ao clicar nele (só emerge/return ficam). |
| `debug` | `boolean` | `false` | Mostra a borda em uso e o estado atual na tela. |
| `costume` | `"auto" \| "none" \| "party" \| "winter" \| "halloween" \| "valentine" \| "carnival" \| "christmas"` | `"auto"` | Fantasia sazonal; `"auto"` decide pela data (ver tabela abaixo). |
| `birthday` | `string` (`"MM-DD"`) | — | Data em que ele usa chapéu de festa no modo `"auto"`. |
| `rememberSeen` | `boolean` | `true` | Reduz a frequência da espiada em visitas repetidas (via `localStorage`). |
| `storageKey` | `string` | `"default"` | Sufixo das chaves de `localStorage`, pra separar instâncias. |
| `shy` | `boolean` | `false` | Modo "arisco": se o cursor ficar perto demais por tempo demais, ele foge pro poleiro mais longe. |
| `scrollMode` | `"snap" \| "float"` | `"snap"` | Como ele se reacomoda quando o scroll o tira da tela: `"snap"` cai/pula (padrão); `"float"` plana suavemente, sem queda nem giro. |
| `attentionAlert` | `boolean` | `true` | Enquanto a aba está em segundo plano, pisca o título/favicon da página quando ele tem algo a "dizer" (ex: ao decidir voltar sozinho). |
| `maxInstances` | `number` | `24` | Instâncias além desse total continuam clicáveis, mas saem da deambulação "de enfeite" (aceno, espelho, folha, etc.), pra páginas com muitos gatilhos não acumularem timers demais. |
| `species` | `"classic" \| "square"` | `"classic"` | Qual criatura mostrar. Cada uma tem sua própria arte e física de locomoção (ver "Espécies" abaixo); as demais opções (cor, fantasia, humor, fala, som...) continuam valendo pra todas. |
| `onBeforeDestroy` | `() => void` | — | Chamado ANTES de `destroy()` começar a limpar qualquer coisa (antes do primeiro timer/rAF cancelado ou elemento removido). Útil pra quem integra salvar algum estado (ex: `getPosition()`) antes da instância sumir. |
| `reducedFlash` | `boolean` | `false` | Desliga só os efeitos "estroboscópicos" (troca rápida de opacidade/cor — ex.: o glitch do `robot`, o pisca-pisca de título/favicon do `attentionAlert`), sem desligar o resto do movimento normal (andar, pular etc.), diferente de `prefers-reduced-motion`, que desliga o recurso inteiro. |
| `tour` | `Array<{selector: string, message: string}>` | `[]` | Paradas do "tour guiado" (ver `mascot.startTour()` na API). Cada item é um seletor CSS normal da página + a frase a dizer naquela parada; um seletor que não bate com nada é simplesmente pulado. |
| `dragGuide` | `boolean` | `false` | Desliga/liga uma linha de mira pontilhada do ponto onde o arrasto começou até a posição atual do cursor, enquanto ele está sendo arrastado. Some ao soltar. Desligada por padrão. |
| `name` | `string` | — | Nome configurável desta instância. Se definido, digitar esse nome (case-insensitive) em qualquer lugar da página faz ele acenar (ver "Easter egg do nome" abaixo). Sem valor, essa easter egg fica desligada. |
| `throwIntensity` | `number` | `1` | Multiplicador da física de arremesso (arrastar e soltar rápido — ver seção abaixo): escala tanto a gravidade do voo quanto a velocidade mínima de soltura necessária pra ativá-lo. Menor que `1` deixa mais lento/fácil de ativar; maior que `1` deixa mais abrupto/exige um flick mais decidido. Clampado entre `0.25` e `3`; valor inválido é ignorado (cai no padrão). |

## Espécies

| Espécie | Locomoção |
|---|---|
| `classic` | Anda normal, pernas alternando, e pula em arco de um elemento pro outro. |
| `square` | Um bloco sem pernas — a cada trecho de caminhada, sorteia um jeito diferente de se mover: tomba de lado em saltos de 90°, desliza se achatando/esticando (squash-and-stretch), ou avança aos pulinhos. Entre elementos próximos e no mesmo nível, rola até lá em vez de pular pelo ar; só faz o arco aéreo comum quando a lacuna é grande demais pra rolar. Pousando desse arco quando a queda foi ALTA (lacuna grande o bastante), reage com um squash-and-stretch de impacto próprio — achata rápido na horizontal e recupera a forma normal em seguida; um pouso normal/baixo não aciona essa reação. |
| `circle` | Uma bolinha que rola de verdade — gira continuamente, proporcional à distância andada, igual uma roda. Os olhos nunca giram, sempre retos pro observador. Entre elementos próximos e no mesmo nível, rola até lá; quando a lacuna é grande demais pra rolar, pula pelo ar quicando (3 saltos de altura decrescente, como uma bola de verdade) em vez do arco único e suave do clássico. Enquanto rola de verdade, deixa periodicamente uma marquinha sutil e semi-transparente de "pneu" na borda em que está pisando, que some sozinha depois de alguns segundos. |
| `ghost` | Flutua livre pela tela — ignora os elementos-alvo (`landingSelectors`) por completo e vaga por qualquer ponto do viewport visível, sempre com um leve balanço vertical contínuo, nunca andando nem pulando de verdade. Semi-transparente, e a saia ondulada da base balança sozinha o tempo todo, parado ou em movimento. Continua voltando pro gatilho de vez em quando, e ao ser solto depois de arrastado, continua flutuando livre a partir dali. |
| `magnetic` | Cabeça, peito, 2 braços e 2 pernas bem definidos e separados por um vão. Cabeça, peito e braços flutuam sozinhos, fora de sincronia, como se boiassem magneticamente umas nas outras; as pernas são a única parte apoiada no chão, e por isso não flutuam — andam com um passo pendular "humano desengonçado" (giro no quadril, keyframes assimétricos entre esquerda/direita), em vez de alternância simples. Quando há mais de uma instância na página, de vez em quando é atraído por outra (de qualquer espécie) em vez de ir pra um elemento qualquer; ao chegar perto o bastante de outra instância — por atração ou por acaso — "gruda" ali tremendo de leve por alguns segundos antes de soltar e voltar à patrulha normal. Enquanto anda, puxa periodicamente partículas sutis de poeira do ar ao seu redor, que convergem até ele e somem ao serem "absorvidas". |
| `robot` | Passos rígidos e secos: para, dá um passo curto e seco, para de novo — nunca anda suave. Braços acenam igual a qualquer outra espécie. Olhos seguem o cursor e olham por conta própria normalmente, igual a todo mundo. De vez em quando trava num "glitch" visual rápido e momentâneo, puramente estético. Moldura (cabeça/corpo) num tom mais escuro da própria cor principal (não mais uma cor fixa); o resto do corpo continua recolorível normalmente. Se ficar parado por tempo demais (~25s sem andar), uma luzinha no peito começa a piscar bem devagar (fade de ~2.6s por ciclo — nada a ver com o glitch rápido acima), parando assim que volta a andar. |
| `baby-dino` | Filhote de dino de perfil, com cauda fina que balança com atraso (tipo pêndulo) ao andar, e volta a balançar sozinha, devagar, quando parado. Caminha com um pulinho mais pronunciado que o clássico, e cruza qualquer lacuna entre elementos com 2-3 pulinhos pequenos e de altura igual (não um arco único, nem o quique decrescente do `circle`). De vez em quando solta um chilro/rugido fofo, sem motivo aparente — o maxilar articulado (uma "ponte levadiça", com dobradiça fixa no queixo) escancara de verdade nesse momento. Bem mais raro (a cada poucos minutos), também espirra: a cabeça recua de leve e "explode" pra frente rápido, com um som curtinho — puro charme, sem função nenhuma. É "carente": acompanha o cursor de mais perto que as outras espécies, de vez em quando mira a patrulha perto de onde o cursor está, e fica triste se ninguém mexer o mouse por um tempo — volta ao normal sozinho assim que o cursor se move de novo. |
| `slime` | Blob de geleia que anda feito lagarta: a cada trecho, estica o corpo pra frente sem se mover de verdade (fase "reach"), e só depois puxa a posição até alcançar o esticão, encolhendo de volta ao normal (fase "pull") — olhos e boca ficam sempre do mesmo tamanho, só a posição acompanha o mouse normalmente, nunca deformam com o esticão. Entre elementos próximos e no mesmo nível, escorrega sobre a lacuna em vez de pular pelo ar; só faz o arco aéreo comum quando a lacuna é grande demais. Cutucado, se achata bastante num "splat" exagerado antes de voltar à forma normal. De vez em quando, sozinho, pinga uma gotinha que escorrega pela base e some. |
| `cacto` | Saguaro enraizado: anda num "pulinho enraizado" — se agacha no lugar (sem avançar nada) e só então salta pra frente num arco baixo, esticando de volta à forma normal exatamente ao pousar, sempre em pé, nunca se inclina/desliza. Os dois braços assimétricos (um mais alto e fino, outro mais baixo e largo) balançam sozinhos, fora de sincronia, além do aceno genérico de saudação que toda espécie já tem. Lacunas grandes usam o arco aéreo comum, igual o clássico. De vez em quando, sozinho, brota uma florzinha no topo que desabrocha e murcha depois de alguns segundos, e também solta um espinho ocasional que cai e some. |
| `ufo` | Disco voador que flutua livre pela tela — mesma arquitetura do `ghost` (ignora os elementos-alvo por completo, vaga por qualquer ponto do viewport visível com um leve balanço vertical contínuo, continua voltando pro gatilho de vez em quando, e ao ser solto depois de arrastado continua flutuando livre a partir dali). A franja de luzes na base da borda pisca sozinha em rodízio contínuo, tipo pista de pouso. De vez em quando, sozinho, solta um feixe de luz cônico por baixo que some em instantes (tipo abdução, só charme) e também emite um bipe/zumbido sci-fi curto, sem motivo aparente. |
| `fish-in-bubble` | Bolha d'água circular com um peixinho de perfil boiando lá dentro — mesma arquitetura de flutuação livre do `ghost`/`ufo`. O peixe nada sozinho, sempre, mesmo parado: desliza devagar de um lado a outro dentro do espaço livre da bolha, e a cauda balança continuamente feito uma dobradiça (pivô na costura corpo/cauda, nunca no centro do corpo — igual o maxilar do `baby-dino`). O anel da bolha e a água são recoloríveis (a mesma variação mais escura que `robot` já usa pro contorno), mas o peixe mantém sempre sua própria cor, independente da cor escolhida. De vez em quando, sozinho, sobe uma bolhinha de ar que some perto do topo, e também solta um "glub-glub" grave, sem motivo aparente. Cutucado, a bolha inteira "quase estoura" num squash exagerado antes de voltar à forma normal. |

Cada espécie também tem sua própria trilha de fundo, timbre (onda do oscilador) e efeitos sonoros (passo, pulo, pouso, emergir, ser pego) — por exemplo `square` é staccato e grave (onda quadrada), `circle` soa num arpejo maior animado (onda triangular), `ghost` é lento e em tom menor (onda senoidal, sem som de passo/pouso — ele flutua, nunca pisa), `magnetic` zune elétrico (onda dente-de-serra), `robot` bipa em staccato mecânico (onda quadrada rápida), `baby-dino` soa pentatônico e fofo (onda triangular aguda), `slime` soa num glissando líquido e arrastado (onda senoidal), `cacto` soa num xilofone seco e espaçado, bem desértico (onda triangular, percussiva), `ufo` soa num bipe sci-fi agudo sobre um zumbido grave contínuo (onda quadrada, sem som de passo/pouso — ele flutua, nunca pisa) e `fish-in-bubble` soa num arpejo aquático suave e líquido (onda senoidal, sem som de passo/pouso — ela flutua, nunca pisa), com um "glub" grave ocasional por cima. Tudo sintetizado na hora, sem nenhum arquivo de áudio — ver `musicNotes` na tabela de opções pra sobrescrever só a melodia.

Todo o áudio (trilha e efeitos) passa por um único `GainNode` central: `setVolume()` ajusta esse ganho em tempo real, sem recriar a instância, e emergir/esconder faz um fade suave (~350-400ms) nesse mesmo node em vez de ligar/desligar o som na marra. Depois de ficar emergido/visível sem parar por muito tempo (~4 minutos), a trilha de fundo ganha uma variação rítmica bem sutil — um leve desvio de tempo (offbeat) e, de vez em quando, uma notinha extra — como se ele estivesse "craqueado"/relaxado de tanto tempo acordado; some de novo assim que ele é escondido e emerge de novo. E se ele levar uma rajada de 8+ pokes/cliques bem rápidos num intervalo de uns 5 segundos, solta um efeito curto de "batida de coração" (dois tons graves, "dum-dum"), uma reação de cansaço/emoção bem-humorada.

## API

```js
var mascot = PageMascot.init({ trigger: "#minha-foto" });

mascot.emerge();          // força ele a sair
mascot.hide();             // força ele a voltar
mascot.getStats();         // { pokes, drags, emerges, throws, wakes }
mascot.getAffection();      // { score, tier } — ver "Afeto" abaixo (tier: 0-3)
mascot.setMuted(true);      // muda (ou consulta, se omitido) o mudo; persiste
mascot.isMuted();
mascot.setVolume(0.4);      // ajusta o volume (0-1) em tempo real — trilha atual e sons futuros; valor inválido é ignorado
mascot.getVolume();          // volume atual (0-1)
mascot.say("Oi, tudo bem?"); // fala algo específico, sob demanda
mascot.react("happy");       // "happy" | "sad" | "surprised" — reação a um evento externo
mascot.getMood();            // o que ele está fazendo agora (ex. "walking", "hidden")
mascot.setSize(80);          // redimensiona com transição suave, sem recriar a instância
mascot.getPosition();        // { x, y } — posição atual em coordenadas de página
mascot.moveTo(100, 200);     // teletransporta pra lá, sem animação (cancela qualquer animação em andamento)
mascot.startTour();         // inicia o "tour guiado" configurado em options.tour, do primeiro passo em diante
mascot.destroy();           // remove tudo e desfaz o wrapper
```

`PageMascot.init()` retorna `null` se nenhum `trigger` for encontrado.

### Eventos

A instância dispara eventos customizados no elemento gatilho (`bubbles: true`,
então também sobem até `document`):

```js
document.addEventListener("pagemascot:poke", function (e) {
  console.log("cutucado!", e.detail.annoyed);
});
```

Lista: `pagemascot:emerge`, `pagemascot:hide`, `pagemascot:poke` (`detail.annoyed`),
`pagemascot:dragstart`, `pagemascot:dragend`, `pagemascot:sleep`,
`pagemascot:wake`, `pagemascot:startle`, `pagemascot:greet`, `pagemascot:flee`,
`pagemascot:dance`, `pagemascot:peek`, `pagemascot:catch`,
`pagemascot:react` (`detail.emotion`), `pagemascot:thrown`
(`detail.vx`/`detail.vy` — a velocidade inicial, disparado só quando a
velocidade de soltura realmente ativa a física de arremesso, não num
arrasto normal), `pagemascot:scatter` (`detail.impactSpeed` — só a
espécie `magnetic`, no instante em que se desmonta em peças ao bater
forte numa parede) e `pagemascot:reassembled` (só `magnetic`, ao
terminar de remontar as peças).

## Como funciona

- **Espiada**: de tempos em tempos (menos frequente em visitas repetidas), se
  estiver escondido, sobe pela borda de cima do gatilho, olha de um lado pro
  outro, e volta a se esconder.
- **Sair**: ao clicar no gatilho, uma explosão de partículas o lança pra fora e
  ele pousa na borda de um elemento próximo.
- **Andar e pular**: anda em linha reta pela borda de um elemento, em passos
  discretos (estilo sprite de jogo antigo); ao trocar de elemento, pula num
  arco — nunca atravessa o vão andando.
- **Scroll**: se o scroll o deixa fora da tela, ele cai girando (se ficou
  acima) ou pula (se ficou abaixo) até a área visível mais próxima — ou, com
  `scrollMode: "float"`, plana suavemente até lá, sem queda nem giro.
- **Olhos**: seguem o cursor (mouse ou toque) enquanto solto; parado, olha
  sozinho pra onde quiser.
- **Expressões**: a boca muda (feliz/triste/surpreso) conforme o que está
  acontecendo.
- **Clicar nele**: pulinho + balão de fala com uma frase aleatória. Cutucado
  demais rápido demais, ele fica de saco cheio por um tempo (sobrancelhas de
  raiva, boca triste).
- **Arrastar** (mouse ou toque): segue o cursor, mostra sobrancelhas de raiva e
  um balão pedindo pra soltar; ao soltar, pula pro elemento mais próximo de
  onde caiu — a não ser que a soltura tenha sido rápida o bastante pra ativar
  a **física de arremesso**: nesse caso ele é jogado de verdade na direção do
  movimento (gravidade real, deixando um **rastro** visual sutil e decrescente
  atrás de si enquanto voa), ricocheteando nas paredes/teto da área visível
  (perdendo energia a cada batida, com um som de impacto cujo volume já
  reflete a força real da colisão e cujo **timbre varia por espécie** — seco
  e quadrado em `square`/`robot`, "boing" elástico em `circle`, etéreo e grave
  em `ghost`, zap sci-fi em `ufo`, "glub" aquático em `fish-in-bubble`) até
  cair no chão e se arrastar um pouco,
  parando tonto (💫, balão, volta a andar sozinho pouco depois) ou, se a
  pancada foi forte o bastante, desmaiado (apaga por mais tempo antes de
  acordar). A pose de tontura/desmaio também tem uma variação própria pra
  `square` (achata num squash-and-stretch, sem "lado" certo pra tombar),
  `circle` (rola descontrolado de lado, depois fica deitada/achatada) e
  `ghost` (nunca tomba de verdade — afunda balançando e fica ainda mais
  translúcida); as demais espécies usam a pose genérica (giro simples do
  tronco). O "peso" do voo também varia um pouco por espécie — `robot`
  (metálico) cai mais rápido e ricocheteia menos (perde mais energia por
  batida) que a média, `cacto` (tronco denso) cai um pouco mais rápido
  também, mas nada tão extremo quanto o robô, enquanto
  `square`/`circle`/`baby-dino`/`slime` (mais leves) caem um pouco mais
  devagar — e combina (multiplicando) com a opção `throwIntensity`, que
  ajusta a intensidade geral dessa física pra toda a instância. `ghost`,
  `ufo` e `fish-in-bubble` ficam de fora desse "peso" por completo: flutuam
  livres, então na física de arremesso só desaceleram no ar por resistência
  até parar, ricocheteando nas bordas da área visível sem nunca tocar o chão
  nem desmaiar de verdade — no máximo ficam tontas/assustadas. A espécie `magnetic`
  tem sua própria física nesse cenário: se bater forte o bastante numa
  parede em pleno arremesso, se desmonta em pedaços (evento
  `pagemascot:scatter`), cada um caindo e quicando por conta própria até
  assentar, tremer de leve (com uma amplitude proporcional ao `size`
  configurado, pra continuar visível tanto numa instância pequena quanto
  numa grande) e só então se remontar sozinho (`pagemascot:reassembled`).
- **Sustos**: de vez em quando, se algo fora dele for clicado na página, ele
  se assusta.
- **Arisco** (opção `shy`): se o cursor ficar perto demais por tempo demais,
  ele foge pro poleiro mais distante que achar, reclamando no balão.
- **Dorme**: depois de muito tempo sem nenhuma interação, fecha os olhos e
  pausa; acorda ao primeiro movimento do mouse ou clique.
- **Espelho**: ocasionalmente, por alguns segundos, o corpo todo acompanha
  sutilmente o mouse.
- **Medo de altura**: de vez em quando, ele anda até a ponta de onde está
  parado, se inclina pra frente e olha lá embaixo, depois volta ao normal e
  comenta a altura num balão de fala.
- **Volta voluntária**: de vez em quando, se o gatilho estiver visível, ele
  decide sozinho voltar — pula até lá, acena, mostra uma mensagem de
  despedida e desce (estilo cano do Mário) por trás do gatilho.
- **Saudações contextuais**: às vezes, ao sair, cumprimenta conforme a hora do
  dia, ou comenta se ficou muito tempo fora.
- **Fantasia sazonal**: no modo `"auto"`, veste uma fantasia de acordo com a
  data (prioridade de cima pra baixo, a primeira que bater vence):

  | Fantasia | Quando (modo `"auto"`) |
  |---|---|
  | `party` (chapéu de festa) | na data de `birthday`, se configurado |
  | `carnival` (máscara + confete) | sexta-feira de Carnaval até quarta-feira de cinzas (a janela muda todo ano — ver abaixo) |
  | `halloween` (chapéu de bruxa) | 25 a 31 de outubro |
  | `valentine` (coração) | 10 a 14 de fevereiro |
  | `christmas` (laço + sininho) | 1 a 25 de dezembro |
  | `winter` (gorro de papai noel) | 26 de dezembro a 5 de janeiro |

  Qualquer uma pode ser forçada o ano todo passando `costume` diretamente
  (`"party"`, `"carnival"`, `"halloween"`, `"valentine"`, `"christmas"`,
  `"winter"` ou `"none"` pra desligar).

  Duas decisões de design por trás dessa tabela:
  - **Carnaval é uma fantasia própria, não um sub-modo de `party`**: o
    desenho (máscara sobre o rosto + confete caindo) é visualmente bem
    diferente do cone+pompom de aniversário, então mereceu seu próprio
    valor de `costume` e sua própria classe CSS, em vez de uma variação
    escondida dentro de `"party"`. Como o Carnaval não cai numa data fixa
    (depende da Páscoa daquele ano), a janela é calculada a cada ano via
    **Computus** (algoritmo de Meeus/Jones/Butcher, em
    `src/core/appearance.js`): Terça-feira de Carnaval é sempre 47 dias
    antes da Páscoa, e a janela usada aqui vai da sexta-feira de Carnaval
    (4 dias antes dessa terça) até a quarta-feira de cinzas (1 dia
    depois) — 6 dias corridos, recalculados todo ano.
  - **Natal é uma fantasia própria, distinta do `winter` genérico**: o
    gorro de papai noel de `winter` continua cobrindo o resto do
    inverno/fim de ano, mas 1-25 de dezembro agora veste `christmas`
    (laço vermelho + sininho pendurado) em vez do gorro — uma janela mais
    estreita e com prioridade mais alta, só nesses dias; o `winter`
    genérico volta a valer de 26 de dezembro a 5 de janeiro.

  **Chapéu com desenho por espécie, não só posição**: pra espécies com
  silhueta bem diferente do humanoide `classic`, o MESMO chapéu de um
  evento também muda de forma (não só de lugar) — `circle` (bolinha) usa
  uma faixa curva "deitada" em vez do cone reto de pé (que destoaria de
  uma silhueta redonda) no `party`; `ghost` usa uma versão mais solta e
  arredondada do gorro de `winter`, flutuando com um balanço próprio em
  vez de ficar preso rígido numa cabeça que ele nem tem de verdade.
- **Múltiplas instâncias**: bichinhos de âncoras diferentes na mesma página se
  notam quando ficam perto um do outro e trocam um cumprimento.
- **Clicar no gatilho de novo**: ele larga o que estiver fazendo, é "sugado"
  de volta girando, e desaparece por trás do gatilho.
- **Áudio**: música e efeitos (incluindo passinhos ao andar) são sintetizados
  na hora, sem nenhum arquivo de terceiros; o mudo persiste entre visitas.
- **Chama atenção com a aba em segundo plano** (opção `attentionAlert`,
  ligada por padrão): se ele tem algo a "dizer" (por exemplo ao decidir
  voltar sozinho) e a aba não está em foco, pisca o título e o favicon da
  página até alguém voltar a vê-la.
- **Easter egg**: digite o Konami Code (↑ ↑ ↓ ↓ ← → ← → B A) em qualquer
  lugar da página — todo bichinho que estiver andando por aí para tudo e
  dança.
- Respeita `prefers-reduced-motion: reduce` (desativa o recurso inteiro) e
  pausa sozinho — inclusive os timers de deambulação, não só a animação —
  quando a aba sai de foco.
- **Acessibilidade**: respeita `prefers-contrast: more` (borda do balão de
  fala mais grossa/escura, fundo em preto-e-branco puro, e um contorno bem
  definido ao redor do corpo todo, pra se destacar melhor do fundo da
  página); o elemento raiz ganha um `aria-label` dinâmico pra leitor de
  tela, que muda conforme o que ele está fazendo (ex. "Mascote andando",
  "Mascote dormindo", "Mascote falando: ...", "Mascote sendo arrastado pelo
  usuário"), nos mesmos 3 idiomas dos textos padrão; e a opção
  `reducedFlash` desliga só os efeitos de pisca-pisca rápido (glitch do
  `robot`, pisca-pisca de atenção da aba), sem desligar o resto do
  movimento, pra quem é sensível a luz piscando mas não precisa do
  `prefers-reduced-motion` completo.
- **Tropeços e near-miss**: de vez em quando tropeça sozinho (charme), e dá
  um sobressalto rápido se o cursor passar perto sem chegar a assustá-lo de
  verdade (isso é o `shy`, separado).
- **Pisca os olhos** periodicamente, boceja um instante antes de dormir, e
  ronca baixinho (com uma bolha de sonho ocasional) enquanto descansa.
- **Lugar favorito**: evita repetir o último elemento visitado e, de vez em
  quando, prefere de propósito o elemento que mais visitou até agora.
- Anda mais devagar/pesado quanto maior o `size` configurado.
- **"Lendo"**: se parar perto de um elemento com bastante texto, às vezes a
  pausa normal vira uma "leitura" mais longa, com os olhos varrendo de um
  lado a outro.
- **Elemento desabilitado**: se pousar em algo com `disabled`/`aria-disabled`,
  reconhece que ali não dá pra interagir (tropeça, confuso).
- **Robustez a mudanças no DOM**: se o conteúdo do próprio gatilho mudar,
  reage com curiosidade; se o elemento onde está pisando for removido, se
  espanta e escolhe outro; se o próprio gatilho for removido da página, ele
  não fica órfão — se desmonta sozinho.
- **Foco do teclado**: navegando com Tab, ele acompanha o elemento focado.
- **Formulários**: comemora perto de um `submit`, fica preocupado quando a
  validação nativa reprova um campo (`invalid`).
- **Erros da página em debug**: com `debug: true`, um erro de
  JavaScript na página o deixa preocupado por um instante; uma
  requisição de rede que falha (`fetch()` com status de erro ou
  rejeitando, ou um `XMLHttpRequest` terminando em erro/timeout/status
  de erro) tem a mesma reação, com uma frase específica no balão
  ("Ixi, uma requisição falhou."). A interceptação de `fetch`/`XHR` é
  transparente (nunca altera nem suprime a chamada original) e só é
  instalada quando alguma instância usa `debug: true` — fora disso,
  nada muda no comportamento de rede da página.
- **Tour guiado** (`mascot.startTour()`, com a opção `tour`): visita em
  sequência os elementos configurados, falando a mensagem de cada
  parada antes de seguir pra próxima; um seletor que não existe na
  página é pulado sem travar o tour.
- **Conquistas**: desbloqueia e persiste em `localStorage` (mesmo
  prefixo de `storageKey`) pequenas conquistas pela forma como é usado
  — ver lista completa logo abaixo. Ao desbloquear uma pela primeira
  vez, mostra um popup dourado discreto (acima do balão de fala) com o
  nome da conquista.
- **Sincronização entre abas** (`BroadcastChannel`, quando o navegador
  suporta): se a mesma página estiver aberta em mais de uma aba com o
  mesmo `storageKey`, desbloquear uma conquista numa aba marca como
  desbloqueada nas outras também (sem repetir o popup se ambas
  alcançarem a conquista quase ao mesmo tempo). Sem suporte a
  `BroadcastChannel` (navegadores antigos), a sincronização
  simplesmente não acontece — nada quebra.
- **Hora do dia**: se a sessão atravessar de manhã pra tarde (etc.) ele
  comenta de novo, além da saudação do momento em que saiu; perto do fim de
  uma página comprida, comenta que "quase chegou" (uma vez por visita).
- **Primeira visita**: se nunca tiver sido visto antes nesta página (ou
  `storageKey`), uma saudação de apresentação mais longa, em vez da saudação
  padrão.
- **Aniversário** (opção `birthday`): além do chapéu de festa, uma saudação
  especial só desse dia.
- **Arrasta-e-solta de arquivo**: sai do caminho se perceber um `dragover`
  rolando perto dele.
- **Folha caidinha**: de vez em quando uma folha cai por perto — se ele
  continuar parado bem embaixo quando ela chega ao chão, ele a "pega".
- **Tesouro escondido**: marque qualquer elemento da página com o atributo
  `data-pm-treasure` — se ele pousar ali durante a locomoção normal
  (reaproveita a mesma detecção de "em que elemento estou pisando agora"
  usada pelo resto da deambulação), "acha" um acessório visual temporário
  (uma coroinha) por cerca de 13 segundos, com uma fala comemorando o
  achado. Pousar de novo no mesmo elemento (ou em outro marcado) antes do
  tempo acabar só estende a duração, sem repetir a fala.
- **Tema e hora do sistema**: os olhos mudam de cor conforme
  `prefers-color-scheme` (claro/escuro) e viram "olhos de coruja" de
  madrugada — independente da fantasia sazonal, que é por data.
- **Clicar e segurar** (em vez de clicar rápido) é carinho, não cutucada —
  reação diferente da cutucada normal.
- **"Toca aqui"**: clicar nele logo depois de ele comemorar algo
  (`react("happy")` ou a dança) vira um high five em vez da cutucada normal.
- **Modo foto**: clicar nele duas vezes rápido congela a pose com um flash,
  em vez do pulinho de cutucada.
- **Confete** na dança do Konami Code e em `react("happy")`.
- **Em grupo**: com vários bichinhos por perto, a saudação entre eles muda
  (mais animada com 3+ ao mesmo tempo), um às vezes vai atrás de quem acabou
  de cumprimentar, e na dança do Konami Code um deles "chama" primeiro — os
  outros entram logo depois — além de tentarem não se sobrepor exatamente no
  mesmo ponto da borda.
- **Tom secundário**: as pernas usam um tom derivado automaticamente da cor
  principal (`color`), em vez de tudo de uma cor só.
- **Balão com escolha**: além de só texto, o balão de fala pode mostrar duas
  opções (ex. "sim"/"não") e chamar um retorno conforme a escolhida — hoje
  usado pelo sistema de afeto (ver "Afeto" abaixo), com o mesmo estilo visual
  do balão normal (cantos retos, mesmas cores).
- **Reage a texto selecionado**: se você seleciona um trecho razoável de
  texto na página (15+ caracteres, pra não disparar num clique acidental),
  ele comenta algo genérico e bem-humorado sobre "ler" — nunca sobre o que
  foi selecionado de verdade; só o COMPRIMENTO da seleção é olhado, o texto
  em si nunca é lido/guardado/mostrado em lugar nenhum. Só reage quando a
  seleção "se acomoda" (pára de mudar por meio segundo), não a cada pixel
  arrastado durante uma seleção longa.
- **Reage a copiar**: um `Ctrl+C`/"Copiar" na página rende um comentário
  curto e genérico — mesmo cuidado do item acima: o conteúdo copiado nunca é
  lido nem aparece em nenhuma fala/log/evento, só o evento `copy` em si é
  observado.
- **Easter egg do nome** (opção `name`): se configurado, digitar esse nome
  em qualquer lugar da página (case-insensitive) faz ele acenar — mesma
  ideia arquitetural do Konami Code (buffer dos últimos caracteres digitados
  comparado contra o alvo), só que por instância, já que cada mascote pode
  ter um nome diferente.
- **Pega-pega decorativo**: com mais de uma instância na mesma página,
  quando duas (de qualquer espécie) passam muito perto uma da outra
  enquanto as duas estão mesmo andando (não só "disponíveis pra andar"),
  trocam uma rápida reação de susto/riso e seguem o caminho normal — sem
  mudar trajetória nem velocidade de nenhuma das duas, só um momento
  decorativo de instante.

## Conquistas

Persistidas em `localStorage` sob `page-mascot:achievements:<storageKey>`
(mesma convenção de `storageKey` usada por `rememberSeen`/`setMuted`), e
sincronizadas entre abas da mesma origem via `BroadcastChannel` (ver
"Sincronização entre abas" acima). Lista implementada:

| Conquista | Como desbloquear |
|---|---|
| Arremessador (`thrown10`) | Arremessar o bichinho de verdade (física de arremesso — arrastar e soltar rápido) 10 vezes. |
| Cutucador Profissional (`poked50`) | Cutucar (clicar rápido nele) o bichinho 50 vezes. |
| Sono Interrompido (`wake5`) | Deixar o bichinho dormir e acordá-lo (mexendo o mouse/clicando) 5 vezes. |

## Afeto

Um contador numérico de afeto/amizade, persistido em `localStorage` sob
`page-mascot:affection:<storageKey>` (mesma convenção de chave das
Conquistas acima), que sobe aos poucos com interações positivas e nunca com
uma cutucada que irrita (ver "saco cheio" em "Como funciona"). Critério
exato de pontuação:

| Interação | Pontos |
|---|---|
| Cutucada comum que NÃO irrita (clique rápido normal) | +1 |
| Carinho (clicar e **segurar** sem arrastar, em vez de clicar rápido) | +2 |
| "Toca aqui"/high-five (cutucar logo depois de uma comemoração, em vez da cutucada comum — as duas não se somam) | +3 |
| Ficar emergido/acordado sem parar por tempo demais (mesmos ~4 minutos que já disparam a variação rítmica "craqueado" da trilha — no máximo uma vez por sessão) | +5 |

A pontuação acumulada define o patamar atual, cada um com frases exclusivas
que às vezes substituem a cutucada padrão no balão:

| Patamar | Pontuação mínima | Frases exclusivas |
|---|---|---|
| (nenhum ainda) | 0 | — (frases de cutucada padrão) |
| Conhecidos | 15 | `affectionPoke1` |
| Amigos | 40 | `affectionPoke2` |
| Melhores amigos | 80 | `affectionPoke3` |

Ao alcançar um novo patamar pela primeira vez, uma fala no balão anuncia a
mudança. Ao alcançar "melhores amigos" pela primeira vez, alguns segundos
depois ele pergunta, no balão com dois botões ("sim"/"não" — ver "Balão com
escolha" acima): "Quer que eu fique por mais tempo da próxima vez?".
Respondendo "sim", ele passa a decidir voltar sozinho pra casa com bem
menos frequência e bem menos chance (a checagem periódica de "ele quer
voltar?" fica mais espaçada e menos provável) — um ajuste de comportamento
de verdade, não só uma frase diferente; "não" só confirma que ele continua
do jeito que estava. A pergunta só é feita uma vez (fica marcada mesmo que
a pontuação suba e desça por algum motivo).

## Demo

**[Ver funcionando](https://caiofalcaosilva.github.io/page-mascot/demo/)**
(GitHub Pages) — inclui um painel ao vivo pra trocar cor, fantasia, idioma
etc. sem editar código.

Ou localmente: abra `demo/index.html` num servidor local (por exemplo
`npx live-server`).

## Testes

```
npm test
```

Suíte em `test/`, usando só o runner nativo do Node (`node:test` +
`node:assert`) — nenhuma dependência nova, nem de dev. Cobre as funções
puras de física/matemática usadas na locomoção e no arremesso (`clamp`,
`lerp`, `shadeColor`, `jumpArcHeight` em `src/core/mascot.js`; a
locomoção por espécie em `src/core/species-movement.js`; `gridNotes` em
`src/species/grid-notes.js`; `tierForScore`/`AFFECTION_TIERS` do sistema de
afeto em `src/core/affection.js`), além de um teste de regressão do build
que roda `node build.js` numa cópia isolada e confere que o
`page-mascot.js` commitado bate exatamente com o que `src/` geraria
(e que passa em `node --check`). Não cobre o DOM real de verdade (ex.
`PageMascot.init()` criando/destruindo um mascote na página) — isso
continua validado manualmente via `demo/index.html`, como sempre.

## Build e releases

```
npm run build       # gera page-mascot.js a partir de src/
npm run build:min   # minifica page-mascot.js em page-mascot.min.js (terser)
npm run build:all   # os dois acima
```

`terser` é dependência só de build (`devDependencies`) — o arquivo gerado
continua sem nenhuma dependência em runtime, igual o não-minificado.
`page-mascot.min.js` não fica commitado no repositório (está no
`.gitignore`): ele só existe como anexo de cada
[Release](https://github.com/caiofalcaosilva/page-mascot/releases),
gerado automaticamente por `.github/workflows/release.yml` sempre que uma
tag `vX.Y.Z` é enviada ao GitHub (`git tag vX.Y.Z && git push --tags`) — o
workflow roda os testes, builda e publica a Release com
`page-mascot.js`/`.min.js`/`.esm.js`/`.css`/`.d.ts` anexados, prontos pra
serem usados via URL (ver "Instalação" acima).

## Licença

MIT — veja [LICENSE](LICENSE).
