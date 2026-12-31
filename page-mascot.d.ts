export type PageMascotLang = "pt" | "en" | "es";
export type PageMascotCostume =
  | "auto"
  | "none"
  | "party"
  | "winter"
  | "halloween"
  | "valentine"
  | "carnival"
  | "christmas";
export type PageMascotScrollMode = "snap" | "float";
export type PageMascotSpecies = "classic" | "square" | "circle" | "ghost" | "magnetic" | "robot" | "baby-dino" | "slime" | "cacto" | "ufo" | "fish-in-bubble";

export interface PageMascotOptions {
  /** Seletor CSS, Element, ou uma lista dos dois — o(s) gatilho(s). Obrigatório. */
  trigger: string | Element | Array<string | Element>;
  /** Tamanho em pixels do lado do sprite. Padrão: 44. */
  size?: number;
  /** Cor do corpo. Padrão: "#f15b45". */
  color?: string;
  /** Cor dos olhos/sobrancelhas/boca. Padrão: "#0e0d0d". */
  eyeColor?: string;
  /** Fundo do balão de fala. Padrão: "#1a1a1a". */
  bubbleBg?: string;
  /** Cor do texto do balão de fala. Padrão: "#f2f2f2". */
  bubbleFg?: string;
  /** Seletor CSS dos elementos cujas bordas servem de poleiro. Padrão: "a, button, [data-pm-landing]". */
  landingSelectors?: string;
  /** Liga/desliga todo o áudio. Padrão: true. */
  sound?: boolean;
  /** Liga/desliga só a música de fundo. Padrão: true. */
  music?: boolean;
  /** Volume geral, 0 a 1. Padrão: 1. */
  volume?: number;
  /** Notas (Hz) da música de fundo, tocadas em sequência e repetidas. */
  musicNotes?: number[];
  /** Idioma dos textos padrão (frases, saudações). Padrão: "pt". */
  lang?: PageMascotLang;
  /** Mensagem mostrada quando ele volta sozinho. */
  goodbyeMessage?: string;
  /** Frases ao ser cutucado/clicado. Sobrescreve o padrão do idioma inteiro. */
  pokePhrases?: string[];
  /** Frases mostradas enquanto é arrastado. Sobrescreve o padrão do idioma inteiro. */
  dragPhrases?: string[];
  /** false desliga a reação de pulinho+balão ao ser clicado (só emerge/return). Padrão: true. */
  playful?: boolean;
  /** Mostra um overlay com a borda em uso e o estado atual. Padrão: false. */
  debug?: boolean;
  /** Fantasia sazonal. "auto" decide pela data; "none" desliga. Padrão: "auto". */
  costume?: PageMascotCostume;
  /** Data (MM-DD) em que ele usa um chapéu de festa no modo "auto". */
  birthday?: string;
  /** Reduz a frequência da espiada em visitas repetidas (via localStorage). Padrão: true. */
  rememberSeen?: boolean;
  /** Sufixo usado nas chaves de localStorage, pra separar instâncias/páginas diferentes. Padrão: "default". */
  storageKey?: string;
  /** Modo "arisco": foge se o cursor ficar perto demais por tempo demais. Padrão: false. */
  shy?: boolean;
  /** Como ele se reacomoda quando o scroll o tira da tela: "snap" (cai/pula, padrão) ou "float" (plana suavemente). Padrão: "snap". */
  scrollMode?: PageMascotScrollMode;
  /** Pisca título/favicon da aba quando ele tem algo a "dizer" e a aba está em segundo plano. Padrão: true. */
  attentionAlert?: boolean;
  /** Instâncias além desse total ficam disponíveis (clicáveis) mas saem da deambulação de enfeite (aceno, espelho, etc.). Padrão: 24. */
  maxInstances?: number;
  /** Qual criatura mostrar — cada uma com sua própria arte e física de locomoção. Padrão: "classic". */
  species?: PageMascotSpecies;
  /** Chamado ANTES de destroy() começar a limpar qualquer coisa (antes do primeiro cancelAnimationFrame/clearTimeout/remoção de elemento) — útil para salvar estado antes da instância sumir. */
  onBeforeDestroy?: () => void;
  /** Desliga só os efeitos "estroboscópicos" (troca rápida de opacidade/cor, ex.: glitch do robot, pisca-pisca de atenção da aba), diferente de prefers-reduced-motion, que desliga o recurso inteiro. Padrão: false. */
  reducedFlash?: boolean;
  /** Paradas do "tour guiado" (ver startTour() na instância). Cada item é um seletor CSS + a mensagem dita naquela parada; seletores que não existem na página são pulados. Padrão: []. */
  tour?: PageMascotTourStep[];
  /** Desenha uma linha pontilhada do ponto onde o arrasto começou até a posição atual do cursor, enquanto ele está sendo arrastado. Some ao soltar. Padrão: false (desligada). */
  dragGuide?: boolean;
  /** Nome configurável desta instância. Se definido, digitar esse nome (case-insensitive) em qualquer lugar da página faz ele acenar. Sem valor, o easter egg fica desligado. */
  name?: string;
  /** Multiplicador da física de arremesso (gravidade do voo e velocidade mínima de soltura pra ativá-lo). Menor que 1 deixa mais lento/fácil de ativar; maior que 1, mais abrupto/sensível. Clampado entre 0.25 e 3; valor inválido é ignorado. Padrão: 1. */
  throwIntensity?: number;
}

export interface PageMascotTourStep {
  /** Seletor CSS do elemento onde ele para nesta etapa. Se não existir na página, a etapa é pulada. */
  selector: string;
  /** Mensagem mostrada no balão de fala ao chegar nesta etapa. */
  message: string;
}

