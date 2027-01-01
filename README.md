# page-mascot

Um bichinho pixelado que mora atrás de um elemento qualquer da sua página —
uma foto, uma logo, um botão — espia de vez em quando e, se clicado, sai pra
passear pelas bordas dos elementos da página até decidir voltar sozinho ou ser
chamado de volta.

Zero dependências, sem build step, sem nenhum asset de imagem ou áudio externo
(o som é sintetizado na hora via Web Audio API). Funciona com mouse e toque.

## Começo rápido

Cole isto em qualquer página — sem baixar nenhum arquivo:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/caiofalcaosilva/page-mascot@latest/page-mascot.css">
<script src="https://cdn.jsdelivr.net/gh/caiofalcaosilva/page-mascot@latest/page-mascot.min.js" defer></script>

<div class="mascot-ghost-fff000-96"></div>
```

Pronto: um fantasma (`ghost`) amarelo (`fff000`) de 96px já aparece atrás
dessa `<div>`, espiando e saindo pra passear quando clicado. O formato da
classe é `mascot-<espécie>-<corHex6>-<tamanho>` — troque qualquer parte (veja
a lista de espécies [mais abaixo](#espécies)); todas são opcionais e
independentes, então `mascot-robot`, `mascot-slime-ff00ff` e
`mascot-cacto-120` também funcionam sozinhos. A cor sempre tem 6 dígitos hex
(nunca a forma curta `f00`) — é assim que a biblioteca sabe diferenciar "isso
é cor" de "isso é tamanho" nessa posição.

Quer mais de um por classe (como no exemplo, que já é o jeito mais simples),
ou prefere controlar por JavaScript, ou instalar os arquivos no seu próprio
projeto em vez de carregar direto do GitHub? Veja as opções completas
abaixo.

## Instalação

A forma mais simples é carregar direto do GitHub via jsDelivr, sem baixar
nada (como no exemplo acima) — o `@latest` sempre aponta pra versão mais
nova, sem precisar trocar nada manualmente:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/caiofalcaosilva/page-mascot@latest/page-mascot.css">
<script src="https://cdn.jsdelivr.net/gh/caiofalcaosilva/page-mascot@latest/page-mascot.min.js" defer></script>
```

