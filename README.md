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

Ou, com um bundler, via ES module:

```js
import "page-mascot/page-mascot.css";
import PageMascot from "page-mascot/page-mascot.esm.js";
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
| `musicNotes` | `number[]` | riff padrão | Notas (Hz) da música de fundo. |
| `lang` | `"pt" \| "en" \| "es"` | `"pt"` | Idioma dos textos padrão. |
| `goodbyeMessage` | `string` | depende do `lang` | Mensagem ao voltar sozinho. |
| `pokePhrases` / `dragPhrases` | `string[]` | depende do `lang` | Frases ao ser cutucado / arrastado. |
| `playful` | `boolean` | `true` | `false` tira o pulinho+balão ao clicar nele (só emerge/return ficam). |
| `debug` | `boolean` | `false` | Mostra a borda em uso e o estado atual na tela. |
| `costume` | `"auto" \| "none" \| "party" \| "winter"` | `"auto"` | Fantasia sazonal; `"auto"` decide pela data. |
| `birthday` | `string` (`"MM-DD"`) | — | Data em que ele usa chapéu de festa no modo `"auto"`. |
| `rememberSeen` | `boolean` | `true` | Reduz a frequência da espiada em visitas repetidas (via `localStorage`). |
| `storageKey` | `string` | `"default"` | Sufixo das chaves de `localStorage`, pra separar instâncias. |

## API

```js
var mascot = PageMascot.init({ trigger: "#minha-foto" });

mascot.emerge();          // força ele a sair
mascot.hide();             // força ele a voltar
mascot.getStats();         // { pokes, drags, emerges }
mascot.setMuted(true);      // muda (ou consulta, se omitido) o mudo; persiste
mascot.isMuted();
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
`pagemascot:wake`, `pagemascot:startle`, `pagemascot:greet`.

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
  acima) ou pula (se ficou abaixo) até a área visível mais próxima.
- **Olhos**: seguem o cursor (mouse ou toque) enquanto solto; parado, olha
  sozinho pra onde quiser.
- **Expressões**: a boca muda (feliz/triste/surpreso) conforme o que está
  acontecendo.
- **Clicar nele**: pulinho + balão de fala com uma frase aleatória. Cutucado
  demais rápido demais, ele fica de saco cheio por um tempo (sobrancelhas de
  raiva, boca triste).
- **Arrastar** (mouse ou toque): segue o cursor, mostra sobrancelhas de raiva e
  um balão pedindo pra soltar; ao soltar, pula pro elemento mais próximo de
  onde caiu.
- **Sustos**: de vez em quando, se algo fora dele for clicado na página, ele
  se assusta.
- **Dorme**: depois de muito tempo sem nenhuma interação, fecha os olhos e
  pausa; acorda ao primeiro movimento do mouse ou clique.
- **Espelho**: ocasionalmente, por alguns segundos, o corpo todo acompanha
  sutilmente o mouse.
- **Volta voluntária**: de vez em quando, se o gatilho estiver visível, ele
  decide sozinho voltar — pula até lá, acena, mostra uma mensagem de
  despedida e desce (estilo cano do Mário) por trás do gatilho.
- **Saudações contextuais**: às vezes, ao sair, cumprimenta conforme a hora do
  dia, ou comenta se ficou muito tempo fora.
- **Fantasia sazonal**: no modo `"auto"`, veste um gorro de inverno perto do
  fim/início de ano, ou um chapéu de festa na data de `birthday`.
- **Múltiplas instâncias**: bichinhos de âncoras diferentes na mesma página se
  notam quando ficam perto um do outro e trocam um cumprimento.
- **Clicar no gatilho de novo**: ele larga o que estiver fazendo, é "sugado"
  de volta girando, e desaparece por trás do gatilho.
- **Áudio**: música e efeitos (incluindo passinhos ao andar) são sintetizados
  na hora, sem nenhum arquivo de terceiros; o mudo persiste entre visitas.
- Respeita `prefers-reduced-motion: reduce` (desativa o recurso inteiro) e
  pausa sozinho quando a aba sai de foco.

## Demo

Abra `demo/index.html` num servidor local (por exemplo `npx live-server`) para
ver um exemplo funcionando.

## Licença

MIT — veja [LICENSE](LICENSE).