export interface PageMascotStats {
  pokes: number;
  drags: number;
  emerges: number;
  /** Quantas vezes a física de arremesso de verdade foi ativada (arrastar e soltar rápido). */
  throws: number;
  /** Quantas vezes ele dormiu (soneca por inatividade) e foi acordado. */
  wakes: number;
}

export interface PageMascotPosition {
  x: number;
  y: number;
}

/** Patamar de afeto/amizade: 0 = ainda sem patamar, 1 = "conhecidos", 2 = "amigos", 3 = "melhores amigos". */
export type PageMascotAffectionTier = 0 | 1 | 2 | 3;

export interface PageMascotAffection {
  /** Pontuação acumulada (persistida em localStorage). Ver README para o critério exato de pontuação. */
  score: number;
  /** Patamar atual, derivado da pontuação. */
  tier: PageMascotAffectionTier;
}

/** detail de "pagemascot:poke". */
export interface PageMascotPokeEventDetail {
  annoyed: boolean;
}

/** detail de "pagemascot:react". */
export interface PageMascotReactEventDetail {
  emotion: string;
}

/** detail de "pagemascot:thrown" — disparado no instante em que a velocidade de soltura ativa de verdade a física de arremesso (acima do limiar; abaixo disso é só um arrasto normal, sem este evento). */
export interface PageMascotThrownEventDetail {
  /** Velocidade horizontal inicial do arremesso, em px/s. */
  vx: number;
  /** Velocidade vertical inicial do arremesso, em px/s. */
  vy: number;
}

/** detail de "pagemascot:scatter" — só a espécie "magnetic" dispara, ao bater forte numa parede em pleno arremesso e se desmontar em peças. */
export interface PageMascotScatterEventDetail {
  /** Velocidade do impacto que causou o desmonte, em px/s. */
  impactSpeed: number;
}

/** detail de "pagemascot:reassembled" — só a espécie "magnetic" dispara, ao terminar de remontar as peças depois de um "scatter". */
export interface PageMascotReassembledEventDetail {}

export interface PageMascotInstance {
  /** Força ele a sair, como se tivesse clicado no gatilho. */
  emerge(): void;
  /** Força ele a voltar. */
  hide(): void;
  /** Remove tudo (timers, listeners, DOM) e desfaz o wrapper em volta do(s) gatilho(s). */
  destroy(): void;
  /** Contadores desde que a instância foi criada. */
  getStats(): PageMascotStats;
  /** Pontuação e patamar atuais do sistema de afeto/amizade. */
  getAffection(): PageMascotAffection;
  /** Muda (ou consulta, se omitido) o mudo; persiste via localStorage. Retorna o novo estado. */
  setMuted(muted?: boolean): boolean;
  isMuted(): boolean;
  /** Ajusta o volume (0-1) em tempo real — trilha atual e sons futuros. Valor inválido é ignorado; fora de [0,1] é limitado (clamp). Retorna o volume atual. */
  setVolume(volume: number): number;
  /** Volume atual (0-1). */
  getVolume(): number;
  /** Mostra um texto específico num balão de fala, sob demanda. */
  say(text: string, autoHideMs?: number): void;
  /** Aciona uma reação a partir de um evento externo (ex.: "pedido confirmado" → "happy"). */
  react(emotion: "happy" | "sad" | "surprised"): void;
  /** O que ele está fazendo agora (mesmos valores dos estados internos, ex. "walking", "hidden"). */
  getMood(): string;
  /** Redimensiona com uma transição suave, sem recriar a instância. */
  setSize(px: number): void;
  /** Posição ATUAL do mascote em coordenadas de página (o mesmo sistema usado internamente), refletida em tempo real. */
  getPosition(): PageMascotPosition;
  /** Posiciona o mascote imediatamente (sem animação) nas coordenadas de página dadas. Cancela qualquer animação em andamento (pulo/arremesso/retorno) antes de mover. */
  moveTo(x: number, y: number): void;
  /** Inicia (ou reinicia, do passo 0) o tour guiado configurado em options.tour. Sem nenhum passo configurado, não faz nada. */
  startTour(): void;
}

export interface PageMascotStatic {
  init(options: PageMascotOptions): PageMascotInstance | null;
}

declare const PageMascot: PageMascotStatic;
export default PageMascot;

declare global {
  interface Window {
    PageMascot: PageMascotStatic;
  }

  interface WindowEventMap {
    "pagemascot:emerge": CustomEvent<{}>;
    "pagemascot:hide": CustomEvent<{}>;
    "pagemascot:poke": CustomEvent<PageMascotPokeEventDetail>;
    "pagemascot:dragstart": CustomEvent<{}>;
    "pagemascot:dragend": CustomEvent<{}>;
    "pagemascot:sleep": CustomEvent<{}>;
    "pagemascot:wake": CustomEvent<{}>;
    "pagemascot:startle": CustomEvent<{}>;
    "pagemascot:greet": CustomEvent<{}>;
    "pagemascot:flee": CustomEvent<{}>;
    "pagemascot:dance": CustomEvent<{}>;
    "pagemascot:peek": CustomEvent<{}>;
    "pagemascot:catch": CustomEvent<{}>;
    "pagemascot:react": CustomEvent<PageMascotReactEventDetail>;
    "pagemascot:thrown": CustomEvent<PageMascotThrownEventDetail>;
    "pagemascot:scatter": CustomEvent<PageMascotScatterEventDetail>;
    "pagemascot:reassembled": CustomEvent<PageMascotReassembledEventDetail>;
  }
}