Pra travar numa versão específica em vez da mais recente, troque `@latest`
por uma tag (ex.: `@v1.2.1` — veja as disponíveis em
[Releases](https://github.com/caiofalcaosilva/page-mascot/releases)):

```html
<script src="https://cdn.jsdelivr.net/gh/caiofalcaosilva/page-mascot@v1.2.1/page-mascot.min.js" defer></script>
```

Ou, pra manter os arquivos no seu próprio projeto em vez de depender de um
CDN, copie `page-mascot.css` e `page-mascot.js` (ou `page-mascot.min.js`,
ambos já vêm prontos no repositório) e carregue os dois localmente:

```html
<link rel="stylesheet" href="page-mascot.css">
<script src="page-mascot.js" defer></script>
```

Tipos TypeScript (`page-mascot.d.ts`) também são anexados a cada Release.
Hooks prontos para **React** e **Vue 3.3+** (`integrations/vue.js` usa
`toValue()`, adicionado nessa versão) (`integrations/react.jsx`,
`integrations/vue.js`) estão no repositório — clone ou copie esses dois
arquivos pro seu projeto (eles não são anexados à Release, só o resto).
Em ambos, mudar as `options` depois da montagem recria a instância
(destroy+init, perde afeição/estatísticas acumuladas) — no Vue, só
se `options` for passado como `ref`/`computed`/getter reativo (um
objeto comum, como sempre, nunca muda e nunca recria nada).

## Uso

Depois de carregado (seção acima), marque o elemento que vai controlar o
bichinho (clicar nele faz o bichinho sair; clicar de novo o chama de volta).
Três jeitos, do mais simples ao mais flexível:

### 1. Uma classe só (visto no "Começo rápido")

```html
<div class="mascot-ghost-fff000-96"></div>
```

Funciona mesmo com outras classes no elemento
(`class="col-4 mascot-slime-ff00ff-120 rounded"`) e com os nomes de espécie
que já têm hífen (`mascot-baby-dino-96`, `mascot-fish-in-bubble`).

### 2. Atributo `data-page-mascot`, com mais opções em JSON

```html
<div id="meu-avatar" data-page-mascot></div>
```

```html
<div id="meu-avatar" data-page-mascot='{"color":"#4287f5","species":"robot"}'></div>
```

Use esse jeito quando quiser configurar uma opção que a classe não cobre (ver
a tabela completa em "Opções" abaixo) sem escrever nenhum JavaScript.

### 3. Com JavaScript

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
| `species` | `"classic" \| "square" \| "circle" \| "ghost" \| "magnetic" \| "robot" \| "baby-dino" \| "slime" \| "cacto" \| "ufo" \| "fish-in-bubble"` | `"classic"` | Qual criatura mostrar. Cada uma tem sua própria arte e física de locomoção (ver "Espécies" abaixo); as demais opções (cor, fantasia, humor, fala, som...) continuam valendo pra todas. |
| `onBeforeDestroy` | `() => void` | — | Chamado ANTES de `destroy()` começar a limpar qualquer coisa (antes do primeiro timer/rAF cancelado ou elemento removido). Útil pra quem integra salvar algum estado (ex: `getPosition()`) antes da instância sumir. |
| `reducedFlash` | `boolean` | `false` | Desliga só os efeitos "estroboscópicos" (troca rápida de opacidade/cor — ex.: o glitch do `robot`, o pisca-pisca de título/favicon do `attentionAlert`), sem desligar o resto do movimento normal (andar, pular etc.), diferente de `prefers-reduced-motion`, que desliga o recurso inteiro. |
| `tour` | `Array<{selector: string, message: string}>` | `[]` | Paradas do "tour guiado" (ver `mascot.startTour()` na API). Cada item é um seletor CSS normal da página + a frase a dizer naquela parada; um seletor que não bate com nada é simplesmente pulado. |
| `dragGuide` | `boolean` | `false` | Desliga/liga uma linha de mira pontilhada do ponto onde o arrasto começou até a posição atual do cursor, enquanto ele está sendo arrastado. Some ao soltar. Desligada por padrão. |
| `name` | `string` | — | Nome configurável desta instância. Se definido, digitar esse nome (case-insensitive) em qualquer lugar da página faz ele acenar (ver "Easter eggs" em "Como funciona" abaixo). Sem valor, essa easter egg fica desligada. |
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
| `fish-in-bubble` | Bolha d'água circular com um peixinho de perfil boiando lá dentro — mesma arquitetura de flutuação livre do `ghost`/`ufo`. O peixe nada sozinho, sempre, mesmo parado: desliza devagar de um lado a outro dentro do espaço livre da bolha, e a cauda balança continuamente feito uma dobradiça (pivô na costura corpo/cauda, nunca no centro do corpo — igual o maxilar do `baby-dino`). O anel da bolha e a água são sempre azuis, numa cor própria fixa, independente da cor escolhida; é o peixe que é recolorível, igual o corpo de qualquer outra espécie. De vez em quando, sozinho, sobe uma bolhinha de ar que some perto do topo, e também solta um "glub-glub" grave, sem motivo aparente. Cutucado, a bolha inteira "quase estoura" num squash exagerado antes de voltar à forma normal. |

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

- **Ciclo básico**: espia de tempos em tempos atrás do gatilho (menos em
  visitas repetidas); ao clicar, sai e anda pelas bordas dos elementos
  marcados (`landingSelectors`/`data-pm-landing`), pulando em arco entre
  eles — nunca atravessa o vão andando. Clicar de novo o chama de volta. Se
  o scroll o deixa fora da tela, ele mesmo volta sozinho (cai/pula, ou
  plana suavemente com `scrollMode: "float"`). De vez em quando decide
  voltar sozinho também, sem precisar de clique.
- **Reações**: olhos seguem o cursor; expressão muda (feliz/triste/surpreso)
  conforme o que acontece; pulinho + balão ao ser cutucado (cutucar rápido
  demais o deixa de "saco cheio" por um tempo); clicar e **segurar** é
  carinho, não cutucada; duplo clique rápido vira "modo foto"; cutucar logo
  depois dele comemorar vira um high five.
- **Arrastar e arremessar**: arrasta com o cursor/dedo; soltar rápido o
  bastante ativa uma **física de arremesso** de verdade (gravidade, rastro
  visual, ricochete nas bordas da tela com som de impacto, timbre diferente
  por espécie) até cair tonto ou desmaiado — ajustável pela opção
  `throwIntensity`. Cada espécie reage de um jeito: `ghost`/`ufo`/
  `fish-in-bubble` flutuam e nunca tocam o chão; `magnetic` pode se
  desmontar em peças e remontar sozinho (eventos `pagemascot:scatter`/
  `pagemascot:reassembled`, ver "Eventos" acima).
- **Fantasia sazonal** (`costume: "auto"`): troca de visual sozinho
  conforme a data (prioridade de cima pra baixo):

  | Fantasia | Quando (modo `"auto"`) |
  |---|---|
  | `party` (chapéu de festa) | na data de `birthday`, se configurado |
  | `carnival` (máscara + confete) | sexta-feira de Carnaval até quarta-feira de cinzas (janela calculada todo ano) |
  | `halloween` (chapéu de bruxa) | 25 a 31 de outubro |
  | `valentine` (coração) | 10 a 14 de fevereiro |
  | `christmas` (laço + sininho) | 1 a 25 de dezembro |
  | `winter` (gorro de papai noel) | 26 de dezembro a 5 de janeiro |

  Qualquer uma pode ser forçada o ano todo passando `costume` diretamente
  (ou `"none"` pra desligar). O mesmo chapéu também muda de forma conforme
  a silhueta da espécie, não só de lugar.
- **Som**: música e efeitos (incluindo passos) sintetizados na hora, sem
  nenhum arquivo externo, com trilha e timbre próprios por espécie; o mudo
  persiste entre visitas.
- **Acessibilidade**: respeita `prefers-reduced-motion` (desativa o recurso
  inteiro) e `prefers-contrast` (visual de alto contraste); `aria-label`
  dinâmico pro leitor de tela; a opção `reducedFlash` desliga só os efeitos
  de pisca-pisca (glitch do `robot`, alerta de aba) sem desligar o resto do
  movimento.
- **Múltiplas instâncias**: bichinhos se cumprimentam quando ficam perto um
  do outro; `magnetic` pode ser atraído por outra instância.
- **Tour guiado, conquistas e afeto**: `mascot.startTour()` visita os
  pontos configurados em `tour`, falando uma frase em cada parada;
  desbloqueia conquistas e acumula "afeto" pela forma como é usado (ver
  seções abaixo), sincronizado entre abas abertas da mesma página.
- **Easter eggs**: o Konami Code (↑ ↑ ↓ ↓ ← → ← → B A) faz todo bichinho da
  página parar e dançar; a opção `name` faz ele acenar quando alguém digita
  esse nome em qualquer lugar da página.
- **Reage ao resto da página**: comemora um `submit`, preocupa-se com erro
  de validação (`invalid`) ou de rede/JS (em `debug: true`); marque um
  elemento com `data-pm-treasure` pra ele "achar um tesouro" ao pousar ali;
  comenta genericamente ao notar texto selecionado ou copiado (sem nunca
  ler o conteúdo de verdade); acompanha o foco do teclado (Tab); se o
  próprio gatilho for removido do DOM, se desmonta sozinho em vez de ficar
  órfão.
- E dezenas de outras variações de personalidade (cochilos, tropeços, medo
  de altura, lugar favorito, saudação por hora do dia, reconhecer um
  elemento desabilitado, etc.) que aparecem naturalmente com o uso.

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
`page-mascot.min.js` fica commitado no repositório (junto do `.js`
não-minificado), pra poder ser servido via jsDelivr direto do código do
GitHub (ver "Instalação" acima) com o `Content-Type` correto — assets
anexados a uma Release do GitHub são sempre servidos como
`application/octet-stream`, o que impede navegadores de aplicá-los via
`<link>`/`<script>`.

Ao publicar uma nova versão: suba o número em `package.json`, rode
`npm run build:all` e commite os arquivos gerados junto da mudança. Depois,
`git tag vX.Y.Z && git push --tags` dispara `.github/workflows/release.yml`,
que roda os testes, builda de novo e publica uma Release no GitHub com
`page-mascot.js`/`.min.js`/`.esm.js`/`.css`/`.d.ts` anexados — útil pra quem
prefere baixar os arquivos manualmente em vez de usar o CDN.

## Licença

MIT — veja [LICENSE](LICENSE).
