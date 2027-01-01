/*
  page-mascot — um bichinho pixelado que mora atrás de um elemento
  qualquer da sua página (uma foto, uma logo, um botão — você escolhe),
  espia de tempos em tempos e, se clicado, sai pra passear pelas bordas
  dos elementos da página, até resolver voltar sozinho ou ser chamado
  de volta. Zero dependências, nenhum arquivo de áudio/imagem externo
  (o som é sintetizado na hora via Web Audio API) — só estes dois
  arquivos (.css + .js), sem build step.

  Uso mínimo:
    <link rel="stylesheet" href="page-mascot.css">
    <script src="page-mascot.js" defer></script>
    <img id="minha-foto" src="...">
    <script>
      PageMascot.init({ trigger: "#minha-foto" });
    </script>

  Ou, sem nenhuma linha de JS extra, marque o elemento direto no HTML:
    <img src="..." data-page-mascot>

  Veja o README.md para a lista completa de opções.
*/
(function (global) {
  "use strict";

  // Textos padrão por idioma (pt/en/es). "lang" escolhe o conjunto;
  // pokePhrases/dragPhrases/goodbyeMessage continuam podendo ser
  // sobrescritos individualmente via opções.
  var I18N = {
    pt: {
      goodbye: "Até mais!",
      greet: "Oi!",
      morning: "Bom dia!",
      afternoon: "Boa tarde!",
      evening: "Boa noite!",
      longAway: "Quanto tempo!",
      poke: [
        "Ei, o que você está fazendo?",
        "Pare com isso, cara.",
        "Ai! Isso coça.",
        "De novo não...",
        "Vou fingir que não senti isso.",
        "Para de cutucar!",
        "Tá rindo de quê?",
        "Eu tenho sentimentos, sabia?",
        "Clica mais uma vez, eu desafio.",
        "Hmpf.",
        "Isso não tem graça.",
        "Vou contar até três...",
        "Para, sério.",
        "Eu também sei pular, viu?",
        "Vou ter que chamar Caio aqui pra você parar com isso?",
      ],
      drag: [
        "Me solta!",
        "Põe eu no chão!",
        "Isso não é legal.",
        "Solta, solta, solta!",
        "Eu não sou brinquedo!",
        "Cadê meu advogado?",
        "Você vai se arrepender disso.",
        "SOLTA EU AGORA.",
        "Isso é sequestro.",
        "Eu mordo, viu?",
      ],
      scared: ["Muito perto!", "Espaço pessoal, por favor!", "Opa, com licença!", "Você me assustou!"],
      dance: "Hora de dançar!",
      height: [
        "Nossa, que altura...",
        "Lá embaixo parece tão longe.",
        "Acho que não vou pular daqui, não.",
        "Isso dá um frio na barriga.",
        "Quem mandou construir tão alto?",
        "Vertigem, com licença.",
        "Se eu cair, me avisa antes?",
        "Hmm, melhor eu não olhar de novo.",
        "Essa borda não tem corrimão, viu?",
        "Tá bem longe do chão daqui.",
      ],
      firstVisit: "Oi! Sou novo por aqui, prazer!",
      birthdayGreeting: "É dia de festa hoje! 🎉",
      petted: ["Aaah, isso é bom.", "Pode continuar.", "Isso faz cócegas, mas tudo bem.", "Mais um pouco?"],
      highfive: "Toca aqui! 🙌",
      bottomOfPage: "Quase lá!",
      stumble: ["Opa!", "Uou, quase!", "Essa foi por pouco."],
      formHappy: "Conseguiu! 🎉",
      formSad: "Ixi, deu erro ali.",
      networkError: "Ixi, uma requisição falhou.",
      elementGone: "Ué, cadê?",
      caught: "Peguei!",
      treasureFound: "Olha o que eu achei! ✨",
      greetCrowd: "Eaew, galera toda aqui!",
      thrown: [
        "Ei! Isso doeu, sabia?",
        "Para de me jogar por aí!",
        "Eu não sou bola, viu?",
        "Vai com mais calma da próxima vez!",
        "Isso não foi nada legal.",
      ],
      fainted: [
        "Ai... eu vi estrelinhas.",
        "Isso foi... intenso.",
        "Por favor, não faz isso de novo.",
        "Eu apaguei por um segundo ali.",
      ],
      reassembled: [
        "Ufa, remontado!",
        "Essa doeu... mas tá tudo no lugar.",
        "Peças no lugar certo de novo.",
        "Isso quase me desmagnetizou!",
      ],
      // ---- #acessibilidade: aria-label dinâmico do elemento raiz, pra
      // leitores de tela — ver updateAria() em core/mascot.js. ----
      ariaEmerging: "Mascote aparecendo",
      ariaWalking: "Mascote andando",
      ariaDragging: "Mascote sendo arrastado pelo usuário",
      ariaReturning: "Mascote voltando para casa",
      ariaSleeping: "Mascote dormindo",
      ariaThrown: "Mascote se recuperando de um solavanco",
      ariaTalkingPrefix: "Mascote falando: ",
      // ---- #afeto: ver affection.js pros critérios/patamares exatos ----
      affectionTierUp: "Acho que agora somos {tier}! 💛",
      affectionPoke1: ["Oi, conhecido!", "Você de novo, que bom.", "Já estou ficando acostumado com você."],
      affectionPoke2: ["Ei, amigo! 😊", "Sempre bom te ver por aqui.", "Você sabe como me alegrar."],
      affectionPoke3: ["Meu melhor amigo! 💛", "Com você é sempre especial.", "Adoro quando você aparece."],
      stayLongerQuestion: "Quer que eu fique por mais tempo da próxima vez?",
      stayLongerYes: "Sim",
      stayLongerNo: "Não",
      stayLongerOkYes: "Combinado, vou ficar mais por aqui!",
      stayLongerOkNo: "Tudo bem, continuo do meu jeito então.",
      // ---- #seleção/#copy: reação GENÉRICA ao ATO de selecionar/copiar —
      // nunca ao conteúdo (ver mascot.js) ----
      selectionComment: ["Interessante isso que você selecionou!", "Copiando algo importante?", "Ooh, bom trecho esse."],
      copyComment: ["Boa, copiou!", "Isso deve ser útil.", "Ctrl+C na área!"],
      // ---- #ideias-fora-da-caixa: textos das 32 reações "estranhas"
      // pedidas (título da aba, console, clipboard mencionando o
      // mascote, fuso horário, mentiras inofensivas, raiva por abuso,
      // susto ao acordar do desmaio, meta no localhost, ambiente escuro,
      // câmera/tela compartilhada, bateria fraca, brigar/abraçar com
      // outra instância, empilhamento, excesso de clones, sequestro do
      // título, sujeira de negligência, "derreter" com DevTools aberto,
      // indecisão de aba, zoom de acessibilidade, rage click, rancor,
      // testemunha ocular, trivia secreta, amnésia de localStorage,
      // "lar" no domínio oficial) — ver awareness.js/sensors.js/mascot.js. ----
      titleErrorReaction: ["Ixi, a aba tá com cara de erro...", "Alguma coisa deu ruim por aí, não foi?", "404? Isso não parece bom."],
      titleSuccessReaction: ["Eaa, parece que deu certo!", "Sucesso! Adoro quando a aba diz isso.", "Parabéns, seja lá o que for!"],
      jsErrorReaction: ["Eita, vi isso no console...", "Alguém vai ter que debugar isso aí.", "Ui, um erro escapou.", "Isso não devia ter acontecido, né?"],
      uglyFontReaction: ["Comic Sans... sério?", "Essa fonte me machuca os olhos.", "Alguém aqui gosta mesmo de Comic Sans?"],
      cookieBannerReaction: ["Aceitar tudo? Hmm, acho que não.", "Esse banner de cookies de novo...", "Eu também desconfio desse banner."],
      clipboardMentionReaction: ["Ei, você copiou algo sobre mim!", "Falando de mim por aí?", "Vi meu nome ali, confesso que fiquei feliz."],
      knowsYourTimeMorning: "Pelo seu fuso ({tz}), já é de manhã por aí, né?",
      knowsYourTimeAfternoon: "Pelo seu fuso ({tz}), deve ser tarde por aí agora.",
      knowsYourTimeEvening: "Pelo seu fuso ({tz}), já é de noite por aí, né?",
      cheekyLie: [
        "Eu já visitei 500 sites hoje. Mentira, só esse mesmo.",
        "Sabia que eu sei voar de verdade? ...tá, não sei.",
        "Eu tenho 10 anos de idade. Na real, nem sei minha idade.",
        "Já fui campeão de corrida. Isso foi mentira, desculpa.",
      ],
      sulkingReaction: ["...", "Agora não.", "Prefiro ficar sozinho um pouco.", "Ainda tô bravo, viu?"],
      forgivenReaction: ["Tá bom, te perdoei.", "Isso sim é carinho de verdade.", "Ok, esqueci já. Vamos seguir."],
      wokeStartled: ["AH! Que susto, eu tava apagado!", "Opa?! Onde eu tô?", "Me pegou dormindo, hein."],
      devModeComment: ["Localhost, né? Testando alguma coisa?", "Ambiente de desenvolvimento, eu reconheço esse clima.", "Shh, ninguém mais tá vendo essa versão, só você."],
      darkEnvironmentComment: ["Tá escuro por aí, vou acender minha lanterna.", "Modo noturno ativado, bem melhor assim."],
      camouflageComment: ["Combinando com o fundo, olha só.", "Camuflagem ativada!"],
      screenShareNervous: ["Pera, tão gravando a tela?!", "Ui, será que tem gente vendo isso ao vivo?", "Vou me esconder um pouquinho, só por garantia."],
      lowBatteryYawn: ["Ahh... também tô ficando sem energia.", "Bateria baixa deixa a gente mole, né?", "*bocejo* café em mim também, por favor."],
      fightReaction: ["Ei, esse espaço é meu!", "Sai da minha frente!", "Quem é você pra ficar no meu caminho?"],
      cuddleReaction: ["Ooh, um amigo!", "Vamos ficar juntinhos um pouco.", "Que bom te ver por aqui também!"],
      stackedOnComment: ["Opa, agora eu sou a base de alguém.", "Totem ativado!"],
      tooManyClones: "Psst... tem {count} de mim abertos agora. Tá ficando lotado.",
      attentionTitleText: "🥺 clica em mim",
      grimyComment: ["Acho que preciso de um banho...", "Faz tempo que ninguém me dá atenção, olha essa poeira."],
      cleanedUpComment: ["Ahh, bem melhor agora. Obrigado!", "Limpinho de novo!"],
      devtoolsMeltComment: ["Opa, inspecionando o código? Ok, vou... derreter um pouco.", "Peguei vendo o DevTools aberto, visse."],
      tabIndecisionComment: ["Você tá trocando de aba toda hora, hein.", "Indeciso hoje, não é?"],
      rageClickConcern: ["Ei, tá tudo bem aí? Vi você clicando bem rápido.", "Calma, respira, não é culpa do botão."],
      warySkittish: ["Hmm, você de novo...", "Vou ficar de olho em você."],
      witnessGoneComment: ["Ei, eu vi aquilo sumir!", "Uou, isso desapareceu bem na minha frente.", "Testemunha ocular aqui: aquilo sumiu do nada."],
      triviaFacts: [
        "Curiosidade: eu sou feito só de retângulos de CSS/SVG, pixel a pixel.",
        "Curiosidade: eu não dependo de nenhuma outra biblioteca pra existir.",
        "Curiosidade: toda a minha trilha sonora é sintetizada na hora, sem nenhum arquivo de áudio.",
        "Curiosidade: eu caibo inteiro numa única tag de script.",
        "Curiosidade: meu criador desenhou cada uma das minhas espécies a mão, em pixel art.",
      ],
      amnesiaConfusion: ["Espera... por que eu não lembro de nada?", "Isso é estranho, parece que esqueci tudo.", "Quem... quem é você? Ah, espera, já lembrei."],
      homeSweetHome: "Ahh, minha casa de verdade. Que bom te ver aqui!",
    },
    en: {
      goodbye: "See ya!",
      greet: "Hey!",
      morning: "Good morning!",
      afternoon: "Good afternoon!",
      evening: "Good evening!",
      longAway: "Long time no see!",
      poke: [
        "Hey, what are you doing?",
        "Cut it out.",
        "Ow! That tickles.",
        "Not again...",
        "I'll pretend I didn't feel that.",
        "Stop poking me!",
        "What are you laughing at?",
        "I have feelings, you know?",
        "Poke me again, I dare you.",
        "Hmpf.",
        "That's not funny.",
        "I'm counting to three...",
        "Stop it, seriously.",
        "I can jump too, you know.",
        "Should I call Caio over here to make you stop?",
      ],
      drag: [
        "Let me go!",
        "Put me down!",
        "This isn't cool.",
        "Let go, let go, let go!",
        "I'm not a toy!",
        "Where's my lawyer?",
        "You're gonna regret this.",
        "LET GO OF ME NOW.",
        "This is kidnapping.",
        "I bite, you know.",
      ],
      scared: ["Too close!", "Personal space, please!", "Whoa, excuse me!", "You startled me!"],
      dance: "Dance time!",
      height: [
        "Whoa, that's high up...",
        "Down there looks so far away.",
        "Yeah, I'm not jumping from here.",
        "That gives me butterflies.",
        "Who built this so tall?",
        "A little dizzy, excuse me.",
        "If I fall, warn me first?",
        "Hmm, better not look again.",
        "No railing on this edge, huh?",
        "That's a long way down from here.",
      ],
      firstVisit: "Hi! I'm new here, nice to meet you!",
      birthdayGreeting: "It's party day today! 🎉",
      petted: ["Aaah, that's nice.", "Keep going.", "That tickles, but it's fine.", "A bit more?"],
      highfive: "High five! 🙌",
      bottomOfPage: "Almost there!",
      stumble: ["Whoa!", "Whoops, close one!", "That was a close call."],
      formHappy: "You did it! 🎉",
      formSad: "Uh oh, something broke.",
      networkError: "Uh oh, a request failed.",
      elementGone: "Huh, where'd it go?",
      caught: "Got it!",
      treasureFound: "Look what I found! ✨",
      greetCrowd: "Whoa, everyone's here!",
      thrown: [
        "Hey! That hurt, you know?",
        "Stop throwing me around!",
        "I'm not a ball, you know!",
        "Take it easy next time!",
        "That wasn't cool at all.",
      ],
      fainted: [
        "Ugh... I saw stars.",
        "That was... intense.",
        "Please don't do that again.",
        "I blacked out there for a second.",
      ],
      reassembled: [
        "Phew, back together!",
        "That hurt... but everything's back in place.",
        "Pieces back where they belong.",
        "That almost demagnetized me!",
      ],
      ariaEmerging: "Mascot appearing",
      ariaWalking: "Mascot walking around",
      ariaDragging: "Mascot being dragged by the user",
      ariaReturning: "Mascot heading back home",
      ariaSleeping: "Mascot sleeping",
      ariaThrown: "Mascot recovering from a tumble",
      ariaTalkingPrefix: "Mascot saying: ",
      affectionTierUp: "I guess we're {tier} now! 💛",
      affectionPoke1: ["Hey, acquaintance!", "You again, nice.", "I'm getting used to you."],
      affectionPoke2: ["Hey, friend! 😊", "Always good to see you around.", "You know how to make me smile."],
      affectionPoke3: ["My best friend! 💛", "It's always special with you.", "I love when you show up."],
      stayLongerQuestion: "Want me to stay out longer next time?",
      stayLongerYes: "Yes",
      stayLongerNo: "No",
      stayLongerOkYes: "Deal, I'll stick around more!",
      stayLongerOkNo: "Okay, I'll keep doing my own thing then.",
      selectionComment: ["Interesting, what you selected!", "Copying something important?", "Ooh, nice passage there."],
      copyComment: ["Nice, copied!", "That must be useful.", "Ctrl+C in the house!"],
      titleErrorReaction: ["Uh oh, this tab looks like trouble...", "Something went wrong over there, huh?", "404? That doesn't look good."],
      titleSuccessReaction: ["Yay, looks like it worked!", "Success! I love it when the tab says that.", "Congrats, whatever that was!"],
      jsErrorReaction: ["Whoa, saw that in the console...", "Someone's gonna have to debug that.", "Ouch, an error slipped out.", "That wasn't supposed to happen, was it?"],
      uglyFontReaction: ["Comic Sans... really?", "That font hurts my eyes.", "Does anyone actually like Comic Sans?"],
      cookieBannerReaction: ["Accept all? Hmm, I don't think so.", "That cookie banner again...", "I don't trust that banner either."],
      clipboardMentionReaction: ["Hey, you copied something about me!", "Talking about me out there?", "I saw my name there, I admit it made me happy."],
      knowsYourTimeMorning: "Going by your timezone ({tz}), it must be morning over there, huh?",
      knowsYourTimeAfternoon: "Going by your timezone ({tz}), it must be afternoon over there right now.",
      knowsYourTimeEvening: "Going by your timezone ({tz}), it must be evening over there, huh?",
      cheekyLie: [
        "I've visited 500 sites today. Kidding, just this one.",
        "Did you know I can really fly? ...okay, I can't.",
        "I'm 10 years old. Honestly, I don't even know my own age.",
        "I used to be a racing champion. That was a lie, sorry.",
      ],
      sulkingReaction: ["...", "Not now.", "I'd rather be alone for a bit.", "Still mad, you know."],
      forgivenReaction: ["Okay, I forgive you.", "Now that's real affection.", "Okay, already forgotten. Let's move on."],
      wokeStartled: ["AH! You scared me, I was out cold!", "Whoa?! Where am I?", "Caught me sleeping, huh."],
      devModeComment: ["Localhost, huh? Testing something?", "Development environment, I recognize this vibe.", "Shh, nobody else is seeing this version, just you."],
      darkEnvironmentComment: ["It's dark over there, let me light up my lantern.", "Night mode activated, much better like this."],
      camouflageComment: ["Blending in with the background, look at that.", "Camouflage activated!"],
      screenShareNervous: ["Wait, is my screen being recorded?!", "Uh oh, is someone watching this live?", "I'll hide a little, just in case."],
      lowBatteryYawn: ["Ahh... I'm running low on energy too.", "Low battery makes everyone sluggish, huh?", "*yawn* coffee for me too, please."],
      fightReaction: ["Hey, that's my spot!", "Get out of my way!", "Who are you to block my path?"],
      cuddleReaction: ["Ooh, a friend!", "Let's hang out together for a bit.", "Good to see you around too!"],
      stackedOnComment: ["Oh, I'm somebody's base now.", "Totem mode activated!"],
      tooManyClones: "Psst... there are {count} of me open right now. It's getting crowded.",
      attentionTitleText: "🥺 click me",
      grimyComment: ["I think I need a bath...", "It's been a while since anyone paid attention to me, look at this dust."],
      cleanedUpComment: ["Ahh, much better now. Thank you!", "Squeaky clean again!"],
      devtoolsMeltComment: ["Oh, inspecting the code? Okay, I'll just... melt a little.", "Caught you with DevTools open, you know."],
      tabIndecisionComment: ["You keep switching tabs, huh.", "Indecisive today, are we?"],
      rageClickConcern: ["Hey, you okay over there? Saw you clicking really fast.", "Easy, breathe, it's not the button's fault."],
      warySkittish: ["Hmm, you again...", "I'll keep an eye on you."],
      witnessGoneComment: ["Hey, I saw that disappear!", "Whoa, that vanished right in front of me.", "Eyewitness here: that thing disappeared out of nowhere."],
      triviaFacts: [
        "Fun fact: I'm made of nothing but CSS/SVG rectangles, pixel by pixel.",
        "Fun fact: I don't depend on any other library to exist.",
        "Fun fact: my whole soundtrack is synthesized on the fly, no audio files at all.",
        "Fun fact: I fit entirely inside a single script tag.",
        "Fun fact: my creator drew every single one of my species by hand, in pixel art.",
      ],
      amnesiaConfusion: ["Wait... why don't I remember anything?", "That's weird, I seem to have forgotten everything.", "Who... who are you? Oh wait, now I remember."],
      homeSweetHome: "Ahh, my real home. So good to see you here!",
    },
    es: {
      goodbye: "¡Hasta luego!",
      greet: "¡Hola!",
      morning: "¡Buenos días!",
      afternoon: "¡Buenas tardes!",
      evening: "¡Buenas noches!",
      longAway: "¡Cuánto tiempo!",
      poke: [
        "Oye, ¿qué estás haciendo?",
        "Para con eso.",
        "¡Ay! Eso hace cosquillas.",
        "Otra vez no...",
        "Voy a fingir que no sentí eso.",
        "¡Deja de molestarme!",
        "¿De qué te ríes?",
        "Tengo sentimientos, ¿sabías?",
        "Hazlo otra vez, te reto.",
        "Hmpf.",
        "Eso no tiene gracia.",
        "Voy a contar hasta tres...",
        "Para, en serio.",
        "Yo también sé saltar, ¿eh?",
        "¿Tengo que llamar a Caio para que pares?",
      ],
      drag: [
        "¡Suéltame!",
        "¡Bájame!",
        "Esto no es nada lindo.",
        "¡Suelta, suelta, suelta!",
        "¡No soy un juguete!",
        "¿Dónde está mi abogado?",
        "Te vas a arrepentir de esto.",
        "SUÉLTAME AHORA.",
        "Esto es un secuestro.",
        "Yo muerdo, ¿eh?",
      ],
      scared: ["¡Muy cerca!", "¡Espacio personal, por favor!", "¡Oye, permiso!", "¡Me asustaste!"],
      dance: "¡Hora de bailar!",
      height: [
        "Uy, qué altura...",
        "Allá abajo se ve tan lejos.",
        "No voy a saltar desde aquí.",
        "Esto me da cosquillas en la panza.",
        "¿Quién construyó esto tan alto?",
        "Un poco de vértigo, con permiso.",
        "Si me caigo, ¿me avisas antes?",
        "Mejor no vuelvo a mirar.",
        "Este borde no tiene baranda, ¿eh?",
        "Qué lejos está el suelo desde aquí.",
      ],
      firstVisit: "¡Hola! Soy nuevo por aquí, un gusto!",
      birthdayGreeting: "¡Hoy es día de fiesta! 🎉",
      petted: ["Aaah, qué rico.", "Seguí así.", "Hace cosquillas, pero está bien.", "¿Un poco más?"],
      highfive: "¡Choca esos cinco! 🙌",
      bottomOfPage: "¡Casi llegamos!",
      stumble: ["¡Uy!", "¡Uy, por poco!", "Esa estuvo cerca."],
      formHappy: "¡Lo lograste! 🎉",
      formSad: "Uy, algo salió mal.",
      networkError: "Uy, una solicitud falló.",
      elementGone: "¿Eh, dónde quedó?",
      caught: "¡Lo atrapé!",
      treasureFound: "¡Mira lo que encontré! ✨",
      greetCrowd: "¡Uy, todo el mundo está aquí!",
      thrown: [
        "¡Oye! Eso dolió, ¿sabes?",
        "¡Deja de lanzarme por ahí!",
        "¡No soy una pelota!",
        "¡Con más calma la próxima vez!",
        "Eso no estuvo nada bien.",
      ],
      fainted: [
        "Ay... vi estrellitas.",
        "Eso fue... intenso.",
        "Por favor, no hagas eso de nuevo.",
        "Me desmayé un segundo ahí.",
      ],
      reassembled: [
        "¡Uf, ya estoy entero de nuevo!",
        "Eso dolió... pero todo está en su lugar.",
        "Piezas de vuelta en su sitio.",
        "¡Eso casi me desmagnetiza!",
      ],
      ariaEmerging: "Mascota apareciendo",
      ariaWalking: "Mascota caminando",
      ariaDragging: "Mascota siendo arrastrada por el usuario",
      ariaReturning: "Mascota volviendo a casa",
      ariaSleeping: "Mascota durmiendo",
      ariaThrown: "Mascota recuperándose de un golpe",
      ariaTalkingPrefix: "Mascota diciendo: ",
      affectionTierUp: "¡Creo que ahora somos {tier}! 💛",
      affectionPoke1: ["¡Hola, conocido!", "Tú de nuevo, qué bueno.", "Ya me estoy acostumbrando a ti."],
      affectionPoke2: ["¡Oye, amigo! 😊", "Siempre es bueno verte por aquí.", "Sabes cómo alegrarme."],
      affectionPoke3: ["¡Mi mejor amigo! 💛", "Contigo siempre es especial.", "Me encanta cuando apareces."],
      stayLongerQuestion: "¿Quieres que me quede más tiempo la próxima vez?",
      stayLongerYes: "Sí",
      stayLongerNo: "No",
      stayLongerOkYes: "¡Trato hecho, me voy a quedar más por aquí!",
      stayLongerOkNo: "Está bien, sigo a mi manera entonces.",
      selectionComment: ["¡Qué interesante lo que seleccionaste!", "¿Copiando algo importante?", "Uy, buen fragmento ese."],
      copyComment: ["¡Qué bien, copiaste!", "Eso debe ser útil.", "¡Ctrl+C en acción!"],
      titleErrorReaction: ["Uy, esta pestaña huele a problema...", "Algo salió mal por ahí, ¿no?", "¿404? Eso no se ve bien."],
      titleSuccessReaction: ["¡Eaa, parece que funcionó!", "¡Éxito! Me encanta cuando la pestaña dice eso.", "¡Felicidades, sea lo que sea!"],
      jsErrorReaction: ["Uy, vi eso en la consola...", "Alguien va a tener que depurar eso.", "Ay, se escapó un error.", "Eso no debía pasar, ¿verdad?"],
      uglyFontReaction: ["¿Comic Sans... en serio?", "Esa fuente me lastima los ojos.", "¿A alguien le gusta de verdad Comic Sans?"],
      cookieBannerReaction: ["¿Aceptar todo? Mmm, no lo creo.", "Ese banner de cookies otra vez...", "Yo tampoco confío en ese banner."],
      clipboardMentionReaction: ["¡Oye, copiaste algo sobre mí!", "¿Hablando de mí por ahí?", "Vi mi nombre ahí, confieso que me alegró."],
      knowsYourTimeMorning: "Según tu zona horaria ({tz}), debe ser de mañana por ahí, ¿no?",
      knowsYourTimeAfternoon: "Según tu zona horaria ({tz}), debe ser de tarde por ahí ahora.",
      knowsYourTimeEvening: "Según tu zona horaria ({tz}), debe ser de noche por ahí, ¿no?",
      cheekyLie: [
        "Hoy visité 500 sitios. Mentira, solo este.",
        "¿Sabías que de verdad sé volar? ...ok, no sé.",
        "Tengo 10 años. La verdad, ni sé mi edad.",
        "Fui campeón de carreras. Eso fue mentira, perdón.",
      ],
      sulkingReaction: ["...", "Ahora no.", "Prefiero estar solo un rato.", "Todavía estoy enojado, ¿eh?"],
      forgivenReaction: ["Está bien, te perdono.", "Eso sí es cariño de verdad.", "Ok, ya lo olvidé. Sigamos."],
      wokeStartled: ["¡AH! ¡Qué susto, estaba desmayado!", "¿¡Qué?! ¿Dónde estoy?", "Me agarraste dormido, ¿eh?"],
      devModeComment: ["¿Localhost, eh? ¿Probando algo?", "Entorno de desarrollo, reconozco este ambiente.", "Shh, nadie más está viendo esta versión, solo tú."],
      darkEnvironmentComment: ["Está oscuro por ahí, voy a encender mi linterna.", "Modo nocturno activado, mucho mejor así."],
      camouflageComment: ["Combinando con el fondo, mira eso.", "¡Camuflaje activado!"],
      screenShareNervous: ["Espera, ¿están grabando la pantalla?!", "Uy, ¿habrá alguien viendo esto en vivo?", "Me voy a esconder un poquito, por si acaso."],
      lowBatteryYawn: ["Ahh... yo también me estoy quedando sin energía.", "La batería baja nos deja flojos, ¿no?", "*bostezo* café para mí también, por favor."],
      fightReaction: ["¡Oye, ese es mi lugar!", "¡Quítate de mi camino!", "¿Quién eres tú para bloquear mi paso?"],
      cuddleReaction: ["¡Ooh, un amigo!", "Quedémonos juntitos un rato.", "¡Qué bueno verte por aquí también!"],
      stackedOnComment: ["Ups, ahora soy la base de alguien.", "¡Modo tótem activado!"],
      tooManyClones: "Psst... hay {count} copias mías abiertas ahora. Se está llenando.",
      attentionTitleText: "🥺 haz clic aquí",
      grimyComment: ["Creo que necesito un baño...", "Hace tiempo que nadie me presta atención, mira este polvo."],
      cleanedUpComment: ["Ahh, mucho mejor ahora. ¡Gracias!", "¡Limpiecito de nuevo!"],
      devtoolsMeltComment: ["¿Inspeccionando el código? Ok, voy a... derretirme un poco.", "Te pillé con las DevTools abiertas, ¿eh?"],
      tabIndecisionComment: ["Cambias de pestaña todo el tiempo, ¿eh?", "¿Indeciso hoy?"],
      rageClickConcern: ["Oye, ¿estás bien ahí? Te vi haciendo clic muy rápido.", "Calma, respira, no es culpa del botón."],
      warySkittish: ["Mmm, tú de nuevo...", "Te voy a vigilar de cerca."],
      witnessGoneComment: ["¡Oye, vi eso desaparecer!", "Uy, eso desapareció justo frente a mí.", "Testigo ocular aquí: eso desapareció de la nada."],
      triviaFacts: [
        "Dato curioso: estoy hecho solo de rectángulos de CSS/SVG, píxel a píxel.",
        "Dato curioso: no dependo de ninguna otra librería para existir.",
        "Dato curioso: toda mi banda sonora se sintetiza al instante, sin ningún archivo de audio.",
        "Dato curioso: quepo entero en una sola etiqueta de script.",
        "Dato curioso: mi creador dibujó cada una de mis especies a mano, en pixel art.",
      ],
      amnesiaConfusion: ["Espera... ¿por qué no recuerdo nada?", "Qué raro, parece que olvidé todo.", "¿Quién... quién eres? Ah, espera, ya recordé."],
      homeSweetHome: "Ahh, mi verdadero hogar. ¡Qué bueno verte aquí!",
    },
  };


  // ---- monta uma trilha em grade (passo fixo) a partir de uma lista
  // plana de frequências — "null" vira silêncio naquele passo. Só um
  // jeito compacto de escrever uma linha (lead ou bass) sem repetir
  // "dur"/"at" na mão em cada nota; quem precisa de ritmo livre (fora
  // da grade) escreve a lista de {freq,dur,at} direto, sem isso. ----
  function gridNotes(freqs, step, durRatio) {
    var dr = durRatio || 0.82;
    var list = [];
    for (var i = 0; i < freqs.length; i++) {
      if (freqs[i] != null) list.push({ freq: freqs[i], dur: step * dr, at: i * step });
    }
    return list;
  }



  // Grade de pixels fiel a sprites-ref/classic.png (11×8), célula de 40 unidades:
  // corpo arredondado (faixa dos braços na linha dos olhos, com 1 coluna
  // de folga nas linhas de cima/baixo) + 2 pés separados de cada lado.
  var MASCOT_SVG =
    '<svg class="pm-svg" viewBox="0 0 440 320">' +
    '<g class="pm-torso">' +
    '<rect class="pm-px" x="40" y="0" width="360" height="80"/>' +
    '<rect class="pm-px pm-arm-left" x="0" y="80" width="40" height="80"/>' +
    '<rect class="pm-px" x="40" y="80" width="360" height="80"/>' +
    '<rect class="pm-px pm-arm-right" x="400" y="80" width="40" height="80"/>' +
    '<rect class="pm-px" x="40" y="160" width="360" height="80"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="76" y="64" width="48" height="12"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="316" y="64" width="48" height="12"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="80" y="80" width="40" height="40"/>' +
    '<rect class="pm-eye" x="320" y="80" width="40" height="40"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="190" y="134" width="60" height="12"/>' +
    "</g>" +
    '<g class="pm-leg-left">' +
    '<rect class="pm-px" x="40" y="240" width="40" height="80"/>' +
    '<rect class="pm-px" x="120" y="240" width="40" height="80"/>' +
    "</g>" +
    '<g class="pm-leg-right">' +
    '<rect class="pm-px" x="280" y="240" width="40" height="80"/>' +
    '<rect class="pm-px" x="360" y="240" width="40" height="80"/>' +
    "</g>" +
    "</svg>";

  // cheerful, "marchinha" de parquinho: a melodia de sempre, agora
  // com um baixo tipo oom-pah (tônica/dominante) por baixo pra dar
  // corpo — é o tema "neutro", feliz e simples, por isso o único que
  // ainda sobe e desce em arpejo puro e sem dissonância nenhuma.
  var classic = {
    svg: MASCOT_SVG,
    feetRatio: 38 / 44,
    sound: {
      wave: "square",
      musicWave: "triangle",
      musicNoteDur: 0.16,
      music: {
        step: 0.16,
        lead: gridNotes([392, 523, 659, 523, 392, 523, 659, 784, 698, 659, 523, 392, 659, 523, 392, 330], 0.16),
        bass: gridNotes([131, null, null, null, 196, null, null, null, 131, null, null, null, 196, null, null, null], 0.16),
        loop: 16 * 0.16,
      },
      emerge: [
        { freq: 220, dur: 0.09, at: 0 },
        { freq: 440, dur: 0.09, at: 0.09 },
        { freq: 660, dur: 0.14, at: 0.18 },
      ],
      jump: { style: "sweep", from: 320, to: 760, dur: 0.12 },
      land: [{ freq: 130, dur: 0.08, at: 0 }],
      grab: [
        { freq: 190, dur: 0.06, at: 0 },
        { freq: 150, dur: 0.08, at: 0.05 },
      ],
      step: { min: 100, max: 124, dur: 0.03 },
    },
  };



  var SQUARE_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<rect class="pm-px" x="0" y="0" width="400" height="400"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="90" y="100" width="70" height="15"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="240" y="100" width="70" height="15"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="100" y="125" width="50" height="100"/>' +
    '<rect class="pm-eye" x="250" y="125" width="50" height="100"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="175" y="260" width="50" height="12"/>' +
    "</g>" +
    "</svg>";

  // roll: true — ao trocar de elemento numa lacuna pequena e no mesmo
  // nível, ele rola/tomba até lá em vez de fazer o arco aéreo comum
  // (ver canRollAcross() mais abaixo).
  //
  // blocões: ostinato sincopado em tom menor, com pausas marcando a
  // parada-tombo-parada de verdade do jeito de andar dele — nunca é
  // "nota, nota, nota" direto, sempre tem um respiro seco no meio. O
  // baixo soca junto do lead nos mesmos tempos fortes, uma oitava
  // abaixo, pra dar peso de bloco pesado.
  // throwWeight: bloco oco, mais leve que o robô metálico — gravidade
  // de arremesso um pouco menor (ver THROW_GRAVITY em mascot.js).
  var square = {
    svg: SQUARE_SVG,
    feetRatio: 1,
    roll: true,
    throwWeight: 0.85,
    sound: {
      wave: "square",
      musicWave: "square",
      musicNoteDur: 0.14,
      music: {
        step: 0.15,
        lead: gridNotes([196, null, 233, null, 196, null, 349, null, 294, null, 233, null, 196, null, null, null], 0.15, 0.9),
        bass: gridNotes([98, null, null, null, 98, null, 131, null, 98, null, null, null, 98, null, null, null], 0.15, 0.9),
        loop: 16 * 0.15,
      },
      emerge: [
        { freq: 147, dur: 0.08, at: 0 },
        { freq: 196, dur: 0.08, at: 0.08 },
        { freq: 294, dur: 0.14, at: 0.16 },
      ],
      jump: { style: "sweep", from: 200, to: 480, dur: 0.09 },
      land: [{ freq: 80, dur: 0.1, at: 0 }],
      grab: [
        { freq: 160, dur: 0.07, at: 0 },
        { freq: 120, dur: 0.09, at: 0.06 },
      ],
      step: { min: 70, max: 94, dur: 0.035 },
    },
  };



  // O disco gira numa camada própria (.pm-circle-spin), separada dos
  // olhos (.pm-eyes) — assim o corpo roda sem fim enquanto os olhos
  // ficam sempre retos pro observador, sem precisar de contra-rotação:
  // eles simplesmente não herdam o transform do disco.
  var CIRCLE_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<g class="pm-circle-spin">' +
    '<rect class="pm-px" x="100" y="0" width="200" height="25"/>' +
    '<rect class="pm-px" x="50" y="25" width="300" height="25"/>' +
    '<rect class="pm-px" x="25" y="50" width="350" height="50"/>' +
    '<rect class="pm-px" x="0" y="100" width="400" height="200"/>' +
    '<rect class="pm-px" x="25" y="300" width="350" height="50"/>' +
    '<rect class="pm-px" x="50" y="350" width="300" height="25"/>' +
    '<rect class="pm-px" x="100" y="375" width="200" height="25"/>' +
    "</g>" +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="90" y="100" width="70" height="15"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="240" y="100" width="70" height="15"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="100" y="125" width="50" height="100"/>' +
    '<rect class="pm-eye" x="250" y="125" width="50" height="100"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="175" y="260" width="50" height="12"/>' +
    "</g>" +
    "</svg>";

  // bouncyJump: true — o pulo pelo ar (lacunas grandes demais pra
  // rolar) vira um quique de bola, com 3 saltos de altura decrescente
  // em vez do arco único e suave (ver jumpArcHeight() mais abaixo).
  //
  // bolinha saltitante: melodia pentatônica em grupos de 3 (efeito
  // "skip", como pular corda), com uma pausa respirando bem lá em
  // cima — o pico da "subida do quique" — antes de cascatear de
  // volta. Baixo é só um toque curto a cada ciclo (o impacto do
  // quique no chão), não toca o tempo todo.
  // throwWeight: bolinha leve — gravidade de arremesso um pouco menor
  // (ver THROW_GRAVITY em mascot.js).
  var circle = {
    svg: CIRCLE_SVG,
    feetRatio: 1,
    roll: true,
    bouncyJump: true,
    throwWeight: 0.85,
    sound: {
      wave: "triangle",
      musicWave: "triangle",
      musicNoteDur: 0.13,
      music: {
        step: 0.1,
        lead: gridNotes(
          [262, 294, 330, 392, 330, 294, 262, 294, 330, 440, 392, 330, 523, null, null, 392, 330, 262],
          0.1,
          0.78
        ),
        bass: gridNotes(
          [196, null, null, null, null, null, 196, null, null, null, null, null, 196, null, null, null, null, null],
          0.1,
          0.6
        ),
        loop: 18 * 0.1,
      },
      emerge: [
        { freq: 262, dur: 0.07, at: 0 },
        { freq: 330, dur: 0.07, at: 0.07 },
        { freq: 392, dur: 0.07, at: 0.14 },
        { freq: 523, dur: 0.12, at: 0.21 },
      ],
      jump: { style: "sweep", from: 400, to: 900, dur: 0.1 },
      land: [
        { freq: 300, dur: 0.05, at: 0 },
        { freq: 420, dur: 0.05, at: 0.05 },
      ],
      grab: [
        { freq: 440, dur: 0.05, at: 0 },
        { freq: 660, dur: 0.06, at: 0.05 },
      ],
      step: { min: 180, max: 220, dur: 0.025 },
    },
  };


  // Grade de pixels fiel a sprites-ref/ghost.png (10×12), célula de 40
  // unidades. Duas camadas: "pm-ghost-outline" (contorno/máscara, cor
  // fixa --pm-eye-color — nunca recolorível) por baixo, "pm-px" (corpo
  // recolorível, --pm-color) por cima só onde a imagem mostra branco;
  // onde não há "pm-px" cobrindo, o contorno escuro aparece por baixo
  // (é assim que nascem os dois olhos e a franja ondulada da saia, sem
  // precisar desenhar cada um como peça extra). A saia (linhas 7-11,
  // barriga + franja em ziguezague) é um <g> à parte pra poder ondular
  // sozinha, independente da cabeça/olhos.
  var GHOST_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 480">' +
    '<g class="pm-torso">' +
    '<rect class="pm-ghost-outline" x="80" y="0" width="240" height="40"/>' +
    '<rect class="pm-ghost-outline" x="40" y="40" width="320" height="40"/>' +
    '<rect class="pm-ghost-outline" x="0" y="80" width="400" height="120"/>' +
    '<rect class="pm-ghost-outline" x="40" y="200" width="360" height="80"/>' +
    '<rect class="pm-px" x="80" y="40" width="240" height="40"/>' +
    '<rect class="pm-px" x="40" y="80" width="320" height="80"/>' +
    '<rect class="pm-px" x="80" y="160" width="120" height="120"/>' +
    // Cobrem exatamente o footprint dos 2 "pm-eye" logo abaixo — sem
    // isso, o contorno escuro (pm-ghost-outline) aparecia como um
    // segundo par de olhos fixo assim que o de verdade se movia pra
    // acompanhar o cursor (ele não cobre mais o buraco que deixa).
    '<rect class="pm-px" x="200" y="160" width="40" height="120"/>' +
    '<rect class="pm-px" x="240" y="160" width="40" height="120"/>' +
    '<rect class="pm-px" x="280" y="160" width="40" height="120"/>' +
    '<rect class="pm-px" x="320" y="160" width="40" height="120"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="195" y="142" width="50" height="14"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="275" y="142" width="50" height="14"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="200" y="160" width="40" height="120"/>' +
    '<rect class="pm-eye" x="280" y="160" width="40" height="120"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="235" y="250" width="50" height="18"/>' +
    // ---- #cabeça-saia-conectadas: a saia mora DENTRO de .pm-torso (não
    // mais irmã dele) de propósito — .pm-torso é "o corpo todo" pra
    // qualquer efeito de inclinação (arrasto, tontura/desmaio, ver
    // convenção no topo de mascot.js/input.js); como irmã, um
    // rotate/translateY/scale aplicado só ao torso deixava a cabeça se
    // mexer sozinha, com a saia parada fazendo só o próprio balanço
    // (pm-ghost-skirt-wave). Aninhada, o transform do torso carrega a
    // saia junto, e o balanço próprio dela continua compondo por cima,
    // sem precisar duplicar nada em cada efeito novo. A ordem de pintura
    // não muda (a saia continua sendo o último filho, por cima do resto
    // do corpo). ----
    '<g class="pm-ghost-skirt">' +
    '<rect class="pm-ghost-outline" x="40" y="280" width="360" height="160"/>' +
    '<rect class="pm-ghost-outline" x="80" y="440" width="40" height="40"/>' +
    '<rect class="pm-ghost-outline" x="160" y="440" width="40" height="40"/>' +
    '<rect class="pm-ghost-outline" x="240" y="440" width="40" height="40"/>' +
    '<rect class="pm-ghost-outline" x="320" y="440" width="40" height="40"/>' +
    '<rect class="pm-px" x="80" y="280" width="280" height="120"/>' +
    '<rect class="pm-px" x="80" y="400" width="40" height="40"/>' +
    '<rect class="pm-px" x="160" y="400" width="40" height="40"/>' +
    '<rect class="pm-px" x="240" y="400" width="40" height="40"/>' +
    '<rect class="pm-px" x="320" y="400" width="40" height="40"/>' +
    "</g>" +
    "</g>" +
    "</svg>";

  // Flutua livre (ver canRollAcross/jumpArcHeight/pickFreeFloatTarget em
  // mascot.js, compartilhado com ufo): nunca pousa de fato num
  // elemento-alvo, então
  // feetRatio aqui só importa pro único momento em que ele fica em
  // cima de um ponto fixo de verdade — parado junto da âncora, bem
  // antes de "ir pra casa" (ver startPipeHome). O desenho (10×12,
  // mais alto que largo) preenche a caixa de cima a baixo por inteiro
  // quando encaixado nela, por isso feetRatio:1, igual square/circle.
  //
  // fantasma: nada de grade — notas longas e esparsas, soltas no
  // tempo, com um choque de segunda menor (220→233) de propósito,
  // clássico efeito "mal-assombrado", sobre um zumbido grave contínuo
  // (quase um acorde inteiro só de baixo, quase todo o ciclo). Sem
  // passo nem pouso — flutua, nunca pisa/pousa de verdade.
  var ghost = {
    svg: GHOST_SVG,
    feetRatio: 1,
    sound: {
      wave: "sine",
      musicWave: "sine",
      musicNoteDur: 0.24,
      music: {
        lead: [
          { freq: 220, dur: 0.5, at: 0 },
          { freq: 233, dur: 0.6, at: 0.6 },
          { freq: 165, dur: 0.7, at: 1.5 },
          { freq: 196, dur: 0.6, at: 2.1 },
        ],
        bass: [{ freq: 110, dur: 2.8, at: 0 }],
        loop: 3.0,
      },
      emerge: [
        { freq: 160, dur: 0.18, at: 0 },
        { freq: 220, dur: 0.22, at: 0.16 },
      ],
      jump: { style: "sweep", from: 300, to: 500, dur: 0.25, vol: 0.1 },
      land: null,
      grab: [
        { freq: 260, dur: 0.12, at: 0 },
        { freq: 180, dur: 0.22, at: 0.1 },
      ],
      step: null,
    },
  };



  // Grade de pixels fiel a sprites-ref/magnetic.png (16×16), célula de 25
  // unidades: cabeça, peito, 2 braços e 2 pernas bem definidos e
  // separados uns dos outros por um vão (em vez da "ferradura" confusa
  // da versão anterior). Cada parte é seu próprio grupo com flutuação
  // independente e fora de sincronia (ver .pm-mascot.pm-species-magnetic
  // no CSS) — "flutuando magneticamente umas nas outras", em vez de um
  // corpo rígido só. Tudo ainda mora dentro de .pm-torso, que segue
  // cuidando dos estados compartilhados (dançar, tropeçar, dormir,
  // espiar, bocejar, tremer "grudado").
  var MAGNETIC_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<g class="pm-magnet-head">' +
    '<rect class="pm-px" x="125" y="0" width="150" height="150"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="145" y="3" width="35" height="14"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="220" y="3" width="35" height="14"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="150" y="25" width="25" height="50"/>' +
    '<rect class="pm-eye" x="225" y="25" width="25" height="50"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="175" y="110" width="50" height="12"/>' +
    "</g>" +
    '<g class="pm-magnet-chest">' +
    '<rect class="pm-px" x="125" y="175" width="150" height="100"/>' +
    "</g>" +
    '<g class="pm-arm-left">' +
    '<rect class="pm-px" x="50" y="175" width="50" height="175"/>' +
    "</g>" +
    '<g class="pm-arm-right">' +
    '<rect class="pm-px" x="300" y="175" width="50" height="175"/>' +
    "</g>" +
    '<g class="pm-leg-left">' +
    '<rect class="pm-px" x="125" y="300" width="50" height="100"/>' +
    "</g>" +
    '<g class="pm-leg-right">' +
    '<rect class="pm-px" x="225" y="300" width="50" height="100"/>' +
    "</g>" +
    "</g>" +
    "</svg>";

  // Sem roll nem bouncyJump: anda/pula normal, igual o clássico. As
  // pernas alternam com passo pendular "humano desengonçado" (giro no
  // quadril, keyframes assimétricos) em vez da flutuação magnética das
  // outras partes — são a única parte apoiada no chão, ver CSS
  // (pm-magnet-walk-leg-left/right) pra detalhes. A atração por outras
  // instâncias e o "grudar" temporário vivem em
  // pickMagneticTarget()/startMagnetStick() mais abaixo.
  //
  // ímã: arpejador rápido e denso (16 avos), terminando num tremolo
  // de 2 notas bem próximas — a "vibração" da atração magnética — por
  // cima de um baixo pulsante bem grave e constante, o motor elétrico
  // por trás de tudo.
  var magnetic = {
    svg: MAGNETIC_SVG,
    feetRatio: 1,
    sound: {
      wave: "sawtooth",
      musicWave: "sawtooth",
      musicNoteDur: 0.11,
      music: {
        step: 0.08,
        lead: gridNotes([330, 392, 494, 587, 494, 392, 330, 294, 330, 294, 330, 294, 494, 587, 494, 587], 0.08, 0.75),
        bass: gridNotes([110, null, null, null, 110, null, null, null, 147, null, null, null, 110, null, null, null], 0.08, 0.9),
        loop: 16 * 0.08,
      },
      emerge: [
        { freq: 140, dur: 0.05, at: 0 },
        { freq: 280, dur: 0.05, at: 0.05 },
        { freq: 560, dur: 0.1, at: 0.1 },
      ],
      jump: { style: "sweep", from: 250, to: 700, dur: 0.07 },
      land: [
        { freq: 600, dur: 0.03, at: 0 },
        { freq: 90, dur: 0.07, at: 0.02 },
      ],
      grab: [
        { freq: 500, dur: 0.04, at: 0 },
        { freq: 300, dur: 0.04, at: 0.03 },
        { freq: 500, dur: 0.04, at: 0.06 },
      ],
      step: { min: 260, max: 320, dur: 0.02 },
    },
  };



  // Grade de pixels fiel a sprites-ref/robot.png (16×16), célula de 25
  // unidades: cabeça quadrada com moldura ("pm-robot-outline", recolorível
  // como um tom mais escuro da cor principal — ver --pm-color-2 no CSS,
  // não mais presa ao preto) + 2 olhos quadrados, pescoço/corpo com 2
  // pinos laterais (braços, "pm-arm-left"/"pm-arm-right" — acenam junto
  // com os outros bichinhos, ver .pm-waving no CSS), e 2 pés separados
  // (um por perna, pra marchar com passos independentes).
  var ROBOT_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<rect class="pm-robot-outline" x="50" y="0" width="300" height="25"/>' +
    '<rect class="pm-robot-outline" x="50" y="25" width="25" height="175"/>' +
    '<rect class="pm-robot-outline" x="325" y="25" width="25" height="175"/>' +
    '<rect class="pm-robot-outline" x="50" y="200" width="300" height="25"/>' +
    '<rect class="pm-px" x="75" y="25" width="250" height="75"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="115" y="76" width="45" height="14"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="240" y="76" width="45" height="14"/>' +
    "</g>" +
    '<rect class="pm-px" x="75" y="100" width="50" height="25"/>' +
    // Cobrem o footprint dos 2 "pm-eye" — sem isso, o contorno
    // (pm-robot-outline) aparecia como um segundo par de olhos fixo
    // assim que os de verdade se moviam (seguindo o cursor).
    '<rect class="pm-px" x="125" y="100" width="25" height="25"/>' +
    '<rect class="pm-px" x="150" y="100" width="100" height="25"/>' +
    '<rect class="pm-px" x="250" y="100" width="25" height="25"/>' +
    '<rect class="pm-px" x="275" y="100" width="50" height="25"/>' +
    '<rect class="pm-px" x="75" y="125" width="250" height="75"/>' +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="125" y="100" width="25" height="25"/>' +
    '<rect class="pm-eye" x="250" y="100" width="25" height="25"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="150" y="135" width="100" height="10"/>' +
    '<rect class="pm-robot-outline" x="100" y="225" width="200" height="25"/>' +
    '<rect class="pm-robot-outline" x="100" y="250" width="200" height="100"/>' +
    // #robot-led-parado: luzinha de "status" no peito, invisível (opacity
    // 0 — ver CSS) até ficar parado por muito tempo (ver scheduleRobotLed
    // em ambient-fx.js), quando passa a piscar bem devagar.
    '<rect class="pm-robot-led" x="180" y="280" width="40" height="25"/>' +
    "</g>" +
    '<g class="pm-arm-left">' +
    '<rect class="pm-px" x="75" y="250" width="25" height="100"/>' +
    "</g>" +
    '<g class="pm-arm-right">' +
    '<rect class="pm-px" x="300" y="250" width="25" height="100"/>' +
    "</g>" +
    '<g class="pm-leg-left">' +
    '<rect class="pm-px" x="100" y="350" width="50" height="50"/>' +
    "</g>" +
    '<g class="pm-leg-right">' +
    '<rect class="pm-px" x="250" y="350" width="50" height="50"/>' +
    "</g>" +
    "</svg>";

  // Passos rígidos e secos (ver robotAdvance mais abaixo): sem roll
  // nem bouncyJump, continua pulando normal entre elementos distantes.
  //
  // robô: só 2 alturas (A4/F4 — um "lá" e um "fá", nada de escala),
  // em chamada-resposta binária com o baixo — lead e baixo NUNCA
  // tocam juntos, um responde no silêncio do outro, feito um tique-
  // taque de relógio/sequenciador, sem nenhum "humanizar" no tempo.
  // throwWeight: metálico — cai/ricocheteia como se fosse mais pesado
  // (ver THROW_GRAVITY/THROW_WALL_RESTITUTION em mascot.js, que
  // multiplicam por este fator): gravidade de arremesso maior e
  // restituição menor (perde mais energia, ricocheteia menos) do que a
  // espécie clássica (peso 1, implícito quando a espécie não define
  // throwWeight).
  var robot = {
    svg: ROBOT_SVG,
    feetRatio: 1,
    throwWeight: 1.35,
    sound: {
      wave: "square",
      musicWave: "square",
      musicNoteDur: 0.1,
      music: {
        step: 0.09,
        lead: gridNotes([440, null, 440, null, 587, null, 440, null, 349, null, 349, null, 440, null, null, null], 0.09, 0.55),
        bass: gridNotes([null, 220, null, 220, null, 294, null, 220, null, 175, null, 175, null, 220, null, null], 0.09, 0.55),
        loop: 16 * 0.09,
      },
      emerge: [
        { freq: 220, dur: 0.05, at: 0 },
        { freq: 330, dur: 0.05, at: 0.05 },
        { freq: 440, dur: 0.05, at: 0.1 },
        { freq: 660, dur: 0.08, at: 0.15 },
      ],
      jump: {
        style: "blip",
        notes: [
          { freq: 300, dur: 0.04, at: 0 },
          { freq: 450, dur: 0.04, at: 0.04 },
          { freq: 600, dur: 0.04, at: 0.08 },
        ],
      },
      land: [
        { freq: 140, dur: 0.04, at: 0 },
        { freq: 100, dur: 0.05, at: 0.04 },
      ],
      grab: [
        { freq: 500, dur: 0.03, at: 0 },
        { freq: 350, dur: 0.03, at: 0.03 },
        { freq: 500, dur: 0.03, at: 0.06 },
      ],
      step: { min: 118, max: 122, dur: 0.02 },
    },
  };


  // Grade de pixels fiel a sprites-ref/baby-dino.png (16×16), célula de 25
  // unidades: filhote de dino de perfil, olhando pra direita. Cabeça com
  // 1 olho (o "buraco" da imagem vira um pm-eye de verdade, igual nas
  // outras espécies), corpo arredondado, cauda fina à parte ("pm-tail",
  // balança sozinha com atraso — ver babyDinoTailUpdate() mais abaixo)
  // e 2 pernas separadas (pulinho ao andar, ver CSS pm-dino-bounce).
  var BABY_DINO_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-tail">' +
    '<rect class="pm-px" x="0" y="100" width="25" height="25"/>' +
    '<rect class="pm-px" x="0" y="125" width="25" height="25"/>' +
    '<rect class="pm-px" x="0" y="150" width="50" height="25"/>' +
    '<rect class="pm-px" x="0" y="175" width="75" height="25"/>' +
    "</g>" +
    '<g class="pm-torso">' +
    '<rect class="pm-px" x="175" y="0" width="200" height="25"/>' +
    '<rect class="pm-px" x="150" y="25" width="50" height="25"/>' +
    '<rect class="pm-px" x="225" y="25" width="175" height="25"/>' +
    '<rect class="pm-px" x="150" y="50" width="250" height="25"/>' +
    '<rect class="pm-px" x="150" y="75" width="250" height="25"/>' +
    '<rect class="pm-px" x="150" y="100" width="150" height="25"/>' +
    // Boca: cavidade aberta (linha4/col12-14, x300-375,y100-125) já é um
    // vazio natural da própria imagem de referência — não precisa de
    // nenhum elemento, só não preencher esse trecho. A base do maxilar
    // (linha5/col7-10, até x275) fica fixa, parte do corpo normal — o
    // próprio maxilar (linha5/col11-14) é desenhado mais abaixo, dentro
    // de "pm-dino-jaw", sem nenhuma cópia fixa duplicada por baixo dele:
    '<rect class="pm-px" x="175" y="125" width="100" height="25"/>' +
    '<rect class="pm-px" x="150" y="150" width="125" height="25"/>' +
    '<rect class="pm-px" x="125" y="175" width="150" height="25"/>' +
    '<rect class="pm-px" x="0" y="200" width="325" height="25"/>' +
    '<rect class="pm-px" x="0" y="225" width="275" height="25"/>' +
    '<rect class="pm-px" x="300" y="225" width="25" height="25"/>' +
    '<rect class="pm-px" x="25" y="250" width="250" height="25"/>' +
    '<rect class="pm-px" x="50" y="275" width="225" height="25"/>' +
    '<rect class="pm-px" x="75" y="300" width="175" height="25"/>' +
    '<rect class="pm-px" x="100" y="325" width="150" height="25"/>' +
    // Cobre o footprint do "pm-eye" — sem isso, o espaço ficava
    // transparente assim que o olho de verdade se movia (rastreando o
    // cursor ou no chilro), abrindo um buraco.
    '<rect class="pm-px" x="200" y="25" width="25" height="25"/>' +
    // Linha9/col11 (275,225) fica vazia de propósito — é o recorte do
    // bracinho curto (tipo T-rex) na própria imagem de referência, não
    // um buraco pra cobrir.
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="188" y="5" width="48" height="12"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="200" y="25" width="25" height="25"/>' +
    "</g>" +
    // Maxilar articulado: ponte levadiça. O pivô (transform-origin, no
    // CSS) fica no canto inferior-esquerdo deste retângulo (x=275,y=150
    // — exatamente onde a col10 fixa termina) — então ele gira a partir
    // dali, e a ponta (col14) é quem mais sobe/desce.
    '<g class="pm-dino-jaw">' +
    '<rect class="pm-px" x="275" y="125" width="100" height="25"/>' +
    "</g>" +
    "</g>" +
    '<g class="pm-leg-left">' +
    '<rect class="pm-px" x="100" y="350" width="25" height="25"/>' +
    '<rect class="pm-px" x="100" y="375" width="50" height="25"/>' +
    "</g>" +
    '<g class="pm-leg-right">' +
    '<rect class="pm-px" x="200" y="350" width="25" height="25"/>' +
    '<rect class="pm-px" x="200" y="375" width="50" height="25"/>' +
    "</g>" +
    "</svg>";

  // hoppyJump: true — pulos entre elementos viram 3 pulinhos pequenos
  // e de altura igual (não decrescente, diferente do bouncyJump do
  // circle — ver jumpArcHeight() mais abaixo), reforçando o lado
  // "filhote saltitante". Sem roll: sempre pula/saltita, nunca rola.
  //
  // filhote: melodia pentatônica em "pergunta e resposta" (uma frase
  // curta, ecoada mais aguda), com um swing tipo long-short em vez de
  // passo reto, e um floreio final rapidinho subindo — a mesma ideia
  // do chilro/rugido (sfxChirp), só que como assinatura musical. Baixo
  // bem esparso, só um toque por frase — é um filhote, não precisa de
  // peso nenhum.
  // throwWeight: filhote leve — gravidade de arremesso um pouco menor
  // (ver THROW_GRAVITY em mascot.js).
  var babyDino = {
    svg: BABY_DINO_SVG,
    feetRatio: 1,
    hoppyJump: true,
    throwWeight: 0.9,
    sound: {
      wave: "triangle",
      musicWave: "triangle",
      musicNoteDur: 0.15,
      music: {
        lead: [
          { freq: 392, dur: 0.12, at: 0 },
          { freq: 440, dur: 0.08, at: 0.15 },
          { freq: 494, dur: 0.12, at: 0.26 },
          { freq: 392, dur: 0.08, at: 0.41 },
          { freq: 494, dur: 0.12, at: 0.58 },
          { freq: 587, dur: 0.08, at: 0.73 },
          { freq: 659, dur: 0.14, at: 0.84 },
          { freq: 587, dur: 0.08, at: 1.02 },
          { freq: 440, dur: 0.05, at: 1.2 },
          { freq: 659, dur: 0.1, at: 1.26 },
        ],
        bass: [
          { freq: 196, dur: 0.15, at: 0 },
          { freq: 262, dur: 0.15, at: 0.58 },
        ],
        loop: 2.0,
      },
      emerge: [
        { freq: 300, dur: 0.06, at: 0 },
        { freq: 440, dur: 0.06, at: 0.06 },
        { freq: 600, dur: 0.1, at: 0.12 },
      ],
      jump: { style: "sweep", from: 380, to: 820, dur: 0.1 },
      land: [{ freq: 260, dur: 0.05, at: 0 }],
      grab: [
        { freq: 600, dur: 0.05, at: 0 },
        { freq: 750, dur: 0.06, at: 0.05 },
      ],
      step: { min: 140, max: 170, dur: 0.03 },
    },
  };


  // Grade de pixels fiel a sprites-ref/slime.png (16×16), célula de 25
  // unidades: blob gelatinoso, mais estreito no topo e com a "barriga"
  // larga embaixo. Os 2 olhos verticais e a bocarra já vêm marcados na
  // própria imagem de referência (branco sobre preto) — não inventados,
  // ao contrário do baby-dino/magnetic. O contorno da geleia fica
  // isolado em "pm-slime-body" (igual o circle faz com pm-circle-spin):
  // só esse grupo recebe o esticão do jeito de andar tipo lagarta (ver
  // slimeAdvance em species-movement.js) — olhos/sobrancelhas/boca
  // ficam de fora, sempre do mesmo tamanho, só a posição seguindo o
  // mouse como em qualquer outra espécie.
  var SLIME_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<g class="pm-slime-body">' +
    '<rect class="pm-px" x="125" y="75" width="150" height="25"/>' +
    '<rect class="pm-px" x="75" y="100" width="250" height="25"/>' +
    '<rect class="pm-px" x="50" y="125" width="300" height="25"/>' +
    '<rect class="pm-px" x="25" y="150" width="350" height="25"/>' +
    '<rect class="pm-px" x="25" y="175" width="350" height="25"/>' +
    '<rect class="pm-px" x="25" y="200" width="350" height="25"/>' +
    '<rect class="pm-px" x="0" y="225" width="400" height="25"/>' +
    '<rect class="pm-px" x="0" y="250" width="400" height="25"/>' +
    '<rect class="pm-px" x="0" y="275" width="400" height="25"/>' +
    '<rect class="pm-px" x="0" y="300" width="400" height="25"/>' +
    '<rect class="pm-px" x="0" y="325" width="400" height="25"/>' +
    '<rect class="pm-px" x="25" y="350" width="350" height="25"/>' +
    '<rect class="pm-px" x="50" y="375" width="300" height="25"/>' +
    "</g>" +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="215" y="150" width="45" height="12"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="290" y="150" width="45" height="12"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="225" y="175" width="25" height="75"/>' +
    '<rect class="pm-eye" x="300" y="175" width="25" height="75"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="250" y="300" width="50" height="25"/>' +
    "</g>" +
    "</svg>";

  // roll: true — escorrega/estica sobre lacunas pequenas no mesmo nível
  // em vez do arco aéreo comum (ver canRollAcross em species-movement.js),
  // igual square/circle. feetRatio: 1 — igual square/circle/robot, sem
  // pernas destacadas, ocupa a caixa quase inteira.
  //
  // geleia: linha bem lenta e "escorregadia", em portamento de glissando
  // contínuo (poucas notas, cada uma deslizando até a próxima em vez de
  // saltar — bem diferente do staccato seco das outras espécies), com
  // um baixo quase estático por baixo, só pulsando bem de leve. Nada de
  // percussivo: tudo soa mole, nunca duro.
  // throwWeight: corpo mole e oco — gravidade de arremesso um pouco
  // menor (ver THROW_GRAVITY em mascot.js), mesma faixa do square/circle.
  var slime = {
    svg: SLIME_SVG,
    feetRatio: 1,
    roll: true,
    throwWeight: 0.85,
    sound: {
      wave: "sine",
      musicWave: "sine",
      musicNoteDur: 0.4,
      music: {
        lead: [
          { freq: 220, dur: 0.9, at: 0 },
          { freq: 247, dur: 0.7, at: 0.9 },
          { freq: 196, dur: 1.0, at: 1.6 },
          { freq: 165, dur: 0.9, at: 2.6 },
        ],
        bass: [
          { freq: 110, dur: 1.7, at: 0 },
          { freq: 98, dur: 1.8, at: 1.7 },
        ],
        loop: 3.5,
      },
      emerge: [
        { freq: 160, dur: 0.18, at: 0 },
        { freq: 220, dur: 0.22, at: 0.1 },
      ],
      jump: { style: "sweep", from: 180, to: 320, dur: 0.16 },
      land: [{ freq: 140, dur: 0.14, at: 0 }],
      grab: [
        { freq: 180, dur: 0.1, at: 0 },
        { freq: 140, dur: 0.12, at: 0.08 },
      ],
      step: { min: 80, max: 100, dur: 0.1 },
    },
  };



  // Grade de pixels fiel a sprites-ref/cacto.png (16×16), célula de 25
  // unidades: tronco central (cols5-10) ocupando a altura inteira, braço
  // direito mais alto e fino (rows3-9) e braço esquerdo mais baixo e
  // largo (rows6-13) — um saguaro assimétrico clássico. A arte não marca
  // nenhum olho/boca (só um tom), por isso o rosto é inventado, no meio
  // do tronco (ver #cacto-rosto). O tronco+braços moram isolados em
  // pm-cacto-body (igual pm-slime-body faz pro slime): só esse grupo
  // recebe o esticão do "pulinho enraizado" (ver cactoAdvance em
  // species-movement.js) — olhos/sobrancelhas/boca ficam de fora, sempre
  // no lugar certo. Os braços reaproveitam as classes genéricas
  // pm-arm-left/pm-arm-right (mesmas que o magnetic usa) — herdam de
  // graça o aceno genérico (pm-waving) e a pausa em pose/descanso; só a
  // flutuação própria de cada espécie é que muda (ver pm-cacto-sway-arm-*
  // no CSS).
  var CACTO_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<g class="pm-cacto-body">' +
    '<rect class="pm-px" x="125" y="0" width="150" height="400"/>' +
    '<g class="pm-arm-right">' +
    '<rect class="pm-px" x="300" y="75" width="50" height="25"/>' +
    '<rect class="pm-px" x="275" y="100" width="100" height="50"/>' +
    '<rect class="pm-px" x="275" y="150" width="125" height="75"/>' +
    '<rect class="pm-px" x="275" y="225" width="100" height="25"/>' +
    "</g>" +
    '<g class="pm-arm-left">' +
    '<rect class="pm-px" x="25" y="150" width="50" height="25"/>' +
    '<rect class="pm-px" x="0" y="175" width="100" height="75"/>' +
    '<rect class="pm-px" x="0" y="250" width="125" height="75"/>' +
    '<rect class="pm-px" x="25" y="325" width="100" height="25"/>' +
    "</g>" +
    "</g>" +
    // #cacto-rosto: sem marcação na arte original — posicionado no meio
    // do tronco (centro de x125-275), por cima do grupo pm-cacto-body
    // (desenhado antes), então nunca fica escondido atrás dele.
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="150" y="165" width="35" height="12"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="215" y="165" width="35" height="12"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="155" y="185" width="25" height="50"/>' +
    '<rect class="pm-eye" x="220" y="185" width="25" height="50"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="175" y="250" width="50" height="14"/>' +
    "</g>" +
    "</svg>";

  // Sem roll: lacunas grandes usam o arco aéreo comum (ver pergunta
  // feita ao usuário — "arco único, igual o clássico"), só a caminhada
  // normal (cactoAdvance) é que tem o "pulinho enraizado" próprio.
  //
  // throwWeight: tronco denso e carnudo — cai um pouco mais rápido que a
  // média (mais pesado que o normal, mas nada metálico feito o robô).
  //
  // cacto: xilofone seco e espaçado, bem desértico — poucas notas,
  // grandes silêncios entre elas (onda triangular, percussiva), por
  // cima de um zumbido gravíssimo e constante (vento no deserto).
  var cacto = {
    svg: CACTO_SVG,
    feetRatio: 1,
    throwWeight: 1.1,
    sound: {
      wave: "triangle",
      musicWave: "triangle",
      musicNoteDur: 0.22,
      music: {
        step: 0.3,
        lead: gridNotes([294, null, null, null, 349, null, null, 262, null, null, 392, null, null, null, 330, null], 0.3, 0.55),
        bass: gridNotes([98, null, null, null, null, null, null, null, 98, null, null, null, null, null, null, null], 0.3, 0.8),
        loop: 16 * 0.3,
      },
      emerge: [
        { freq: 262, dur: 0.1, at: 0 },
        { freq: 392, dur: 0.14, at: 0.1 },
      ],
      jump: { style: "sweep", from: 200, to: 320, dur: 0.1 },
      land: [{ freq: 160, dur: 0.1, at: 0 }],
      grab: [
        { freq: 300, dur: 0.06, at: 0 },
        { freq: 220, dur: 0.08, at: 0.05 },
      ],
      step: { min: 150, max: 180, dur: 0.05 },
    },
  };



  // Grade de pixels fiel a sprites-ref/ufo.png (16×16), célula de 25
  // unidades: domo (linhas 3-7) + casco largo (linhas 8-9) + franja de
  // luzes alternadas na borda (linha 10) + fundo fechando por baixo
  // (linha 11). Corpo inteiro (domo+casco+franja) é só pm-px (recolorível
  // via --pm-color, igual square/circle/cacto) — a distinção
  // branco/preto do PNG original não é preservada de propósito, pra
  // seguir o mesmo padrão das outras espécies de um só tom. Como nenhuma
  // linha tem face marcada, o rosto (olhos/sobrancelhas/boca) é
  // inventado dentro do domo (ver pergunta #rosto), igual baby-dino/
  // magnetic/cacto. As 5 luzes da franja (linha 10) viram rects à parte
  // (pm-ufo-light-1..5, cada uma com seu próprio atraso de animação) pra
  // piscarem em rodízio contínuo, tipo "chasing lights" de pista de
  // pouso (ver pm-ufo-light-blink no CSS) — nunca mexe na posição/
  // locomoção, só brilho.
  var UFO_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<rect class="pm-px" x="150" y="75" width="100" height="25"/>' +
    '<rect class="pm-px" x="100" y="100" width="200" height="25"/>' +
    '<rect class="pm-px" x="75" y="125" width="250" height="25"/>' +
    '<rect class="pm-px" x="75" y="150" width="250" height="25"/>' +
    '<rect class="pm-px" x="25" y="175" width="350" height="25"/>' +
    '<rect class="pm-px" x="0" y="200" width="400" height="25"/>' +
    '<rect class="pm-px" x="0" y="225" width="400" height="25"/>' +
    '<g class="pm-ufo-rim">' +
    '<rect class="pm-px" x="25" y="250" width="50" height="25"/>' +
    '<rect class="pm-ufo-light pm-ufo-light-1" x="75" y="250" width="25" height="25"/>' +
    '<rect class="pm-px" x="100" y="250" width="25" height="25"/>' +
    '<rect class="pm-ufo-light pm-ufo-light-2" x="125" y="250" width="25" height="25"/>' +
    '<rect class="pm-px" x="150" y="250" width="25" height="25"/>' +
    '<rect class="pm-ufo-light pm-ufo-light-3" x="175" y="250" width="50" height="25"/>' +
    '<rect class="pm-px" x="225" y="250" width="25" height="25"/>' +
    '<rect class="pm-ufo-light pm-ufo-light-4" x="250" y="250" width="25" height="25"/>' +
    '<rect class="pm-px" x="275" y="250" width="25" height="25"/>' +
    '<rect class="pm-ufo-light pm-ufo-light-5" x="300" y="250" width="25" height="25"/>' +
    '<rect class="pm-px" x="325" y="250" width="50" height="25"/>' +
    "</g>" +
    '<rect class="pm-px" x="75" y="275" width="250" height="25"/>' +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="140" y="135" width="35" height="10"/>' +
    '<rect class="pm-eyebrow pm-eyebrow-right" x="225" y="135" width="35" height="10"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="145" y="150" width="25" height="35"/>' +
    '<rect class="pm-eye" x="230" y="150" width="25" height="35"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="180" y="190" width="40" height="12"/>' +
    "</g>" +
    "</svg>";

  // Flutua livre, igual o ghost (ver canRollAcross/jumpArcHeight/
  // pickFreeFloatTarget/floatAdvance em mascot.js e species-movement.js,
  // compartilhados entre as duas espécies): nunca pousa de fato num
  // elemento-alvo, nunca toca o chão, nunca desmaia de verdade. Sem
  // throwWeight de propósito (mesma razão do ghost — a física de
  // arremesso dele ignora THROW_GRAVITY por completo). feetRatio:1
  // porque o viewBox preenche a caixa inteira, sem letterboxing.
  //
  // ufo: zumbido grave contínuo de fundo (como um motor/campo de força)
  // com bipes curtos e agudos por cima, em staccato — bem "rádio
  // alienígena", nada de melodia humana reconhecível.
  var ufo = {
    svg: UFO_SVG,
    feetRatio: 1,
    sound: {
      wave: "square",
      musicWave: "square",
      musicNoteDur: 0.08,
      music: {
        step: 0.2,
        lead: gridNotes([990, null, null, 660, null, null, null, 880, null, 740, null, null, null, null, 990, null], 0.2, 0.5),
        bass: [{ freq: 55, dur: 3.2, at: 0 }],
        loop: 16 * 0.2,
      },
      emerge: [
        { freq: 440, dur: 0.06, at: 0 },
        { freq: 880, dur: 0.08, at: 0.07 },
      ],
      jump: { style: "sweep", from: 500, to: 900, dur: 0.15, vol: 0.09 },
      land: null,
      grab: [
        { freq: 760, dur: 0.05, at: 0 },
        { freq: 520, dur: 0.1, at: 0.05 },
      ],
      step: null,
    },
  };



  // Grade de pixels fiel a sprites-ref/fish-in-bubble.png (16×16), célula de
  // 25 unidades: uma bolha d'água circular (anel escuro + água azul,
  // linhas 0-15) com um peixinho de perfil boiando lá dentro (silhueta
  // escura sólida, cabeça pra esquerda — só 1 olho marcado na arte,
  // branco, linhas 6-7/col4 — igual baby-dino, perfil só tem 1 olho de
  // verdade). O peixe é recortado em 2 grupos por coluna (nunca por cor
  // — nas linhas mais largas o corpo e a cauda são pixels contínuos no
  // PNG original, sem nenhuma lacuna real separando as partes, igual o
  // maxilar do baby-dino): "pm-fish-body" (cabeça+corpo, colunas 0-9) e
  // "pm-fish-tail" (nadadeira traseira, colunas 10-15) — o pivô da cauda
  // fica exatamente na borda entre os dois (col9/10), pra ela balançar
  // como uma dobradiça de verdade (ver pm-fish-tail-wag no CSS). Bolha
  // (anel+água, pm-px/pm-bubble-outline) é sempre azul, fixa — nunca
  // controlada por --pm-color; é o peixe (pm-fish-px) que usa a cor
  // escolhida, igual o corpo de qualquer outra espécie (ver as regras
  // de maior especificidade em page-mascot.css) — assim a identidade
  // visual da bolha nunca muda, e é o bicho lá dentro que se recolore.
  // Boca inventada (a arte não marca nenhuma, só o olho).
  var FISH_BUBBLE_SVG =
    '<svg class="pm-svg" viewBox="0 0 400 400">' +
    '<g class="pm-torso">' +
    '<rect class="pm-bubble-outline" x="125" y="0" width="150" height="25"/>' +
    '<rect class="pm-bubble-outline" x="75" y="25" width="50" height="25"/>' +
    '<rect class="pm-bubble-outline" x="275" y="25" width="50" height="25"/>' +
    '<rect class="pm-bubble-outline" x="50" y="50" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="325" y="50" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="25" y="75" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="350" y="75" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="25" y="100" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="350" y="100" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="0" y="125" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="375" y="125" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="0" y="150" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="375" y="150" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="0" y="175" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="375" y="175" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="0" y="200" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="375" y="200" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="0" y="225" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="375" y="225" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="0" y="250" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="375" y="250" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="25" y="275" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="350" y="275" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="25" y="300" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="350" y="300" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="50" y="325" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="325" y="325" width="25" height="25"/>' +
    '<rect class="pm-bubble-outline" x="75" y="350" width="50" height="25"/>' +
    '<rect class="pm-bubble-outline" x="275" y="350" width="50" height="25"/>' +
    '<rect class="pm-bubble-outline" x="125" y="375" width="150" height="25"/>' +
    '<rect class="pm-px" x="125" y="25" width="150" height="25"/>' +
    '<rect class="pm-px" x="75" y="50" width="100" height="25"/>' +
    '<rect class="pm-px" x="200" y="50" width="125" height="25"/>' +
    '<rect class="pm-px" x="50" y="75" width="100" height="25"/>' +
    '<rect class="pm-px" x="200" y="75" width="150" height="25"/>' +
    '<rect class="pm-px" x="50" y="100" width="50" height="25"/>' +
    '<rect class="pm-px" x="225" y="100" width="75" height="25"/>' +
    '<rect class="pm-px" x="325" y="100" width="25" height="25"/>' +
    '<rect class="pm-px" x="25" y="125" width="50" height="25"/>' +
    '<rect class="pm-px" x="250" y="125" width="25" height="25"/>' +
    '<rect class="pm-px" x="350" y="125" width="25" height="25"/>' +
    '<rect class="pm-px" x="25" y="150" width="25" height="25"/>' +
    // #peixe-sem-buraco: a coluna 4 (x=100), linhas 6-7 (y=150-200) não
    // tinha NENHUM rect — nem água nem peixe — só o próprio ".pm-eye"
    // (que mora dentro do grupo ".pm-fish", junto com o corpo) cobria
    // esse espaço. Como ".pm-fish" balança de um lado a outro sozinho
    // (ver pm-fish-swim no CSS), o olho se afastava dali e expunha um
    // buraco de verdade (fundo transparente da página, não água) bem no
    // formato do soquete do olho — agora a água cobre o espaço inteiro
    // por baixo, sempre, não importa pra onde o peixe nade.
    '<rect class="pm-px" x="100" y="150" width="25" height="25"/>' +
    '<rect class="pm-px" x="350" y="150" width="25" height="25"/>' +
    '<rect class="pm-px" x="25" y="175" width="25" height="25"/>' +
    '<rect class="pm-px" x="100" y="175" width="25" height="25"/>' +
    '<rect class="pm-px" x="325" y="175" width="50" height="25"/>' +
    '<rect class="pm-px" x="25" y="200" width="25" height="25"/>' +
    '<rect class="pm-px" x="350" y="200" width="25" height="25"/>' +
    '<rect class="pm-px" x="25" y="225" width="50" height="25"/>' +
    '<rect class="pm-px" x="250" y="225" width="25" height="25"/>' +
    '<rect class="pm-px" x="350" y="225" width="25" height="25"/>' +
    '<rect class="pm-px" x="25" y="250" width="75" height="25"/>' +
    '<rect class="pm-px" x="225" y="250" width="75" height="25"/>' +
    '<rect class="pm-px" x="325" y="250" width="50" height="25"/>' +
    '<rect class="pm-px" x="50" y="275" width="100" height="25"/>' +
    '<rect class="pm-px" x="175" y="275" width="175" height="25"/>' +
    '<rect class="pm-px" x="50" y="300" width="100" height="25"/>' +
    '<rect class="pm-px" x="200" y="300" width="150" height="25"/>' +
    '<rect class="pm-px" x="75" y="325" width="250" height="25"/>' +
    '<rect class="pm-px" x="125" y="350" width="150" height="25"/>' +
    // #peixe-sem-buraco-2: a água acima só preenchia as células que o
    // PNG original deixava livres (onde não tinha peixe desenhado) —
    // embaixo de todo o resto do CORPO/CAUDA do peixe (não só o olho,
    // ver o outro #peixe-sem-buraco logo acima) nunca existiu rect de
    // água nenhum, só o ".pm-fish-px" do peixe mesmo. Isso era
    // invisível com o peixe parado (o peixe cobre o próprio buraco),
    // mas ".pm-fish" balança de um lado a outro sozinho (pm-fish-swim) —
    // ao se afastar, expunha uma "cópia vazia" de boa parte da própria
    // silhueta (fundo transparente da página em vez de água). Os rects
    // abaixo preenchem o resto do interior da bolha com água de
    // verdade, por baixo do peixe inteiro, pra sempre ter algo sólido lá
    // não importa pra onde ele nade.
    '<rect class="pm-px" x="175" y="50" width="25" height="25"/>' +
    '<rect class="pm-px" x="150" y="75" width="50" height="25"/>' +
    '<rect class="pm-px" x="100" y="100" width="125" height="25"/>' +
    '<rect class="pm-px" x="300" y="100" width="25" height="25"/>' +
    '<rect class="pm-px" x="75" y="125" width="175" height="25"/>' +
    '<rect class="pm-px" x="275" y="125" width="75" height="25"/>' +
    '<rect class="pm-px" x="50" y="150" width="50" height="25"/>' +
    '<rect class="pm-px" x="125" y="150" width="225" height="25"/>' +
    '<rect class="pm-px" x="50" y="175" width="50" height="25"/>' +
    '<rect class="pm-px" x="125" y="175" width="200" height="25"/>' +
    '<rect class="pm-px" x="50" y="200" width="300" height="25"/>' +
    '<rect class="pm-px" x="75" y="225" width="175" height="25"/>' +
    '<rect class="pm-px" x="275" y="225" width="75" height="25"/>' +
    '<rect class="pm-px" x="100" y="250" width="125" height="25"/>' +
    '<rect class="pm-px" x="300" y="250" width="25" height="25"/>' +
    '<rect class="pm-px" x="150" y="275" width="25" height="25"/>' +
    '<rect class="pm-px" x="150" y="300" width="50" height="25"/>' +
    '<g class="pm-fish">' +
    '<g class="pm-fish-body">' +
    '<rect class="pm-fish-px" x="175" y="50" width="25" height="25"/>' +
    '<rect class="pm-fish-px" x="150" y="75" width="50" height="25"/>' +
    '<rect class="pm-fish-px" x="100" y="100" width="125" height="25"/>' +
    '<rect class="pm-fish-px" x="75" y="125" width="175" height="25"/>' +
    // #olho-nao-e-mais-buraco: antes faltava o pedaço x=100-125 aqui
    // (col4) de propósito — virava o "soquete" onde só o .pm-eye (que
    // se move sozinho seguindo o mouse, ver onEyeTrackMouseMove em
    // idle.js) aparecia. Como o olho se move e esse buraco ficava
    // sempre fixo no mesmo lugar, o olho "andava" mas o buraco não o
    // acompanhava — descolava completamente assim que o olho saísse
    // dali. Preenchendo o corpo por completo aqui (sem buraco nenhum),
    // o olho (agora de cor própria, diferente da do corpo) simplesmente
    // pinta por cima de onde quer que esteja, sem precisar de nenhum
    // soquete fixo.
    '<rect class="pm-fish-px" x="50" y="150" width="75" height="25"/>' +
    '<rect class="pm-fish-px" x="125" y="150" width="125" height="25"/>' +
    '<rect class="pm-fish-px" x="50" y="175" width="75" height="25"/>' +
    '<rect class="pm-fish-px" x="125" y="175" width="125" height="25"/>' +
    '<rect class="pm-fish-px" x="50" y="200" width="200" height="25"/>' +
    '<rect class="pm-fish-px" x="75" y="225" width="175" height="25"/>' +
    '<rect class="pm-fish-px" x="100" y="250" width="125" height="25"/>' +
    '<rect class="pm-fish-px" x="150" y="275" width="25" height="25"/>' +
    '<rect class="pm-fish-px" x="150" y="300" width="50" height="25"/>' +
    "</g>" +
    '<g class="pm-fish-tail">' +
    '<rect class="pm-fish-px" x="300" y="100" width="25" height="25"/>' +
    '<rect class="pm-fish-px" x="275" y="125" width="75" height="25"/>' +
    '<rect class="pm-fish-px" x="250" y="150" width="100" height="25"/>' +
    '<rect class="pm-fish-px" x="250" y="175" width="75" height="25"/>' +
    '<rect class="pm-fish-px" x="250" y="200" width="100" height="25"/>' +
    '<rect class="pm-fish-px" x="275" y="225" width="75" height="25"/>' +
    '<rect class="pm-fish-px" x="300" y="250" width="25" height="25"/>' +
    "</g>" +
    '<g class="pm-eyebrows">' +
    '<rect class="pm-eyebrow pm-eyebrow-left" x="88" y="138" width="35" height="10"/>' +
    "</g>" +
    '<g class="pm-eyes">' +
    '<rect class="pm-eye" x="100" y="150" width="25" height="50"/>' +
    "</g>" +
    '<rect class="pm-mouth" x="50" y="187" width="40" height="13"/>' +
    "</g>" +
    "</g>" +
    "</svg>";

  // Flutua livre, igual ghost/ufo (ver canRollAcross/jumpArcHeight/
  // pickFreeFloatTarget/floatAdvance em mascot.js e species-movement.js,
  // compartilhados entre as três espécies): nunca pousa de fato num
  // elemento-alvo, nunca toca o chão, nunca desmaia de verdade. Sem
  // throwWeight de propósito (mesma razão do ghost/ufo). feetRatio:1
  // porque o viewBox preenche a caixa inteira, sem letterboxing.
  //
  // fish-in-bubble: arpejo aquático suave (onda senoidal, bem líquido),
  // com um "glub" grave ocasional por cima — nada percussivo, tudo flui.
  var fishBubble = {
    svg: FISH_BUBBLE_SVG,
    feetRatio: 1,
    sound: {
      wave: "sine",
      musicWave: "sine",
      musicNoteDur: 0.3,
      music: {
        lead: gridNotes([330, null, 392, null, 440, null, 392, null, 330, null, 262, null, 330, null, null, null], 0.3, 0.6),
        bass: [{ freq: 131, dur: 2.8, at: 0 }],
        loop: 16 * 0.3,
      },
      emerge: [
        { freq: 440, dur: 0.1, at: 0 },
        { freq: 330, dur: 0.14, at: 0.08 },
      ],
      jump: { style: "sweep", from: 260, to: 440, dur: 0.2, vol: 0.09 },
      land: null,
      grab: [
        { freq: 392, dur: 0.1, at: 0 },
        { freq: 294, dur: 0.14, at: 0.08 },
      ],
      step: null,
    },
  };



  // feetRatio: fração da altura da caixa (de cima pra baixo) onde fica a
  // "linha dos pés" de cada espécie — usada no lugar do 38/44 fixo do
  // bichinho clássico (cujas pernas terminam a ~86% da altura). O square
  // e o circle ocupam a caixa quase inteira (sem pernas destacadas),
  // então os "pés" ficam bem na base (100%), senão afundariam
  // visualmente no elemento em que pisam.
  var SPECIES = {
    classic: classic,
    square: square,
    circle: circle,
    ghost: ghost,
    magnetic: magnetic,
    robot: robot,
    "baby-dino": babyDino,
    slime: slime,
    cacto: cacto,
    ufo: ufo,
    "fish-in-bubble": fishBubble,
  };


  // Registro global de instâncias ativas, usado pra feature #6 (bichinhos
  // de páginas/âncoras diferentes se "notarem" quando perto) e pro easter
  // egg do Konami Code (ver features/konami.js).
  var REGISTRY = (window.__pageMascotRegistry = window.__pageMascotRegistry || []);


  // ---- #34: pisca título/favicon da aba quando ele quer atenção e a
  // aba está em segundo plano. Compartilhado entre instâncias (só um
  // título/favicon por página), não por instância. ----
  var ATTENTION_FAVICON =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">' +
        '<circle cx="8" cy="8" r="7" fill="#f15b45"/></svg>'
    );
  var attentionOriginalTitle = null;
  var attentionOriginalFavicon = null;
  var attentionFaviconLink = null;
  var attentionBlinkOn = false;
  var attentionTimer = null;
  function attentionFavicon() {
    if (!attentionFaviconLink) {
      attentionFaviconLink = document.querySelector("link[rel~='icon']");
      if (!attentionFaviconLink) {
        attentionFaviconLink = document.createElement("link");
        attentionFaviconLink.rel = "icon";
        document.head.appendChild(attentionFaviconLink);
      }
      // getAttribute (não .href) pra não resolver um link sem href pra
      // URL da própria página — assim dá pra restaurar "sem favicon"
      // de verdade, em vez de apontar o favicon pra página inteira.
      attentionOriginalFavicon = attentionFaviconLink.getAttribute("href");
    }
    return attentionFaviconLink;
  }
  function setFaviconHref(href) {
    if (href == null) attentionFaviconLink.removeAttribute("href");
    else attentionFaviconLink.href = href;
  }
  function stopAttention() {
    clearTimeout(attentionTimer);
    attentionTimer = null;
    attentionBlinkOn = false;
    if (attentionOriginalTitle != null) document.title = attentionOriginalTitle;
    if (attentionFaviconLink) setFaviconHref(attentionOriginalFavicon);
    attentionOriginalTitle = null;
    attentionFaviconLink = null;
  }
  function attentionTick() {
    if (!document.hidden) {
      stopAttention();
      return;
    }
    attentionBlinkOn = !attentionBlinkOn;
    document.title = attentionBlinkOn ? "👀 " + attentionOriginalTitle : attentionOriginalTitle;
    setFaviconHref(attentionBlinkOn ? ATTENTION_FAVICON : attentionOriginalFavicon);
    attentionTimer = setTimeout(attentionTick, 900);
  }
  function requestAttention() {
    if (!document.hidden) return;
    if (attentionOriginalTitle == null) attentionOriginalTitle = document.title;
    attentionFavicon();
    if (!attentionTimer) attentionTick();
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) stopAttention();
  });


  function resolveEl(x) {
    if (!x) return null;
    if (typeof x === "string") return document.querySelector(x);
    if (x && x.nodeType === 1) return x;
    return null;
  }

  // Envolve o elemento marcado num wrapper nosso (position:relative +
  // isolation:isolate), pra: (1) o bichinho ter uma âncora de
  // posicionamento mesmo que o elemento original seja estático; (2) um
  // possível overflow:hidden no elemento original não cortar a espiada;
  // (3) o z-index negativo do estado escondido não vazar pra fora desse
  // elemento. O elemento original continua exatamente onde estava, só
  // ganha um pai novo — nenhum estilo dele é tocado além do cursor.
  function wrapAnchor(el) {
    var cs = getComputedStyle(el);
    var wrapperEl = document.createElement(/^(inline|none)/.test(cs.display) ? "span" : "div");
    wrapperEl.className = "pm-anchor";
    // "block" preserva a linha própria de um elemento-âncora que já era
    // block (não passa a flutuar ao lado de texto vizinho) — mas sem
    // largura própria, um <div> novo com display:block se estica pra
    // 100% do contêiner-pai (não do elemento-âncora), e o bichinho
    // escondido (posicionado via left:50% relativo a este wrapper)
    // acaba no meio dessa faixa larga demais em vez de atrás da âncora
    // de verdade. fit-content faz o wrapper se ajustar ao tamanho real
    // do que está dentro dele, preservando o acerto de block.
    if (/^(block|flex|grid|table|list-item)/.test(cs.display)) {
      wrapperEl.style.display = "block";
      wrapperEl.style.width = "fit-content";
    } else {
      wrapperEl.style.display = "inline-block";
    }
    el.parentNode.insertBefore(wrapperEl, el);
    wrapperEl.appendChild(el);
    return wrapperEl;
  }

  function elVisible(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }


  // ---- loop requestAnimationFrame nativo único, compartilhado por
  // todas as instâncias do mascote na página. Antes, cada instância
  // chamava requestAnimationFrame/cancelAnimationFrame nativas por
  // conta própria pra tocar sua própria locomoção (walkStep, jumpStep,
  // throwStep, magnetScatterStep etc.) — numa página com várias
  // instâncias (até maxInstances) isso virava uma pilha de chamadas
  // nativas concorrentes, uma por bichinho. Este módulo é um singleton
  // (estado de módulo, de propósito — compartilhado entre todas as
  // instâncias criadas na página, nunca injetado por instância) que
  // expõe scheduleFrame/cancelFrame com a mesma semântica de
  // requestAnimationFrame/cancelAnimationFrame nativas (uma única
  // chamada por registro; quem quiser continuar no frame seguinte
  // chama scheduleFrame de novo, exatamente como o código já fazia na
  // mão), mas por baixo mantém só um laço requestAnimationFrame nativo
  // rodando por vez pra página inteira. ----

  // Callbacks aguardando o próximo frame real, indexados pelo token
  // devolvido por scheduleFrame. "currentBatch" só existe enquanto
  // nativeTick está no meio de disparar os callbacks do frame atual —
  // serve pra cancelFrame conseguir remover dali também um callback
  // que ainda não teve sua vez nesse mesmo frame (igual
  // cancelAnimationFrame nativa cancelaria).
  var pending = new Map();
  var currentBatch = null;
  var nextToken = 1;
  var loopRunning = false;

  function nativeTick(ts) {
    // Tira uma cópia da lista atual e limpa o registro antes de
    // invocar — senão um callback que se reagenda pra "continuar" (o
    // padrão de todo mundo que chama scheduleFrame de novo de dentro de
    // si mesmo) entraria no mesmo Map que ainda estamos percorrendo e
    // acabaria disparando duas vezes no mesmo frame.
    currentBatch = pending;
    pending = new Map();
    currentBatch.forEach(function (callback) {
      callback(ts);
    });
    currentBatch = null;
    // Só reagenda a próxima rAF nativa se sobrou alguém registrado —
    // nunca deixa um loop nativo girando à toa sem nenhum callback
    // pendente.
    if (pending.size > 0) {
      requestAnimationFrame(nativeTick);
    } else {
      loopRunning = false;
    }
  }

  function scheduleFrame(callback) {
    var token = nextToken++;
    pending.set(token, callback);
    // Só chama a rAF nativa de verdade se ainda não houver um loop
    // nativo rodando — evita empilhar várias chamadas nativas quando
    // várias instâncias pedem um frame no mesmo tick de JS.
    if (!loopRunning) {
      loopRunning = true;
      requestAnimationFrame(nativeTick);
    }
    return token;
  }

  function cancelFrame(token) {
    if (token === null || token === undefined) return;
    pending.delete(token);
    // Se cancelFrame for chamado de dentro de outro callback do mesmo
    // frame (antes do alvo ter rodado), remove também do lote em
    // andamento — Map.forEach não visita uma entrada removida antes de
    // chegar nela, então isso cancela de fato, igual a nativa faria.
    if (currentBatch) currentBatch.delete(token);
  }


  // ---- áudio: tudo sintetizado na hora (osciladores 8-bit), sem nenhum
  // arquivo de música/som de terceiros. Só inicializa no primeiro clique
  // (gesto do usuário), por causa da autoplay policy dos navegadores.
  // "isMuted" é injetado (em vez de um "muted" próprio aqui) pra não
  // duplicar esse estado — quem manda nele é sempre a instância em
  // core/mascot.js (API pública setMuted/isMuted, persistência). ----
  function createAudioEngine(deps) {
    var SOUND = deps.sound;
    var musicNotes = deps.musicNotes;
    var musicEnabled = deps.musicEnabled;
    var volume = deps.volume;
    var isMuted = deps.isMuted;

    var audioCtx = null;
    // ---- #item1-áudio: GainNode central — tudo (sfx e trilha) passa por
    // ele antes do destino, em vez de cada tone()/sweep() calcular sua
    // própria fração do volume geral. setVolume() ajusta gain.value direto
    // (jeito "mais direto" com Web Audio); fadeIn/fadeOut (#item2) usam o
    // mesmo node com linearRampToValueAtTime pra não ter nenhum estalo. ----
    var masterGain = null;
    var musicPlaying = false;
    var musicTimer = null;
    var MUSIC_NOTE_DUR = SOUND.musicNoteDur || 0.16;
    // ---- musicNotes é uma opção pública (array de frequências) — um
    // array passado por engano com milhares de itens criaria um
    // OscillatorNode síncrono por item em scheduleMusic(), travando a aba
    // por vários segundos. Tamanho generoso o bastante pra qualquer
    // composição real (a trilha própria de cada espécie usa algumas
    // dezenas de notas), mas que corta o caso patológico. ----
    var MAX_MUSIC_NOTES = 200;
    if (musicNotes && musicNotes.length > MAX_MUSIC_NOTES) {
      musicNotes = musicNotes.slice(0, MAX_MUSIC_NOTES);
    }
    // ---- #item3-áudio: liga/desliga a variação rítmica sutil da trilha
    // depois de muito tempo de sessão acordada — ver setLongSession(),
    // chamada só por mascot.js (que é quem cronometra o "tempo acordado"). ----
    var longSession = false;

    function clampUnit(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v;
    }

    function ensureAudio() {
      if (isMuted()) return null;
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) {
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = volume;
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    }
    // ---- #item1-áudio: volume em tempo real, sem recriar a instância.
    // Clampa [0,1] e ignora valores inválidos. Se o AudioContext ainda
    // não existe (nenhum som tocou ainda), só guarda o valor — o próximo
    // ensureAudio() já cria o masterGain já nesse volume. ----
    function setVolume(v) {
      if (typeof v !== "number" || isNaN(v)) return volume;
      volume = clampUnit(v);
      if (masterGain && audioCtx) {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.value = volume;
      }
      return volume;
    }
    // ---- #item3-áudio: chamada por mascot.js quando a instância já está
    // "acordada" há tempo demais seguido (ver AWAKE_VARIATION_MS lá). ----
    function setLongSession(v) {
      longSession = !!v;
    }
    // ---- #item2-áudio: fade suave de volume ao emergir/esconder, pelo
    // próprio masterGain — sem nenhum corte abrupto perceptível. Chamadas
    // ANTES de qualquer som da própria transição (sfxEmerge/sfxSuck),
    // pra esse som nascer/morrer já dentro da rampa. ----
    function fadeIn(durationSeconds) {
      var ctx = ensureAudio();
      if (!ctx || !masterGain) return;
      var now = ctx.currentTime;
      var dur = typeof durationSeconds === "number" ? durationSeconds : 0.4;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(0, now);
      masterGain.gain.linearRampToValueAtTime(volume, now + dur);
    }
    function fadeOut(durationSeconds) {
      // Sem ensureAudio() aqui: se o áudio nunca chegou a iniciar (mudo,
      // ou nenhum som tocou ainda), não há nada pra desvanecer.
      if (!audioCtx || !masterGain) return;
      var now = audioCtx.currentTime;
      var dur = typeof durationSeconds === "number" ? durationSeconds : 0.35;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0, now + dur);
    }
    function tone(freq, dur, type, vol, when) {
      var ctx = ensureAudio();
      if (!ctx) return;
      var t0 = ctx.currentTime + (when || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || "square";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    function sweep(from, to, dur, vol, wave) {
      var ctx = ensureAudio();
      if (!ctx) return;
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = wave || "square";
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      gain.gain.setValueAtTime(vol || 0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    }
    // ---- toca uma lista de notas {freq,dur,at,wave?,vol?} da espécie,
    // cada uma na sua onda (ou na onda geral da espécie, se não disser
    // a sua própria) — usado por emerge/grab/land/jump "blip" ----
    function playNotes(list) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        tone(n.freq, n.dur, n.wave || SOUND.wave, n.vol, n.at || 0);
      }
    }
    function sfxEmerge() {
      playNotes(SOUND.emerge);
    }
    function sfxJump() {
      var j = SOUND.jump;
      if (!j) return;
      if (j.style === "blip") playNotes(j.notes);
      else sweep(j.from, j.to, j.dur, j.vol, SOUND.wave);
    }
    function sfxLand() {
      playNotes(SOUND.land);
    }
    function sfxGrab() {
      playNotes(SOUND.grab);
    }
    function sfxPipe() {
      sweep(520, 90, 0.42, 0.17, SOUND.wave);
    }
    function sfxSuck(durationSeconds) {
      sweep(240, 980, durationSeconds, 0.15, SOUND.wave);
    }
    function sfxBubble() {
      tone(900, 0.04, SOUND.wave, 0.07, 0);
    }
    function sfxStep() {
      var s = SOUND.step;
      if (!s) return;
      tone(s.min + Math.random() * (s.max - s.min), s.dur, SOUND.wave, 0.045, 0);
    }
    // ---- #item4-áudio: "batida de coração" de brincadeira (dois tons
    // graves próximos, "dum-dum") — reação de cansaço/emoção bem-humorada
    // depois de uma rajada de muitos pokes seguidos (ver mood.js). Usa o
    // próprio tone(), sem nenhum sistema de síntese à parte. ----
    function sfxHeartbeat() {
      tone(85, 0.09, "sine", 0.22, 0);
      tone(75, 0.11, "sine", 0.19, 0.16);
    }
    // ---- #item3-áudio: quando "longSession" está ligado (ver
    // setLongSession), cada nota da trilha ganha um leve desvio de tempo
    // (±25ms, offbeat sutil) e, de vez em quando, uma nota extra curtinha
    // logo depois — sutil o bastante pra não incomodar, mas dá aquele ar
    // de "craqueado"/relaxado de tanto tempo acordado. Sem efeito nenhum
    // enquanto longSession for false (comportamento de trilha de sempre). ----
    function jitteredAt(at) {
      if (!longSession) return at;
      return Math.max(0, at + (Math.random() - 0.5) * 0.05);
    }
    function maybeExtraNote(freq, at, dur, wave) {
      if (!longSession) return;
      if (Math.random() >= 0.12) return;
      tone(freq * 1.5, Math.max(0.05, dur * 0.4), wave, 0.025, at + dur * 0.55);
    }
    // ---- toca uma voz (lead ou baixo) da partitura da espécie, cada
    // nota na sua própria "at" (não numa grade uniforme) ----
    function playMusicVoice(list) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        var wave = n.wave || SOUND.musicWave;
        var at = jitteredAt(n.at);
        tone(n.freq, n.dur, wave, 0.05, at);
        maybeExtraNote(n.freq, at, n.dur, wave);
      }
    }
    function scheduleMusic() {
      if (!musicPlaying) return;
      var ctx = ensureAudio();
      if (!ctx) return;
      // musicNotes (API pública) sobrescreve a composição própria da
      // espécie por uma lista plana, numa grade uniforme — compatível
      // com versões anteriores, antes de existir lead+baixo por aqui.
      if (musicNotes) {
        for (var i = 0; i < musicNotes.length; i++) {
          var at = jitteredAt(i * MUSIC_NOTE_DUR);
          tone(musicNotes[i], MUSIC_NOTE_DUR * 0.85, SOUND.musicWave, 0.05, at);
          maybeExtraNote(musicNotes[i], at, MUSIC_NOTE_DUR * 0.85, SOUND.musicWave);
        }
        musicTimer = setTimeout(scheduleMusic, musicNotes.length * MUSIC_NOTE_DUR * 1000);
        return;
      }
      playMusicVoice(SOUND.music.lead);
      playMusicVoice(SOUND.music.bass);
      musicTimer = setTimeout(scheduleMusic, SOUND.music.loop * 1000);
    }
    function startMusic() {
      if (!musicEnabled || musicPlaying) return;
      ensureAudio();
      musicPlaying = true;
      scheduleMusic();
    }
    function stopMusic() {
      musicPlaying = false;
      clearTimeout(musicTimer);
    }
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js): além
    // de parar de reagendar a trilha (musicTimer, que senão continuaria
    // se re-chamando pra sempre sozinho), suspende o AudioContext em si
    // — suspend()/resume() nativos pausam o relógio de áudio inteiro,
    // então qualquer nota já agendada (tone/sweep com stop() programado)
    // continua exatamente de onde parou ao retomar, sem precisar
    // recalcular nada aqui. A trilha, por sua vez, recomeça sua própria
    // janela do zero (mesmo padrão do resto do arquivo), não tenta
    // retomar no meio da partitura. ----
    function pause() {
      clearTimeout(musicTimer);
      musicTimer = null;
      if (audioCtx && audioCtx.state === "running") audioCtx.suspend();
    }
    function resume() {
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
      if (musicPlaying && !musicTimer) scheduleMusic();
    }
    // ---- fecha o AudioContext de vez ao destruir a instância — sem isso,
    // cada mascote criado/destruído (ex. numa SPA recriando instâncias)
    // deixava pra trás um AudioContext aberto pra sempre; navegadores
    // limitam quantos contextos simultâneos existem (ex. ~6 no Chrome),
    // então algumas recriações bastam pra áudio de instâncias novas parar
    // de funcionar. close() é assíncrono (devolve Promise) — não há nada
    // a fazer com o resultado aqui, só garantir que foi chamado.
    //
    // O guard de `state !== "closed"` não é garantia suficiente: o
    // navegador pode fechar um AudioContext sozinho (ex. ao estourar o
    // limite de contextos simultâneos) bem entre essa checagem e a
    // chamada de close() logo abaixo, fazendo close() lançar uma
    // exceção SÍNCRONA (InvalidStateError), não uma Promise rejeitada —
    // só o catch() não pega isso, por isso o try/catch em volta. ----
    function destroy() {
      clearTimeout(musicTimer);
      musicTimer = null;
      musicPlaying = false;
      if (audioCtx && audioCtx.state !== "closed" && audioCtx.close) {
        try {
          audioCtx.close().catch(function () {});
        } catch (e) {}
      }
      audioCtx = null;
      masterGain = null;
    }

    return {
      ensureAudio: ensureAudio,
      tone: tone,
      sweep: sweep,
      sfxEmerge: sfxEmerge,
      sfxJump: sfxJump,
      sfxLand: sfxLand,
      sfxGrab: sfxGrab,
      sfxPipe: sfxPipe,
      sfxSuck: sfxSuck,
      sfxBubble: sfxBubble,
      sfxStep: sfxStep,
      sfxHeartbeat: sfxHeartbeat,
      startMusic: startMusic,
      stopMusic: stopMusic,
      setVolume: setVolume,
      fadeIn: fadeIn,
      fadeOut: fadeOut,
      setLongSession: setLongSession,
      pause: pause,
      resume: resume,
      destroy: destroy,
    };
  }



  // ---- balão de fala, com fila: duas reações quase simultâneas não se
  // cortam mais uma à outra, a segunda só aparece depois que a primeira
  // já teve tempo de ser lida. "sfxBubble" é injetado (vem do motor de
  // áudio da instância) em vez de importado, já que cada instância tem
  // o seu próprio, com o timbre da espécie. ----
  function createBubbleQueue(deps) {
    var bubbleEl = deps.bubbleEl;
    var sfxBubble = deps.sfxBubble;
    var attentionAlert = deps.attentionAlert;
    // ---- #acessibilidade: avisa mascot.js quando o balão aparece/some,
    // pra manter o aria-label do elemento raiz ("Mascote falando: ...")
    // em dia sem duplicar nenhum estado aqui — bubble.js continua sem
    // saber nada de aria/texto de outros idiomas, só repassa o texto
    // que já mostra. ----
    var onShow = deps.onShow;
    var onHide = deps.onHide;

    var bubbleTimer = null;
    var bubbleQueueTimer = null;
    var bubbleQueue = [];
    var bubbleBusy = false;
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js):
    // guarda só a duração do item atualmente exibido, pra poder
    // reiniciar sua janela de exibição + avanço de fila do zero ao
    // retomar, sem perder os itens ainda esperando em bubbleQueue. ----
    var currentItemMs = 0;

    function show(text, autoHideMs) {
      bubbleEl.textContent = text;
      bubbleEl.classList.add("pm-visible");
      sfxBubble();
      if (onShow) onShow(text);
      clearTimeout(bubbleTimer);
      if (autoHideMs) {
        bubbleTimer = setTimeout(function () {
          bubbleEl.classList.remove("pm-visible");
          if (onHide) onHide();
        }, autoHideMs);
      }
      // ---- #34: toda vez que ele tem algo a "dizer" com a aba em
      // segundo plano, pisca título/favicon até alguém voltar a ver ----
      if (attentionAlert) requestAttention();
    }
    function hide() {
      clearTimeout(bubbleTimer);
      bubbleEl.classList.remove("pm-visible");
      if (onHide) onHide();
    }
    // ---- #diálogo: balão com dois botões (ex. "sim"/"não") em vez de só
    // texto — usado pelo sistema de afeto (ver affection.js) pra perguntar
    // algo e reagir à resposta, sem precisar de nenhum componente de UI
    // novo: mesmo elemento ".pm-bubble", mesmas cores/bordas retas, só com
    // ".pm-bubble-text" + dois <button> dentro em vez de só texto solto.
    // Não entra na fila (bubbleQueue) — é uma pergunta pontual que espera
    // clique, não teria sentido ser substituída sozinha por outra fala
    // depois de alguns segundos. Fica visível até o usuário escolher.
    function choice(text, yesLabel, noLabel, onChoice) {
      clearTimeout(bubbleTimer);
      bubbleEl.textContent = "";
      var textEl = document.createElement("div");
      textEl.className = "pm-bubble-text";
      textEl.textContent = text;
      var choicesEl = document.createElement("div");
      choicesEl.className = "pm-bubble-choices";
      var yesBtn = document.createElement("button");
      yesBtn.type = "button";
      yesBtn.className = "pm-bubble-btn";
      yesBtn.textContent = yesLabel;
      var noBtn = document.createElement("button");
      noBtn.type = "button";
      noBtn.className = "pm-bubble-btn";
      noBtn.textContent = noLabel;
      function respond(value) {
        yesBtn.onclick = null;
        noBtn.onclick = null;
        hide();
        if (onChoice) onChoice(value);
      }
      yesBtn.onclick = function (e) {
        e.stopPropagation();
        respond(true);
      };
      noBtn.onclick = function (e) {
        e.stopPropagation();
        respond(false);
      };
      choicesEl.appendChild(yesBtn);
      choicesEl.appendChild(noBtn);
      bubbleEl.appendChild(textEl);
      bubbleEl.appendChild(choicesEl);
      bubbleEl.classList.add("pm-visible");
      sfxBubble();
      if (onShow) onShow(text);
      if (attentionAlert) requestAttention();
    }
    function processQueue() {
      if (bubbleBusy || !bubbleQueue.length) return;
      bubbleBusy = true;
      var item = bubbleQueue.shift();
      currentItemMs = item.ms;
      show(item.text, item.ms);
      clearTimeout(bubbleQueueTimer);
      bubbleQueueTimer = setTimeout(function () {
        bubbleBusy = false;
        processQueue();
      }, item.ms + 150);
    }
    function queue(text, autoHideMs) {
      if (!text) return;
      if (bubbleQueue.length >= 4) bubbleQueue.shift();
      bubbleQueue.push({ text: text, ms: autoHideMs || 1500 });
      processQueue();
    }
    function destroy() {
      clearTimeout(bubbleTimer);
      clearTimeout(bubbleQueueTimer);
    }
    // ---- pausa/retomada completa: enquanto invisível, para de avançar
    // a fila (que senão continuaria tocando sfxBubble/piscando o título
    // pra ninguém ver) — os itens que ainda não foram mostrados ficam
    // parados em bubbleQueue, intactos. O item JÁ em exibição (se
    // houver) congela na tela; ao retomar, sua janela de exibição +
    // avanço de fila recomeça do zero (currentItemMs), não tenta
    // calcular quanto tempo já tinha passado. ----
    function pause() {
      clearTimeout(bubbleTimer);
      clearTimeout(bubbleQueueTimer);
    }
    function resume() {
      if (!bubbleBusy) return;
      bubbleTimer = setTimeout(function () {
        bubbleEl.classList.remove("pm-visible");
        if (onHide) onHide();
      }, currentItemMs);
      bubbleQueueTimer = setTimeout(function () {
        bubbleBusy = false;
        processQueue();
      }, currentItemMs + 150);
    }

    return { show: show, hide: hide, queue: queue, choice: choice, pause: pause, resume: resume, destroy: destroy };
  }


  // ---- #11/#2: expressões (boca) e o acúmulo de "saco cheio" de quem
  // é cutucado demais, rápido demais. Isolado do resto do createMascot()
  // porque é puro estado de humor, sem depender de locomoção, áudio ou
  // balão de fala — só precisa do próprio elemento do mascote. ----
  function createMoodController(deps) {
    var mascot = deps.mascot;
    var audio = deps.audio;

    var pokeTimestamps = [];
    var annoyedTimer = null;
    // ---- #item4-áudio: "batida de coração" de brincadeira depois de uma
    // rajada de muitos pokes/cliques bem rápidos seguidos — reaproveita a
    // própria janela de timestamps de "saco cheio" acima (já filtrada pra
    // <8s), só olhando uma fatia mais curta (5s) e um limiar mais alto.
    // "heartbeatFired" garante um disparo só por rajada: ele só pode
    // disparar de novo depois que a contagem recente cair abaixo do
    // limiar de novo (a rajada "esfriou"). ----
    var heartbeatFired = false;
    var HEARTBEAT_WINDOW_MS = 5000;
    var HEARTBEAT_POKE_THRESHOLD = 8;

    function setMouth(mood) {
      mascot.classList.remove("pm-mood-happy", "pm-mood-sad", "pm-mood-surprised");
      if (mood && mood !== "neutral") mascot.classList.add("pm-mood-" + mood);
    }

    function clearAnnoyed() {
      mascot.classList.remove("pm-annoyed");
      setMouth("neutral");
    }

    // ---- #2: fica "de saco cheio" se cutucado demais, rápido demais ----
    function registerPoke() {
      var now = performance.now();
      pokeTimestamps.push(now);
      pokeTimestamps = pokeTimestamps.filter(function (ts) {
        return now - ts < 8000;
      });
      var recentCount = pokeTimestamps.filter(function (ts) {
        return now - ts < HEARTBEAT_WINDOW_MS;
      }).length;
      if (recentCount >= HEARTBEAT_POKE_THRESHOLD) {
        if (!heartbeatFired && audio && typeof audio.sfxHeartbeat === "function") {
          audio.sfxHeartbeat();
        }
        heartbeatFired = true;
      } else {
        heartbeatFired = false;
      }
      if (pokeTimestamps.length >= 3) {
        mascot.classList.add("pm-annoyed");
        setMouth("sad");
        clearTimeout(annoyedTimer);
        annoyedTimer = setTimeout(clearAnnoyed, 4000);
        return true;
      }
      setMouth("surprised");
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 500);
      return false;
    }

    function destroy() {
      clearTimeout(annoyedTimer);
    }
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js): só
    // o annoyedTimer precisa — nada mais aqui depende de relógio
    // enquanto invisível. Ao retomar, se ainda estiver "de saco cheio"
    // (classe ainda presente), reinicia a janela completa de 4s do
    // zero, em vez de tentar lembrar quanto já tinha passado. ----
    function pause() {
      clearTimeout(annoyedTimer);
      annoyedTimer = null;
    }
    function resume() {
      if (mascot.classList.contains("pm-annoyed")) {
        clearTimeout(annoyedTimer);
        annoyedTimer = setTimeout(clearAnnoyed, 4000);
      }
    }

    return { setMouth: setMouth, registerPoke: registerPoke, pause: pause, resume: resume, destroy: destroy };
  }


  // ---- locomoção "própria" por espécie ----
  // Isolado do resto do createMascot(): aqui mora só o "como esta
  // espécie específica avança no chão", nunca o laço principal de
  // caminhada/pulo/queda (esse continua em mascot.js, por depender de
  // state/edge/rafId compartilhados com drag, modo foto, volta pra casa
  // etc.). "size"/"SPEED"/a borda atual (edge.y) mudam fora daqui (ex:
  // setSize()), por isso entram como getters (getSize/getSpeed/getEdgeY)
  // em vez de valor fixo — sempre leem o valor atual da instância.
  function createSpeciesMovement(deps) {
    var mascot = deps.mascot;
    var mascotSvg = deps.mascotSvg;
    var speciesTorso = deps.speciesTorso;
    var dinoTailEl = deps.dinoTailEl;
    var circleSpinEl = deps.circleSpinEl;
    var slimeBodyEl = deps.slimeBodyEl;
    var cactoBodyEl = deps.cactoBodyEl;
    var species = deps.species;
    var speciesDef = deps.speciesDef;
    var pos = deps.pos;
    var getSize = deps.getSize;
    var getSpeed = deps.getSpeed;
    var getEdgeY = deps.getEdgeY;
    // #circle-marca-de-pneu: função opcional (ver impact-effects.js) — os
    // testes puros deste módulo (test/species-movement.test.js) não a
    // injetam, por isso todo uso abaixo é condicional (if (spawnTireMark)).
    var spawnTireMark = deps.spawnTireMark;

    function randomFrom(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }
    function clamp(v, min, max) {
      return Math.max(min, Math.min(max, v));
    }

    // Ponto único que decide como a posição avança a cada quadro andado.
    // Pro bichinho clássico, continua sendo a reta de sempre (velocidade
    // constante); outras espécies plugam seu próprio jeito de andar
    // aqui, sem precisar duplicar o resto do laço (pausas, tropeço,
    // "lendo", decisão de pular etc., que continuam os mesmos pra todo
    // mundo).
    function advance(dx, dist, dt) {
      if (species === "square") {
        squareAdvance(dx, dist, dt);
        return;
      }
      if (species === "circle") {
        circleAdvance(dx, dist, dt);
        return;
      }
      if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") {
        floatAdvance(dx, dist, dt);
        return;
      }
      if (species === "robot") {
        robotAdvance(dx, dist, dt);
        return;
      }
      if (species === "slime") {
        slimeAdvance(dx, dist, dt);
        return;
      }
      if (species === "cacto") {
        cactoAdvance(dx, dist, dt);
        return;
      }
      pos.x += (dx / dist) * getSpeed() * dt;
      pos.y = getEdgeY();
      if (species === "baby-dino") babyDinoTailUpdate(dx, dt);
    }

    // Cauda do baby-dino: balança com atraso tipo pêndulo, reagindo à
    // direção do movimento (não é física de verdade, só uma interpolação
    // suave em direção a um ângulo-alvo — mesmo espírito das outras
    // "físicas" do pacote). Só atua achando um ângulo-alvo oposto à
    // direção andada; a volta ao repouso é a animação CSS idle (ver
    // pm-dino-tail-idle), que assume assim que .pm-walking sai da classe.
    var dinoTailAngle = 0;
    function babyDinoTailUpdate(dx, dt) {
      if (!dinoTailEl) return;
      var targetAngle = dx > 0 ? -16 : 16;
      dinoTailAngle += (targetAngle - dinoTailAngle) * Math.min(1, dt * 6);
      dinoTailEl.style.transform = "rotate(" + dinoTailAngle.toFixed(2) + "deg)";
    }
    function babyDinoClearTail() {
      if (species !== "baby-dino" || !dinoTailEl) return;
      dinoTailAngle = 0;
      dinoTailEl.style.transform = "";
    }

    // #rola-ou-pula: decide se uma troca de elemento pode ser feita
    // rolando no chão (só pra espécies com roll:true, lacuna pequena e
    // no mesmo nível) em vez do arco aéreo comum.
    function canRollAcross(fromX, fromY, dest) {
      // ghost/ufo/fish-in-bubble nunca "pulam" de um elemento pro outro —
      // flutuam livre por qualquer ponto da tela, então toda troca de
      // alvo continua dentro do próprio WALKING/floatAdvance (ver mais
      // abaixo), nunca vira um arco aéreo de verdade.
      if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return true;
      if (!speciesDef.roll) return false;
      return Math.abs(dest.y - fromY) < 40 && Math.abs(dest.x - fromX) < getSize() * 5;
    }

    // ---- "square": sorteia um estilo de locomoção (tombo, deslize com
    // squash-and-stretch, ou pulinhos) a cada novo trecho de caminhada ----
    var squareStyle = null;
    var squareElapsed = 0;
    var squareTumblePhase = "pause"; // "pause" | "flip"
    var squareTumblePhaseElapsed = 0;
    var squareTumbleStepX0 = 0;
    var squareTumbleStepSize = 0;
    var squareTumbleDir = 1;
    var SQUARE_TUMBLE_FLIP_S = 0.26;
    var SQUARE_TUMBLE_PAUSE_S = 0.16;
    // Ângulo acumulado do cubo, nunca resetado a cada tombo (só quando
    // uma interrupção de verdade acontece, ver squareClearVisual) — é
    // isso que faz os 90° de cada tombo emendarem um no outro (0→90→
    // 180→270→360...) em vez de "despausar" de volta pra 0° toda vez,
    // o que antes criava um pulo seco e nada fluido a cada passo.
    var squareRotationDeg = 0;
    var squareFlipStartDeg = 0;
    var squareSettleTimer = null;
    function squareBeginSegment() {
      squareStyle = randomFrom(["tumble", "slide", "bounce"]);
      squareElapsed = 0;
      squareTumblePhase = "pause";
      squareTumblePhaseElapsed = 0;
      clearTimeout(squareSettleTimer);
      var normalizedDeg = ((squareRotationDeg % 360) + 360) % 360;
      if (squareStyle !== "tumble" && normalizedDeg !== 0) {
        // "slide" e "bounce" nunca foram pensados pra um cubo tombado —
        // ficar deslizando/pulando de lado ou de cabeça pra baixo parece
        // quebrado. Só o "tumble" carrega a rotação de um passo pro
        // outro; os outros dois assentam de volta no upright, suave
        // (sem pulo seco), antes de começar.
        squareRotationDeg = 0;
        mascotSvg.style.transition = "transform 0.2s ease-out";
        mascotSvg.style.transform = squareFacingTransform(0);
        squareSettleTimer = setTimeout(function () {
          mascotSvg.style.transition = "";
        }, 210);
      } else {
        mascotSvg.style.transition = "";
        mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
      }
      speciesTorso.style.transform = "";
    }
    // Só pra interrupções de verdade (pulo, queda, dormir, arrasto, modo
    // foto, dança): aí sim faz sentido voltar pro upright de uma vez,
    // porque o personagem já vai sumir numa animação bem diferente.
    function squareClearVisual() {
      if (species !== "square") return;
      squareRotationDeg = 0;
      mascotSvg.style.transform = "";
      speciesTorso.style.transform = "";
    }
    // Parar de andar (dist<3 no walkStep) é decidido só pela distância em
    // X — pode acontecer bem no meio de um tombo, com squareRotationDeg
    // num ângulo torto (ex: 87.7°, não múltiplo de 90). Se um espelhamento
    // de direção (facing) acontecer depois, nesse ângulo torto, o "flip"
    // vira um pulo visual de verdade (reflexão não combina com rotação
    // arbitrária — ver nota de matemática). Por isso, toda vez que para,
    // arredonda suavemente pro múltiplo de 90 mais próximo antes de poder
    // virar de direção de novo (mesma técnica do circleSettleFlat).
    function squareSettleUpright() {
      var nearest = Math.round(squareRotationDeg / 90) * 90;
      if (nearest === squareRotationDeg) return;
      squareRotationDeg = nearest;
      mascotSvg.style.transition = "transform 0.15s ease-out";
      mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
      clearTimeout(squareSettleTimer);
      squareSettleTimer = setTimeout(function () {
        mascotSvg.style.transition = "";
      }, 160);
    }
    // Os olhos giram junto com o corpo (não se contra-rotacionam), por
    // isso basta girar o .pm-svg inteiro — sem tratamento especial pros
    // olhos. O flip de direção (scaleX, normalmente por CSS via
    // .pm-facing-left) precisa entrar nessa mesma string porque um
    // transform inline sempre ganha da classe CSS.
    function squareFacingTransform(deg) {
      var flip = mascot.classList.contains("pm-facing-left") ? -1 : 1;
      return "scaleX(" + flip + ") rotate(" + deg + "deg)";
    }
    function squareAdvance(dx, dist, dt) {
      var size = getSize();
      var SPEED = getSpeed();
      var edgeY = getEdgeY();
      var dir = dx > 0 ? 1 : -1;
      squareElapsed += dt;
      if (squareStyle === "tumble") {
        if (squareTumblePhase === "pause") {
          pos.y = edgeY;
          mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
          squareTumblePhaseElapsed += dt;
          if (squareTumblePhaseElapsed >= SQUARE_TUMBLE_PAUSE_S) {
            squareTumblePhase = "flip";
            squareTumblePhaseElapsed = 0;
            squareTumbleDir = dir;
            squareTumbleStepX0 = pos.x;
            squareTumbleStepSize = Math.min(size, dist);
            squareFlipStartDeg = squareRotationDeg;
          }
        } else {
          squareTumblePhaseElapsed += dt;
          var tt = clamp(squareTumblePhaseElapsed / SQUARE_TUMBLE_FLIP_S, 0, 1);
          var deg = squareFlipStartDeg + squareTumbleDir * tt * 90;
          var lift = Math.sin(tt * Math.PI) * size * 0.14;
          pos.x = squareTumbleStepX0 + squareTumbleDir * tt * squareTumbleStepSize;
          pos.y = edgeY - lift;
          mascotSvg.style.transform = squareFacingTransform(deg);
          if (tt >= 1) {
            squareRotationDeg = squareFlipStartDeg + squareTumbleDir * 90;
            squareTumblePhase = "pause";
            squareTumblePhaseElapsed = 0;
          }
        }
        return;
      }
      if (squareStyle === "bounce") {
        pos.x += dir * SPEED * 0.85 * dt;
        var hopT = (squareElapsed % 0.36) / 0.36;
        pos.y = edgeY - Math.abs(Math.sin(hopT * Math.PI)) * size * 0.22;
        // "bounce" e "slide" nunca giram (squareRotationDeg fica em 0
        // aqui), mas o flip de direção (pm-facing-left) ainda pode mudar
        // no meio do trecho — sem reescrever isso a cada quadro feito a
        // "pause" do tumble acima, o cubo ficava "emperrado" virado pro
        // lado antigo até o próximo segmento recomeçar.
        mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
      } else {
        // "slide": squash-and-stretch ancorado na base (ver
        // transform-origin de .pm-torso no CSS) — sem rotação nem salto.
        pos.x += dir * SPEED * dt;
        pos.y = edgeY;
        var cycleT = (squareElapsed % 0.5) / 0.5;
        var squash = Math.sin(cycleT * Math.PI * 2);
        speciesTorso.style.transform = "scale(" + (1 + squash * 0.18) + "," + (1 - squash * 0.18) + ")";
        mascotSvg.style.transform = squareFacingTransform(squareRotationDeg);
      }
    }
    // Trava a direção durante o tombo do square (ver walkStep/
    // edgePeekWalkStep em mascot.js): virar no meio de uma rotação em
    // andamento é um espelhamento que nenhuma rotação pura consegue
    // disfarçar (vira um pulo visual) — só reavalia pra onde ele está
    // olhando na pausa entre um tombo e outro.
    function isSquareTumbleFlip() {
      return species === "square" && squareStyle === "tumble" && squareTumblePhase === "flip";
    }
    // #square-squash-pouso: reação de impacto própria do square ao pousar
    // de um pulo em arco ALTO (lacuna grande demais pra rolar — ver
    // SQUARE_SQUASH_DIST_RATIO em mascot.js, que decide o que conta como
    // "alto" a partir da distância do próprio pulo). Só a classe
    // (pm-squashing); a animação de squash-and-stretch (achata e volta à
    // forma normal) mora no CSS, aplicada em .pm-torso — mesmo elemento
    // que o estilo "slide" da locomoção normal já usa pra squash/stretch,
    // então os dois nunca competem ao mesmo tempo (o squash de impacto só
    // acontece bem no instante do pouso, antes de qualquer novo trecho de
    // caminhada decidir um squareStyle).
    var squareSquashTimer = null;
    function squareSquashImpact() {
      if (species !== "square") return;
      clearTimeout(squareSquashTimer);
      mascot.classList.remove("pm-squashing");
      // Força reflow pra garantir que reiniciar a classe reinicie a
      // animação CSS mesmo se, por algum motivo, dois impactos
      // acontecessem bem próximos um do outro.
      void mascot.offsetWidth;
      mascot.classList.add("pm-squashing");
      squareSquashTimer = setTimeout(function () {
        mascot.classList.remove("pm-squashing");
      }, 340);
    }

    // ---- "circle": gira continuamente proporcional à distância andada,
    // feito rodinha de verdade (ângulo = distância / raio). Só o disco
    // (.pm-circle-spin) gira — os olhos (.pm-eyes, fora dessa camada)
    // ficam sempre retos pro observador, sem contra-rotação nenhuma. ----
    var circleRotationDeg = 0;
    var circleSettleTimer = null;
    function spinByDelta(dxMove) {
      circleRotationDeg += (dxMove / (getSize() / 2)) * (180 / Math.PI);
      if (circleSpinEl) circleSpinEl.style.transform = "rotate(" + circleRotationDeg + "deg)";
    }
    // Ao parar de rolar, assenta suavemente no múltiplo de 90° mais perto
    // (o disco é um octógono por retângulos, não um círculo de verdade —
    // uma aresta "chata" alinhada ao eixo garante o mesmo contato com o
    // chão sempre; parado num ângulo qualquer, os "cantos" do octógono
    // alcançam um pouco mais longe que as arestas e ele podia assentar
    // uns pixels fora do lugar). A transição CSS curta também deixa a
    // parada mais fluida em vez de simplesmente travar onde estava.
    function circleSettleFlat() {
      if (!circleSpinEl) return;
      circleRotationDeg = Math.round(circleRotationDeg / 90) * 90;
      circleSpinEl.style.transition = "transform 0.22s ease-out";
      circleSpinEl.style.transform = "rotate(" + circleRotationDeg + "deg)";
      clearTimeout(circleSettleTimer);
      circleSettleTimer = setTimeout(function () {
        if (circleSpinEl) circleSpinEl.style.transition = "";
      }, 230);
    }
    // #circle-marca-de-pneu: a cada CIRCLE_TIRE_MARK_DIST px rolados de
    // verdade (não em linha reta de qualquer espécie — só enquanto
    // circleAdvance roda), deixa uma marquinha sutil na borda em que está
    // pisando (edge.y/pos.y, igual o resto da física do circle), que some
    // sozinha via CSS (ver spawnTireMark em impact-effects.js).
    var circleDistSinceMark = 0;
    var CIRCLE_TIRE_MARK_DIST = 90; // px — ~2 voltas da rodinha no tamanho padrão (44px)
    function circleAdvance(dx, dist, dt) {
      var move = (dx > 0 ? 1 : -1) * getSpeed() * dt;
      pos.x += move;
      pos.y = getEdgeY();
      spinByDelta(move);
      if (spawnTireMark) {
        circleDistSinceMark += Math.abs(move);
        if (circleDistSinceMark >= CIRCLE_TIRE_MARK_DIST) {
          circleDistSinceMark = 0;
          spawnTireMark(pos.x + getSize() / 2, pos.y + getSize());
        }
      }
    }

    // ---- espécies que flutuam livre (ghost, ufo): deslizam mais devagar
    // (efeito flutuante) e somam um balanço vertical senoidal contínuo em
    // cima de edge.y — nunca grudam numa linha fixa feito os outros,
    // mesmo parado o bob não para (ver walkStep: o "dist < 3" que encerra
    // o trecho olha só a distância em X, então o bob em Y não atrapalha a
    // chegada). Compartilhada entre as duas espécies: nenhuma tem motivo
    // pra flutuar diferente da outra. ----
    var floatBobPhase = 0;
    function floatAdvance(dx, dist, dt) {
      pos.x += (dx > 0 ? 1 : -1) * getSpeed() * 0.7 * dt;
      floatBobPhase += dt;
      pos.y = getEdgeY() + Math.sin(floatBobPhase * 2.2) * getSize() * 0.12;
    }

    // ---- "robot": passos discretos e secos — para (pausa) num ponto
    // fixo, dá um "passo" rápido (teleporta um pedaço curto), para de
    // novo — nada de deslizar suave feito as outras espécies. ----
    var robotStepPhase = "pause";
    var robotStepElapsed = 0;
    var robotStepX0 = 0;
    var robotStepDir = 1;
    var robotStepSize = 0;
    var ROBOT_PAUSE_S = 0.2;
    var ROBOT_STEP_S = 0.12;
    function robotBeginSegment() {
      robotStepPhase = "pause";
      robotStepElapsed = 0;
    }
    function robotAdvance(dx, dist, dt) {
      pos.y = getEdgeY();
      robotStepElapsed += dt;
      if (robotStepPhase === "pause") {
        if (robotStepElapsed >= ROBOT_PAUSE_S) {
          robotStepPhase = "step";
          robotStepElapsed = 0;
          robotStepDir = dx > 0 ? 1 : -1;
          robotStepX0 = pos.x;
          robotStepSize = Math.min(getSize() * 0.4, dist);
        }
      } else {
        var tt = clamp(robotStepElapsed / ROBOT_STEP_S, 0, 1);
        pos.x = robotStepX0 + robotStepDir * tt * robotStepSize;
        if (tt >= 1) {
          robotStepPhase = "pause";
          robotStepElapsed = 0;
        }
      }
    }

    // ---- "slime": anda tipo lagarta (inchworm) — a frente estica pra
    // longe (scaleX, sem mover pos.x ainda) e só depois a parte de trás
    // "catch up" (pos.x avança de verdade enquanto o corpo encolhe de
    // volta ao normal), alternando sem parar. Só "pm-slime-body" (o
    // contorno da geleia) recebe esse esticão — olhos/sobrancelhas/boca
    // ficam FORA desse grupo (mas dentro do "pm-torso" comum, igual o
    // circle faz com pm-circle-spin), então nunca deformam, só
    // acompanham o mouse normalmente. transform-origin fica na borda
    // "de trás" (0% local, ver CSS) — com o espelhamento de direção já
    // aplicado no .pm-svg inteiro, essa borda sempre corresponde à
    // traseira de verdade, não importa pra que lado ele anda.
    var slimeStepPhase = "reach"; // "reach" (estica, sem avançar) | "pull" (encolhe, avança de verdade)
    var slimeStepElapsed = 0;
    var slimeStepX0 = 0;
    var slimeStepSize = 0;
    var slimeStepDir = 1;
    var SLIME_REACH_S = 0.22;
    var SLIME_PULL_S = 0.16;
    var SLIME_STRETCH = 0.45; // scaleX vai de 1 até 1+SLIME_STRETCH e volta
    function slimeBeginSegment() {
      slimeStepPhase = "reach";
      slimeStepElapsed = 0;
    }
    function slimeAdvance(dx, dist, dt) {
      pos.y = getEdgeY();
      if (!slimeBodyEl) return;
      var size = getSize();
      var dir = dx > 0 ? 1 : -1;
      slimeStepElapsed += dt;
      if (slimeStepPhase === "reach") {
        var tt = clamp(slimeStepElapsed / SLIME_REACH_S, 0, 1);
        slimeBodyEl.style.transform = "scaleX(" + (1 + tt * SLIME_STRETCH) + ")";
        if (tt >= 1) {
          slimeStepPhase = "pull";
          slimeStepElapsed = 0;
          slimeStepDir = dir;
          slimeStepX0 = pos.x;
          slimeStepSize = Math.min(size * SLIME_STRETCH, dist);
        }
      } else {
        var ttPull = clamp(slimeStepElapsed / SLIME_PULL_S, 0, 1);
        pos.x = slimeStepX0 + slimeStepDir * ttPull * slimeStepSize;
        slimeBodyEl.style.transform = "scaleX(" + (1 + (1 - ttPull) * SLIME_STRETCH) + ")";
        if (ttPull >= 1) {
          slimeStepPhase = "reach";
          slimeStepElapsed = 0;
        }
      }
    }
    function slimeClearVisual() {
      if (species !== "slime") return;
      slimeStepPhase = "reach";
      slimeStepElapsed = 0;
      if (slimeBodyEl) slimeBodyEl.style.transform = "";
    }
    // #slime-splat: cutucar achata bastante por um instante — só a
    // classe (pm-splatting); a animação de squash-and-stretch exagerado
    // mora no CSS, aplicada no mesmo "pm-slime-body" da locomoção (sem
    // conflito: a cutucada nunca acontece enquanto STATE.WALKING segue
    // escrevendo o mesmo transform via JS — vira um pulo logo em
    // seguida, igual square/squareSquashImpact).
    var slimeSplatTimer = null;
    function slimeSplatImpact() {
      if (species !== "slime") return;
      clearTimeout(slimeSplatTimer);
      mascot.classList.remove("pm-splatting");
      void mascot.offsetWidth;
      mascot.classList.add("pm-splatting");
      slimeSplatTimer = setTimeout(function () {
        mascot.classList.remove("pm-splatting");
      }, 360);
    }

    // #bubble-squeeze: cutucar com força achata a bolha inteira (anel +
    // água + peixe, já que a classe anima .pm-torso, que é quem engloba
    // tudo) por um instante, como se quase estourasse — mesma técnica do
    // slime acima, nunca estoura de verdade, só volta à forma normal.
    var bubbleSqueezeTimer = null;
    function bubbleSqueezeImpact() {
      if (species !== "fish-in-bubble") return;
      clearTimeout(bubbleSqueezeTimer);
      mascot.classList.remove("pm-bubble-squeezing");
      void mascot.offsetWidth;
      mascot.classList.add("pm-bubble-squeezing");
      bubbleSqueezeTimer = setTimeout(function () {
        mascot.classList.remove("pm-bubble-squeezing");
      }, 400);
    }

    // ---- cacto: "pulinho enraizado" — nunca desliza nem se inclina,
    // fica plantado. Duas fases: "charge" (se agacha no lugar, sem
    // avançar nada — como se tomasse impulso a partir das raízes) e
    // "hop" (avança de verdade num arco baixo, esticando de volta à
    // forma normal até pousar em pé, exatamente no fim da fase). O
    // esticão/agachamento vive isolado em pm-cacto-body (igual
    // pm-slime-body) — nunca deforma olhos/boca. ----
    var cactoPhase = "charge";
    var cactoElapsed = 0;
    var cactoHopX0 = 0;
    var cactoHopDir = 1;
    var cactoHopDist = 0;
    var CACTO_CHARGE_S = 0.14;
    var CACTO_HOP_S = 0.22;
    var CACTO_HOP_HEIGHT_RATIO = 0.22;
    var CACTO_SQUASH = 0.16;
    function cactoBeginSegment() {
      cactoPhase = "charge";
      cactoElapsed = 0;
    }
    function cactoAdvance(dx, dist, dt) {
      var edgeY = getEdgeY();
      var size = getSize();
      var dir = dx > 0 ? 1 : -1;
      cactoElapsed += dt;
      if (cactoPhase === "charge") {
        pos.y = edgeY;
        var tt = clamp(cactoElapsed / CACTO_CHARGE_S, 0, 1);
        if (cactoBodyEl) {
          var sqScale = tt * CACTO_SQUASH;
          cactoBodyEl.style.transform = "scale(" + (1 + sqScale * 0.6) + "," + (1 - sqScale) + ")";
        }
        if (tt >= 1) {
          cactoPhase = "hop";
          cactoElapsed = 0;
          cactoHopDir = dir;
          cactoHopX0 = pos.x;
          cactoHopDist = Math.min(size * 0.5, dist);
        }
      } else {
        var ttHop = clamp(cactoElapsed / CACTO_HOP_S, 0, 1);
        pos.x = cactoHopX0 + cactoHopDir * ttHop * cactoHopDist;
        pos.y = edgeY - Math.sin(ttHop * Math.PI) * size * CACTO_HOP_HEIGHT_RATIO;
        if (cactoBodyEl) {
          var unsquash = CACTO_SQUASH * (1 - ttHop);
          cactoBodyEl.style.transform = "scale(" + (1 + unsquash * 0.6) + "," + (1 - unsquash) + ")";
        }
        if (ttHop >= 1) {
          cactoPhase = "charge";
          cactoElapsed = 0;
          pos.y = edgeY;
        }
      }
    }
    function cactoClearVisual() {
      if (species !== "cacto") return;
      cactoPhase = "charge";
      cactoElapsed = 0;
      if (cactoBodyEl) cactoBodyEl.style.transform = "";
    }

    // ---- ponto único pra "limpar visual de interrupção de verdade"
    // (pulo, queda, dormir, arrasto, modo foto, dança, mover
    // programaticamente...), chamado de mascot.js/idle.js/input.js. Cada
    // função já se protege sozinha (só age se for mesmo a espécie dela —
    // ver guards acima), então é seguro chamar todas incondicionalmente
    // daqui. Espécie nova que precisar de limpeza própria: só adicionar
    // uma linha aqui, em vez de caçar cada um dos vários pontos de
    // interrupção espalhados pelos 3 arquivos. ----
    function clearSpeciesVisual() {
      squareClearVisual();
      babyDinoClearTail();
      slimeClearVisual();
      cactoClearVisual();
    }

    // ---- os 4 timers de "assentamento/impacto" (squareSettleTimer/
    // circleSettleTimer/slimeSplatTimer/bubbleSqueezeTimer) são
    // inofensivos hoje (só mexem em classList/style de um nó que, após
    // destroy() da instância, já foi removido do DOM), mas não tinham
    // limpeza nenhuma — destroy() aqui fecha essa inconsistência com o
    // resto do arquivo, que sempre limpa antes de reagendar. ----
    function destroy() {
      clearTimeout(squareSettleTimer);
      clearTimeout(circleSettleTimer);
      clearTimeout(slimeSplatTimer);
      clearTimeout(bubbleSqueezeTimer);
    }

    return {
      advance: advance,
      canRollAcross: canRollAcross,
      squareBeginSegment: squareBeginSegment,
      squareClearVisual: squareClearVisual,
      squareSettleUpright: squareSettleUpright,
      isSquareTumbleFlip: isSquareTumbleFlip,
      squareSquashImpact: squareSquashImpact,
      circleSettleFlat: circleSettleFlat,
      spinByDelta: spinByDelta,
      robotBeginSegment: robotBeginSegment,
      babyDinoClearTail: babyDinoClearTail,
      slimeBeginSegment: slimeBeginSegment,
      slimeClearVisual: slimeClearVisual,
      slimeSplatImpact: slimeSplatImpact,
      bubbleSqueezeImpact: bubbleSqueezeImpact,
      cactoBeginSegment: cactoBeginSegment,
      cactoClearVisual: cactoClearVisual,
      clearSpeciesVisual: clearSpeciesVisual,
      destroy: destroy,
    };
  }


  // ---- entrada do usuário: clique duplo = modo foto, apertar e soltar
  // sem mover = cutucada/comemoração, segurar sem mover = carinho,
  // arrastar = segue o cursor. Isolado do resto do createMascot(): só
  // precisa do que vem injetado via deps, nunca lê state/edge/rafId
  // diretamente — sempre por getter, já que outras partes do sistema
  // (locomoção, soneca, etc.) também escrevem nesses valores. ----

  function createInputHandling(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var setState = deps.setState;
    var isResting = deps.isResting;
    var wakeFromResting = deps.wakeFromResting;
    var getRafId = deps.getRafId;
    var clearPatrolTimer = deps.clearPatrolTimer;
    var species = deps.species;
    var clearSpeciesVisual = deps.clearSpeciesVisual;
    var slimeSplatImpact = deps.slimeSplatImpact;
    var bubbleSqueezeImpact = deps.bubbleSqueezeImpact;
    var setClasses = deps.setClasses;
    var audio = deps.audio;
    var bubble = deps.bubble;
    var setMouth = deps.setMouth;
    var registerPoke = deps.registerPoke;
    var emit = deps.emit;
    var faceTowards = deps.faceTowards;
    var pos = deps.pos;
    var applyPos = deps.applyPos;
    var size = deps.size;
    var speciesTorso = deps.speciesTorso;
    var touchMouseActivity = deps.touchMouseActivity;
    var resetPatrolCount = deps.resetPatrolCount;
    var startJumpTo = deps.startJumpTo;
    var startThrow = deps.startThrow;
    var cancelThrow = deps.cancelThrow;
    var pickNearestTarget = deps.pickNearestTarget;
    var startPatrolSegment = deps.startPatrolSegment;
    var startLoop = deps.startLoop;
    var stats = deps.stats;
    var playful = deps.playful;
    var dict = deps.dict;
    var dragPhrases = deps.dragPhrases;
    var pokePhrases = deps.pokePhrases;
    var strongPokePhrase = deps.strongPokePhrase;
    var getLastCelebrationAt = deps.getLastCelebrationAt;
    var t = deps.t;
    // ---- #linha-de-mira: opção dragGuide (padrão false) — ver
    // createDragGuide/updateDragGuide/removeDragGuide mais abaixo.
    var dragGuide = !!deps.dragGuide;
    var color = deps.color;
    // ---- #conquistas: "poked50" conta cutucadas (ver stats.pokes++
    // logo abaixo) ----
    var checkAchievements = deps.checkAchievements;
    // ---- #afeto: soma pontos em interações positivas e, às vezes, troca
    // a frase padrão por uma exclusiva do patamar atual — ver
    // affection.js (criado em mascot.js, injetado aqui como função, no
    // mesmo padrão de checkAchievements acima) ----
    var affectionAdd = deps.affectionAdd;
    var affectionPickPokePhrase = deps.affectionPickPokePhrase;
    // ---- #25: avisa awareness.js (via mascot.js) que levou um carinho
    // de verdade — é o único jeito de "lavar" a sujeira de negligência ----
    var onPetted = deps.onPetted;
    // ---- #9/#43: abuso de arremesso — enquanto "de mal" (isSulking), um
    // carinho de verdade ainda conta (é o único jeito de ser perdoado),
    // mas a cutucada rápida normal fica sem efeito nenhum (nem reação
    // alegre, nem afeto, nem conquista); "arisco" (isWary) só troca a
    // frase da cutucada normal por uma mais desconfiada, sem bloquear
    // mais nada. Ver registerSevereThrow/registerGentlePetForGrudge em
    // mascot.js. ----
    var isSulking = deps.isSulking || function () {
      return false;
    };
    var isWary = deps.isWary || function () {
      return false;
    };
    // ---- #21: avisa mascot.js que foi solto (sem velocidade de
    // arremesso) nalgum ponto — mascot.js decide se isso caiu perto
    // demais de outra instância (empilhamento/totem) ----
    var onSoftRelease = deps.onSoftRelease;

    function randomFrom(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }
    function clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    }

    var dragStart = null;
    var dragOffset = { x: 0, y: 0 };
    var moved = false;
    var pettingNow = false;
    var pressTimer = null;
    var lastClickAt = 0;

    // ---- #arrasto-físico: o corpo não teleporta mais pra cima do cursor
    // a cada mousemove — ele persegue um alvo (dragTarget, mesma conta de
    // sempre: cursor + scroll - ponto onde foi pego) com atraso elástico
    // (dragStep, seu próprio laço de rAF via scheduleFrame, independente
    // do rAF principal de locomoção que já fica cancelado durante o
    // arrasto). Isso sozinho já dá: sensação de peso (segue com uma
    // "mola", não grudado), suaviza o jitter do touch (que não tinha
    // tratamento nenhum antes) e serve de base pra tudo mais abaixo —
    // balanço de pêndulo e squash/stretch são calculados em cima da
    // velocidade real do CORPO pós-atraso (dragPrev*), não da velocidade
    // crua do cursor. Espécies que flutuam livre (ghost/ufo/
    // fish-in-bubble) seguem mais devagar/molenga — não tem perna
    // nenhuma plantando no chão, então "peso" nelas é mais "boiar"
    // mesmo. ----
    var dragFloaty = species === "ghost" || species === "ufo" || species === "fish-in-bubble";
    var DRAG_FOLLOW_RATE = dragFloaty ? 5 : 10; // 1/constante-de-tempo em segundos — maior = alcança o cursor mais rápido
    var DRAG_MAX_TILT_DEG = dragFloaty ? 9 : 16;
    var DRAG_TILT_K = 0.016; // grau de inclinação por px/s de velocidade horizontal do corpo
    var DRAG_FACE_MIN_SPEED = 25; // px/s — abaixo disso não vira de lado (sem isso, tremedeira perto de v=0 fica piscando de lado)
    var DRAG_SPEED_NORM = 1500; // px/s pra chegar no esticão máximo
    var DRAG_MAX_STRETCH = dragFloaty ? 0.08 : 0.14;
    var dragTarget = { x: 0, y: 0 };
    var dragPrevX = 0;
    var dragPrevY = 0;
    var dragLastFrame = null;
    var dragRafId = null;

    function dragStep(ts) {
      if (getState() !== STATE.DRAGGING) {
        dragRafId = null;
        return;
      }
      if (dragLastFrame == null) dragLastFrame = ts;
      var dt = Math.min((ts - dragLastFrame) / 1000, 0.1);
      dragLastFrame = ts;
      var followT = dt > 0 ? 1 - Math.exp(-DRAG_FOLLOW_RATE * dt) : 1;
      pos.x += (dragTarget.x - pos.x) * followT;
      pos.y += (dragTarget.y - pos.y) * followT;
      // ---- #arrasto-físico: não dá mais pra arrastar o corpo pra fora
      // da viewport visível — antes só era corrigido depois de soltar
      // (física de arremesso); agora o próprio arrasto já para na borda,
      // mesmo que o cursor continue indo além dela (o alvo "estica" pra
      // lá, o corpo fica preso na borda, como se segurasse na ponta de
      // um elástico). ----
      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      var minY = window.scrollY + 2;
      var maxY = window.scrollY + window.innerHeight - size - 2;
      if (maxX > minX) pos.x = clamp(pos.x, minX, maxX);
      if (maxY > minY) pos.y = clamp(pos.y, minY, maxY);
      applyPos();

      var vx = dt > 0 ? (pos.x - dragPrevX) / dt : 0;
      var vy = dt > 0 ? (pos.y - dragPrevY) / dt : 0;
      dragPrevX = pos.x;
      dragPrevY = pos.y;

      if (Math.abs(vx) > DRAG_FACE_MIN_SPEED) faceTowards(vx);

      // ---- #arrasto-físico: balanço de pêndulo (inclina pro lado
      // oposto ao da velocidade — "atrasado" em relação ao topo, que é
      // onde o cursor segura) + squash/stretch (estica no eixo que está
      // se movendo rápido, levemente achatado no outro) — tudo num único
      // transform em cima de .pm-torso, nunca de .pm-svg (esse já é
      // usado pelo flip de direção via CSS, e um style.transform inline
      // aqui o sobrescreveria por completo). ----
      var tiltDeg = clamp(-vx * DRAG_TILT_K, -DRAG_MAX_TILT_DEG, DRAG_MAX_TILT_DEG);
      var stretchX = clamp(Math.abs(vx) / DRAG_SPEED_NORM, 0, 1) * DRAG_MAX_STRETCH;
      var stretchY = clamp(Math.abs(vy) / DRAG_SPEED_NORM, 0, 1) * DRAG_MAX_STRETCH;
      var sx = 1 + stretchX - stretchY * 0.5;
      var sy = 1 + stretchY - stretchX * 0.5;
      speciesTorso.style.transform = "rotate(" + tiltDeg.toFixed(2) + "deg) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")";

      dragRafId = scheduleFrame(dragStep);
    }

    // ---- #arrasto-físico: setup comum a mousedown/touchstart — extraído
    // pra não duplicar a inicialização nova (dragTarget/dragPrev*/
    // dragStep) nos dois handlers, que já duplicavam entre si o resto do
    // começo do arrasto. ----
    function beginDrag(clientX, clientY) {
      cancelFrame(getRafId());
      clearPatrolTimer();
      clearSpeciesVisual();
      moved = false;
      pettingNow = false;
      dragStart = { x: clientX, y: clientY };
      moveHistory.length = 0;
      recordMoveSample(clientX, clientY);
      var rect = mascot.getBoundingClientRect();
      dragOffset.x = clientX - rect.left;
      dragOffset.y = clientY - rect.top;
      setState(STATE.DRAGGING);
      setClasses("pm-out pm-dragging");
      audio.sfxGrab();
      createDragGuide(clientX, clientY);
      // ---- #arrasto-físico: começa exatamente onde o corpo já está (o
      // offset acima garante erro zero no primeiro frame) — pivô de
      // rotação do torso muda pro topo (50% 0%) só durante o arrasto:
      // pendurado pelo topo (perto de onde o cursor pegou), balançando
      // por baixo, em vez do pivô padrão (50% 100%, pé fixo) que as
      // outras animações (tropeço, tontura, etc.) usam pro corpo com os
      // pés no chão. ----
      dragTarget.x = pos.x;
      dragTarget.y = pos.y;
      dragPrevX = pos.x;
      dragPrevY = pos.y;
      dragLastFrame = null;
      speciesTorso.style.transformOrigin = "50% 0%";
      cancelFrame(dragRafId);
      dragRafId = scheduleFrame(dragStep);
    }

    // ---- #linha-de-mira: options.dragGuide (booleana, padrão false) —
    // enquanto state===DRAGGING, uma linha pontilhada simples (<svg><line>
    // com stroke-dasharray) do ponto onde o arrasto começou até a posição
    // atual do cursor. Desligada por padrão: só existe pra quem ligar
    // explicitamente. Usa coordenadas de viewport (position:fixed), não
    // de página — é só um guia visual, não precisa acompanhar o scroll
    // com precisão de pixel. ----
    var dragGuideEl = null;
    var dragGuideLine = null;
    function createDragGuide(x, y) {
      if (!dragGuide) return;
      removeDragGuide();
      dragGuideEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      dragGuideEl.setAttribute("class", "pm-drag-guide");
      dragGuideEl.style.cssText =
        "position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:999996;overflow:visible;";
      dragGuideLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
      dragGuideLine.setAttribute("x1", x);
      dragGuideLine.setAttribute("y1", y);
      dragGuideLine.setAttribute("x2", x);
      dragGuideLine.setAttribute("y2", y);
      dragGuideLine.setAttribute("stroke", color || "#333");
      dragGuideLine.setAttribute("stroke-width", "2");
      dragGuideLine.setAttribute("stroke-dasharray", "6 6");
      dragGuideLine.setAttribute("opacity", "0.65");
      dragGuideEl.appendChild(dragGuideLine);
      document.body.appendChild(dragGuideEl);
    }
    function updateDragGuide(x, y) {
      if (!dragGuideLine) return;
      dragGuideLine.setAttribute("x2", x);
      dragGuideLine.setAttribute("y2", y);
    }
    function removeDragGuide() {
      if (dragGuideEl) dragGuideEl.remove();
      dragGuideEl = null;
      dragGuideLine = null;
    }

    // ---- #física-de-arremesso: só as últimas amostras (dentro de uma
    // janela bem curta) contam pra velocidade de soltura — um dedo/mouse
    // que andou rápido e parou um instante antes de soltar não deve
    // "herdar" a velocidade antiga do meio do arrasto. ----
    var THROW_HISTORY_WINDOW_MS = 100;
    // ---- #4-throwIntensity: escalado pela opção pública (padrão 1 —
    // mesmo valor de sempre); já vem clampada em mascot.js (0.25-3),
    // então não precisa validar de novo aqui. ----
    var THROW_MIN_SPEED = 480 * (deps.throwIntensity || 1); // px/s — abaixo disso, solta suave como sempre (comportamento antigo)
    var moveHistory = [];
    // Descarta amostras velhas o bastante pra já não dizer nada sobre a
    // velocidade agora — sem o chão (length>1) de antes, que sempre
    // deixava pelo menos 1 amostra viva mesmo se ela já estivesse velha.
    // Chamado tanto a cada mousemove quanto (o que importa de verdade)
    // na hora de soltar: se a mão ficou parada segurando por um tempo
    // antes de soltar, nenhum mousemove novo chega pra limpar a janela
    // sozinho — sem podar de novo bem na soltura, a velocidade antiga de
    // um flick de muito antes ficaria "grudada" e seria usada por engano.
    function pruneMoveHistory(now) {
      while (moveHistory.length && now - moveHistory[0].t > THROW_HISTORY_WINDOW_MS) {
        moveHistory.shift();
      }
    }
    function recordMoveSample(x, y) {
      var now = performance.now();
      moveHistory.push({ x: x, y: y, t: now });
      pruneMoveHistory(now);
    }
    function releaseVelocity() {
      pruneMoveHistory(performance.now());
      if (moveHistory.length < 2) return { vx: 0, vy: 0 };
      var first = moveHistory[0];
      var last = moveHistory[moveHistory.length - 1];
      var dt = (last.t - first.t) / 1000;
      if (dt <= 0) return { vx: 0, vy: 0 };
      return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
    }

    function triggerPhotoMode() {
      cancelFrame(getRafId());
      clearPatrolTimer();
      clearSpeciesVisual();
      setState(STATE.WALKING);
      mascot.classList.add("pm-posing");
      setMouth("happy");
      var flash = document.createElement("div");
      flash.className = "pm-flash";
      document.body.appendChild(flash);
      audio.tone(700, 0.05, "square", 0.1, 0);
      bubble.queue("📸", 1200);
      setTimeout(function () {
        flash.remove();
      }, 260);
      setTimeout(function () {
        mascot.classList.remove("pm-posing");
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        if (getState() === STATE.WALKING) {
          startPatrolSegment();
          mascot.classList.add("pm-walking");
          startLoop();
        }
      }, 1500);
    }

    // ---- #sem-menu-de-contexto: sem essa guarda, um clique direito no
    // mascote abria o menu nativo do navegador por cima da interação —
    // bloqueando-o aqui, o botão direito vira um atalho só dele (ver
    // #carinho-no-clique-direito abaixo) em vez de ficar inútil.
    mascot.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });

    // ---- reação de carinho em si, compartilhada entre segurar o
    // clique esquerdo sem mover (pressTimer abaixo) e o clique direito
    // instantâneo (#carinho-no-clique-direito) ----
    function playPetReaction() {
      // ---- #9: enquanto "de mal" (sulking), o carinho ainda CONTA pro
      // perdão (ver onPetted -> registerGentlePetForGrudge em mascot.js)
      // mas a reação na hora fica fria em vez de alegre, até perdoar de
      // vez — isSulking() já reflete o estado ATUALIZADO depois dessa
      // chamada, então um "último carinho que perdoa" já aparece feliz.
      if (onPetted) onPetted();
      if (isSulking()) {
        setMouth("neutral");
        bubble.queue(randomFrom(dict.sulkingReaction), 1600);
        audio.tone(260, 0.08, "sine", 0.05, 0);
        return;
      }
      setMouth("happy");
      bubble.queue(randomFrom(dict.petted), 1600);
      audio.tone(500, 0.08, "sine", 0.08, 0);
      // ---- #afeto: carinho conta como interação positiva ----
      if (affectionAdd) affectionAdd(2);
    }

    mascot.addEventListener("mousedown", function (e) {
      // ---- #carinho-no-clique-direito: botão direito não tinha
      // nenhuma ação própria — vira um atalho pro carinho instantâneo,
      // sem precisar segurar como no clique esquerdo. Mesma reação de
      // depois de qualquer interação que solta o bichinho (volta a
      // andar rumo ao alvo mais próximo), sem passar pelo fluxo de
      // arrasto (não faz sentido arrastar com o botão direito).
      if (e.button === 2) {
        if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) return;
        e.preventDefault();
        touchMouseActivity();
        if (isResting()) wakeFromResting();
        playPetReaction();
        resetPatrolCount();
        startJumpTo(pickNearestTarget());
        return;
      }
      if (e.button !== 0) return;
      // ---- #física-de-arremesso: ele nunca deveria ficar "intangível"
      // enquanto está voando, arrastando no chão ou tonto/desmaiado —
      // dá pra pegá-lo a qualquer momento do arremesso, cancelando a
      // física em andamento (sem o duplo-clique de modo foto nesse
      // caso: não faz sentido nesse meio-tempo). ----
      if (getState() === STATE.THROWN) {
        e.preventDefault();
        touchMouseActivity();
        // ---- #10: só é um "susto de verdade ao acordar" quando ele
        // ainda estava tonto/desmaiado DE FATO (não qualquer meio-
        // caminho genérico do arremesso, como voando ou deslizando) —
        // ver pm-fainted/pm-dizzy em mascot.js (playThrowImpactReaction).
        // Lido ANTES de cancelThrow()/setState(), que reconstroem o
        // className do zero (setClasses, dentro de beginDrag logo
        // abaixo) e removeriam essas classes de qualquer forma.
        var wasFaintedOrDizzy = mascot.classList.contains("pm-fainted") || mascot.classList.contains("pm-dizzy");
        cancelThrow();
        setState(STATE.WALKING);
        if (wasFaintedOrDizzy) {
          setMouth("surprised");
          audio.tone(900, 0.06, "square", 0.1, 0);
          bubble.show(randomFrom(dict.wokeStartled), 1800);
        }
      } else if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) {
        return;
      } else {
        e.preventDefault();
        touchMouseActivity();
        if (isResting()) wakeFromResting();
        var nowTs = performance.now();
        if (nowTs - lastClickAt < 320) {
          lastClickAt = 0;
          triggerPhotoMode();
          return;
        }
        lastClickAt = nowTs;
      }
      beginDrag(e.clientX, e.clientY);
      document.addEventListener("mousemove", onDragMove);
      document.addEventListener("mouseup", onDragEnd);
      // ---- #43: segurar sem mover (em vez de clicar rápido) é carinho,
      // não cutucada ----
      clearTimeout(pressTimer);
      pressTimer = setTimeout(function () {
        if (!moved) {
          pettingNow = true;
          playPetReaction();
        }
      }, 450);
    });
    function onDragMove(e) {
      var dx = e.clientX - dragStart.x;
      var dy = e.clientY - dragStart.y;
      if (!moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        moved = true;
        clearTimeout(pressTimer);
        stats.drags++;
        emit("dragstart", {});
        if (playful) bubble.show(randomFrom(dragPhrases));
      }
      recordMoveSample(e.clientX, e.clientY);
      updateDragGuide(e.clientX, e.clientY);
      // ---- #arrasto-físico: só atualiza o alvo — quem de fato move
      // pos/aplica no DOM e decide pra que lado virar é o dragStep (seu
      // próprio rAF), com atraso elástico em vez de grudar no cursor.
      dragTarget.x = e.clientX + window.scrollX - dragOffset.x;
      dragTarget.y = e.clientY + window.scrollY - dragOffset.y;
    }
    function onDragEnd() {
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      clearTimeout(pressTimer);
      removeDragGuide();
      bubble.hide();
      cancelFrame(dragRafId);
      dragRafId = null;
      speciesTorso.style.transform = "";
      speciesTorso.style.transformOrigin = "";
      if (!moved) {
        setState(STATE.WALKING);
        setClasses("pm-out pm-walking");
        if (pettingNow) {
          pettingNow = false;
        } else if (isSulking()) {
          // ---- #9: cutucada normal enquanto "de mal" não conta pra
          // nada (sem stats/afeto/conquista) — só mostra a frase fria.
          // Carinho de verdade continua funcionando normalmente (ver
          // playPetReaction), é o único jeito de ser perdoado.
          bubble.show(randomFrom(dict.sulkingReaction), 1600);
        } else {
          stats.pokes++;
          if (checkAchievements) checkAchievements();
          var annoyed = registerPoke();
          emit("poke", { annoyed: annoyed });
          if (species === "slime") slimeSplatImpact();
          if (species === "fish-in-bubble") bubbleSqueezeImpact();
          // ---- #47: se ele acabou de comemorar algo, um clique logo em
          // seguida vira um "toca aqui" em vez da cutucada normal ----
          var isHighFive = performance.now() - getLastCelebrationAt() < 5000;
          // ---- #afeto: cutucada que não irrita (+1) ou high-five (+3,
          // em vez de +1 — as duas não se somam) contam como interação
          // positiva; uma que irritou não soma nada — ver affection.js ----
          if (affectionAdd) affectionAdd(isHighFive ? 3 : annoyed ? 0 : 1);
          if (playful) {
            mascot.classList.add("pm-jumping");
            var phrase;
            if (isHighFive) {
              phrase = t("highfive");
              setMouth("happy");
            } else if (isWary()) {
              // ---- #43: "arisco" só troca a frase por uma mais
              // desconfiada — não bloqueia stats/afeto/conquista, só a
              // fala muda de tom até decair sozinho.
              phrase = randomFrom(dict.warySkittish);
            } else if (annoyed && Math.random() < 0.7) {
              phrase = strongPokePhrase;
            } else {
              phrase = affectionPickPokePhrase ? affectionPickPokePhrase(randomFrom(pokePhrases)) : randomFrom(pokePhrases);
            }
            bubble.show(phrase, 1800);
            mascot.addEventListener("animationend", function onJumpEnd() {
              mascot.removeEventListener("animationend", onJumpEnd);
              mascot.classList.remove("pm-jumping");
            });
          }
        }
        resetPatrolCount();
        startJumpTo(pickNearestTarget());
        return;
      }
      emit("dragend", {});
      // ---- #física-de-arremesso: soltar rápido demais joga ele na
      // direção do movimento (física de verdade — ver startThrow em
      // mascot.js) em vez do antigo "cai suave no lugar mais próximo".
      // Abaixo do limiar, continua exatamente como antes. ----
      var v = releaseVelocity();
      var speed = Math.hypot(v.vx, v.vy);
      resetPatrolCount();
      if (speed >= THROW_MIN_SPEED) {
        startThrow(v.vx, v.vy);
      } else {
        setState(STATE.WALKING);
        setClasses("pm-out pm-walking");
        startJumpTo(pickNearestTarget());
        // ---- #21: solto (sem velocidade de arremesso) bem em cima de
        // outra instância — ver onSoftRelease em mascot.js ----
        if (onSoftRelease) onSoftRelease(pos.x, pos.y);
      }
    }

    // ---- #1: suporte a toque, espelhando a mesma lógica do mouse ----
    mascot.addEventListener(
      "touchstart",
      function (e) {
        var touch = e.touches[0];
        // ---- #física-de-arremesso: mesmo motivo do mousedown — pode
        // pegar a qualquer momento do arremesso. ----
        if (getState() === STATE.THROWN) {
          touchMouseActivity();
          // ---- #10: mesmo susto-de-verdade-ao-acordar do mousedown acima ----
          var wasFaintedOrDizzyTouch = mascot.classList.contains("pm-fainted") || mascot.classList.contains("pm-dizzy");
          cancelThrow();
          setState(STATE.WALKING);
          if (wasFaintedOrDizzyTouch) {
            setMouth("surprised");
            audio.tone(900, 0.06, "square", 0.1, 0);
            bubble.show(randomFrom(dict.wokeStartled), 1800);
          }
        } else if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) {
          return;
        } else {
          touchMouseActivity();
          if (isResting()) wakeFromResting();
        }
        beginDrag(touch.clientX, touch.clientY);
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        document.addEventListener("touchend", onTouchEnd);
        clearTimeout(pressTimer);
        pressTimer = setTimeout(function () {
          if (!moved) {
            pettingNow = true;
            playPetReaction();
          }
        }, 450);
      },
      { passive: true }
    );
    function onTouchMove(e) {
      e.preventDefault();
      var touch = e.touches[0];
      onDragMove({ clientX: touch.clientX, clientY: touch.clientY });
    }
    function onTouchEnd() {
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      onDragEnd();
    }

    function destroy() {
      clearTimeout(pressTimer);
      removeDragGuide();
      cancelFrame(dragRafId);
      // ---- se destruído em pleno arrasto, os listeners em document
      // (ligados em mousedown/touchstart) nunca seriam removidos pelo
      // onDragEnd/onTouchEnd normal — remove aqui pra não deixá-los
      // rodando pra sempre numa instância já morta. ----
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
    }

    return {
      onDragMove: onDragMove,
      onDragEnd: onDragEnd,
      onTouchMove: onTouchMove,
      onTouchEnd: onTouchEnd,
      destroy: destroy,
    };
  }


  // ---- comportamento ambiente de "mouse parado/ausente": espiada atrás
  // do gatilho, olhos seguindo o cursor, olhar à toa quando ninguém mexe
  // o mouse, e a soneca (zzz) depois de tempo demais sem interação.
  // Isolado do resto do createMascot() porque depende só do estado
  // local do próprio mouse/olhos — "resting"/"mirrorActive"/as
  // coordenadas do mouse continuam em mascot.js (lidas por locomoção,
  // reações de scroll/formulário etc.), e chegam aqui via getter/setter
  // injetados, como em input.js. ----

  function createIdleBehaviors(deps) {
    var mascot = deps.mascot;
    var mascotSvg = deps.mascotSvg;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var setState = deps.setState;
    var setClasses = deps.setClasses;
    var species = deps.species;
    var eyesGroups = deps.eyesGroups;
    var setEyesTransform = deps.setEyesTransform;
    var setEyesTransition = deps.setEyesTransition;
    var isResting = deps.isResting;
    var setResting = deps.setResting;
    // ---- #acessibilidade: dormir/acordar não passa por setClasses()
    // (só mexe em classList direto, ver enterRestingNow/wakeFromResting
    // abaixo), então precisa atualizar o aria-label por fora — mesma
    // função usada em todo o resto do arquivo principal (ver updateAria
    // em mascot.js), não um rastreamento de estado próprio. ----
    var updateAria = deps.updateAria;
    var getMirrorActive = deps.getMirrorActive;
    var setMouseXY = deps.setMouseXY;
    var touchMouseActivity = deps.touchMouseActivity;
    var getLastMouseMove = deps.getLastMouseMove;
    var clamp = deps.clamp;
    var randomFrom = deps.randomFrom;
    var audio = deps.audio;
    var bubble = deps.bubble;
    var setMouth = deps.setMouth;
    var emit = deps.emit;
    var clearSpeciesVisual = deps.clearSpeciesVisual;
    var startPatrolSegment = deps.startPatrolSegment;
    var startLoop = deps.startLoop;
    var getRafId = deps.getRafId;
    var clearPatrolTimer = deps.clearPatrolTimer;
    // ---- #conquistas: "wake5" conta quantas vezes ele dormiu e foi
    // acordado (ver wakeFromResting abaixo) — "stats" é o mesmo objeto
    // compartilhado que getStats() expõe, checkAchievements() é injetado
    // só pra não importar achievements.js aqui (idle.js continua sem
    // saber nada do sistema de conquistas além de avisar que algo mudou). ----
    var stats = deps.stats;
    var checkAchievements = deps.checkAchievements;

    var DREAM_BITS = ["💤", "🦋", "🍪", "⭐", "zzz..."];
    var PEEK_INTERVAL = deps.PEEK_INTERVAL;

    var peekTimer = null;
    var peekLookTimers = [];
    var idleLookActive = false;
    var idleLookTimer = null;
    var idleLookTimerB = null;
    var idleCheckInterval = null;
    var zzzTimer = null;
    var zzzEl = null;
    var restingPending = false;
    var yawnTimer = null;
    var restingWatchdog = null;
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js): com
    // idlePaused true, schedulePeek() não reagenda a próxima espiada —
    // sem isso, endPeek() (chamado pelo fim da própria animação CSS,
    // que não é um timer JS e por isso não para sozinho ao pausar)
    // reagendaria o ciclo de volta sozinho, por fora do pause().
    var idlePaused = false;
    // Baby-dino fica "triste" se ficar tempo demais sem nenhum
    // movimento de mouse.
    var dinoNeglected = false;

    // ---- #33: nota se o cursor nunca sai de uma área bem pequena por
    // tempo demais (foco genuíno em algo específico da página — ler,
    // digitar com o mouse perto, etc.) e aprende a "deixar ele em paz":
    // suprime só o olhar à toa (idleLookStep logo abaixo), sem desligar
    // o rastreamento normal do cursor nem nenhum outro comportamento. ----
    var FOCUS_RADIUS = 40;
    var FOCUS_DURATION_MS = 25000;
    var focusAnchor = null;
    var focusSince = 0;
    var focusedQuiet = false;
    function trackFocusArea(x, y) {
      if (!focusAnchor || Math.hypot(x - focusAnchor.x, y - focusAnchor.y) > FOCUS_RADIUS) {
        focusAnchor = { x: x, y: y };
        focusSince = performance.now();
        focusedQuiet = false;
        return;
      }
      if (!focusedQuiet && performance.now() - focusSince > FOCUS_DURATION_MS) focusedQuiet = true;
    }

    // ---- espiada periódica + olhar, enquanto escondido ----
    function clearPeekLookTimers() {
      for (var i = 0; i < peekLookTimers.length; i++) clearTimeout(peekLookTimers[i]);
      peekLookTimers = [];
    }
    function startPeekLook() {
      clearPeekLookTimers();
      setEyesTransition("transform 0.25s ease-out");
      peekLookTimers.push(
        setTimeout(function () {
          setEyesTransform("translateX(-30px)");
        }, 380)
      );
      peekLookTimers.push(
        setTimeout(function () {
          setEyesTransform("translateX(0)");
        }, 1150)
      );
      peekLookTimers.push(
        setTimeout(function () {
          setEyesTransform("translateX(30px)");
        }, 1550)
      );
      peekLookTimers.push(
        setTimeout(function () {
          setEyesTransform("translateX(0)");
        }, 2150)
      );
    }
    function schedulePeek() {
      if (idlePaused) return;
      clearTimeout(peekTimer);
      peekTimer = setTimeout(function () {
        if (getState() !== STATE.HIDDEN) return;
        setState(STATE.PEEKING);
        setClasses("pm-hidden pm-peeking");
        startPeekLook();
        mascot.addEventListener("animationend", endPeek);
      }, PEEK_INTERVAL);
    }
    function endPeek() {
      mascot.removeEventListener("animationend", endPeek);
      if (getState() !== STATE.PEEKING) return;
      setState(STATE.HIDDEN);
      setClasses("pm-hidden");
      schedulePeek();
    }
    function cancelPeek() {
      clearTimeout(peekTimer);
      clearPeekLookTimers();
      mascot.removeEventListener("animationend", endPeek);
    }

    // ---- acompanhar o mouse com os olhos, só enquanto ele se move;
    // parado, olha sozinho pra onde quiser ----
    function eyeTrackEligible() {
      return (getState() === STATE.WALKING || getState() === STATE.JUMPING || getState() === STATE.DRAGGING) && !isResting();
    }
    function onEyeTrackMouseMove(e) {
      touchMouseActivity();
      setMouseXY(e.clientX, e.clientY);
      trackFocusArea(e.clientX, e.clientY);
      if (isResting()) wakeFromResting();
      if (idleLookActive) stopIdleLook();
      // Baby-dino é "carente": sai da tristeza assim que o cursor volta
      // a se mexer (ver restingWatchdog mais abaixo).
      if (species === "baby-dino" && dinoNeglected) {
        dinoNeglected = false;
        setMouth("neutral");
      }
      if (!eyeTrackEligible()) return;
      var r = mascot.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      // translateX/Y aqui rodam dentro do <svg> (viewBox 400x400 exibido
      // em ~44px), então "1px" de transform vale só ~0.11px reais — os
      // números precisam ser bem maiores que o efeito final que se quer
      // na tela, e o teto é a margem até os olhos saírem do bloco da
      // cabeça (~38 unidades de cada lado). Baby-dino tem só 1 olho bem
      // menor que o dos outros, então o teto precisa ser bem mais curto
      // — do contrário o olho escapava da cabeça e ia parar na borda.
      var trackMul = species === "baby-dino" ? 0.2 : 0.25;
      var trackCapX = species === "baby-dino" ? 10 : 30;
      var trackCapY = species === "baby-dino" ? 7 : 18;
      // .pm-eyes mora dentro de .pm-svg, e .pm-facing-left vira o .pm-svg
      // inteiro (scaleX(-1)) — então um translateX calculado em espaço
      // de tela precisa ser invertido aqui, senão olhando pra esquerda
      // os olhos andam pro lado errado (o inverso de onde está o mouse).
      var faceFlip = mascot.classList.contains("pm-facing-left") ? -1 : 1;
      var ex = clamp((e.clientX - cx) * trackMul, -trackCapX, trackCapX) * faceFlip;
      var ey = clamp((e.clientY - cy) * trackMul, -trackCapY, trackCapY);
      setEyesTransition("none");
      setEyesTransform("translate(" + ex + "px," + ey + "px)");
      // ---- #9: modo espelho — além dos olhos, o corpo todo acompanha
      // um pouco o mouse por uns segundos, de vez em quando. Precisa
      // incluir o flip de direção na mesma string porque um transform
      // inline sempre ganha da classe CSS (mesmo problema do square,
      // ver squareFacingTransform) — senão olhando pra esquerda ele
      // "desvira" por 2.8s enquanto o espelho está ativo.
      if (getMirrorActive() && getState() === STATE.WALKING) {
        var mx = clamp((e.clientX - window.innerWidth / 2) * 0.01, -5, 5);
        mascotSvg.style.transform = "scaleX(" + faceFlip + ") translateX(" + mx * faceFlip + "px)";
      }
    }
    document.addEventListener("mousemove", onEyeTrackMouseMove);

    // ---- mouse parado: olha sozinho pra onde quiser, de vez em quando ----
    // #olhos-independentes: se alguma espécie tiver mais de uma cabeça,
    // cada uma com seu próprio ".pm-eyes" (ver eyesGroups), olhando pro
    // cursor todas recebem o mesmo translate (idêntico, via
    // setEyesTransform) porque é isso que pedem; só aqui, no "olhar à
    // toa" sem ninguém mexendo o mouse, cada cabeça ganha seu próprio
    // timer/alvo aleatório, pra não parecerem clones uma da outra o
    // tempo todo. Hoje nenhuma espécie tem mais de 1 cabeça, então essa
    // segunda via nunca dispara — mas fica pronta pra quando precisar.
    function startIdleLook() {
      idleLookActive = true;
      idleLookStep();
      if (eyesGroups.length > 1) idleLookStepB();
    }
    function stopIdleLook() {
      idleLookActive = false;
      clearTimeout(idleLookTimer);
      clearTimeout(idleLookTimerB);
    }
    function idleLookStep() {
      if (!idleLookActive) return;
      // #33: continua "respirando" (reagenda o próprio timer) mas sem
      // de fato mover os olhos sozinho enquanto o cursor segue "focado"
      // numa área bem pequena.
      if (focusedQuiet) {
        idleLookTimer = setTimeout(idleLookStep, 900 + Math.random() * 1400);
        return;
      }
      var ex = (Math.random() * 2 - 1) * (species === "baby-dino" ? 9 : 30);
      var ey = (Math.random() * 2 - 1) * (species === "baby-dino" ? 6 : 14);
      var el = eyesGroups.length > 1 ? eyesGroups[0] : null;
      if (el) {
        el.style.transition = "transform 0.3s ease-in-out";
        el.style.transform = "translate(" + ex + "px," + ey + "px)";
      } else {
        setEyesTransition("transform 0.3s ease-in-out");
        setEyesTransform("translate(" + ex + "px," + ey + "px)");
      }
      idleLookTimer = setTimeout(idleLookStep, 900 + Math.random() * 1400);
    }
    function idleLookStepB() {
      if (!idleLookActive || !eyesGroups[1]) return;
      var ex = (Math.random() * 2 - 1) * 30;
      var ey = (Math.random() * 2 - 1) * 14;
      eyesGroups[1].style.transition = "transform 0.3s ease-in-out";
      eyesGroups[1].style.transform = "translate(" + ex + "px," + ey + "px)";
      idleLookTimerB = setTimeout(idleLookStepB, 900 + Math.random() * 1400);
    }
    function idleCheckTick() {
      if (!eyeTrackEligible()) {
        if (idleLookActive) stopIdleLook();
        return;
      }
      if (!idleLookActive && performance.now() - getLastMouseMove() > 700) startIdleLook();
    }
    idleCheckInterval = setInterval(idleCheckTick, 400);

    // ---- boceja antes de dormir, ronca baixinho e de vez em quando
    // solta uma "bolha de sonho" curtinha enquanto dorme ----
    function startZzz() {
      if (!zzzEl) {
        zzzEl = document.createElement("div");
        zzzEl.className = "pm-zzz";
        zzzEl.textContent = "Z Z Z";
        mascot.appendChild(zzzEl);
      }
      zzzEl.classList.add("pm-visible");
      snoreStep();
    }
    function stopZzz() {
      clearTimeout(zzzTimer);
      if (zzzEl) zzzEl.classList.remove("pm-visible");
    }
    function snoreStep() {
      if (!isResting()) return;
      audio.tone(90 + Math.random() * 10, 0.3, "sine", 0.05, 0);
      if (Math.random() < 0.3) bubble.queue(randomFrom(DREAM_BITS), 1800);
      zzzTimer = setTimeout(snoreStep, 2600 + Math.random() * 1800);
    }

    // ---- dorme se ficar muito tempo sem nenhuma interação ----
    function enterResting() {
      if (isResting() || restingPending || getState() !== STATE.WALKING) return;
      restingPending = true;
      mascot.classList.add("pm-yawning");
      audio.tone(220, 0.25, "triangle", 0.08, 0);
      // ---- guardado em yawnTimer (em vez de descartar o id) pra
      // destroy()/pause() poderem cancelar — sem isso, destruir ou
      // pausar a instância bem no meio desse meio-segundo de bocejo
      // deixava esse callback disparando depois mesmo assim, recriando
      // ".pm-resting"/"pm-zzz" e emitindo "sleep" numa instância já
      // morta/pausada. ----
      yawnTimer = setTimeout(function () {
        yawnTimer = null;
        mascot.classList.remove("pm-yawning");
        restingPending = false;
        enterRestingNow();
      }, 500);
    }
    function enterRestingNow() {
      if (isResting() || getState() !== STATE.WALKING) return;
      setResting(true);
      cancelFrame(getRafId());
      clearPatrolTimer();
      clearSpeciesVisual();
      mascot.classList.add("pm-resting");
      setEyesTransition("none");
      setEyesTransform("scaleY(0.12)");
      startZzz();
      if (updateAria) updateAria();
      emit("sleep", {});
    }
    function wakeFromResting() {
      if (!isResting()) return;
      setResting(false);
      stopZzz();
      mascot.classList.remove("pm-resting");
      setEyesTransform("");
      if (updateAria) updateAria();
      if (getState() === STATE.WALKING) {
        startPatrolSegment();
        mascot.classList.add("pm-walking");
        startLoop();
      }
      emit("wake", {});
      if (stats) {
        stats.wakes++;
        if (checkAchievements) checkAchievements();
      }
    }
    restingWatchdog = setInterval(function () {
      if (getState() === STATE.WALKING && !isResting() && performance.now() - getLastMouseMove() > 45000) {
        enterResting();
      }
      // Baby-dino é "carente": fica triste bem antes de cair no sono se
      // ninguém mexer o mouse. Volta ao normal sozinho na próxima
      // movimentação (ver onEyeTrackMouseMove).
      if (
        species === "baby-dino" &&
        !dinoNeglected &&
        !isResting() &&
        getState() !== STATE.HIDDEN &&
        getState() !== STATE.PEEKING &&
        performance.now() - getLastMouseMove() > 20000
      ) {
        dinoNeglected = true;
        setMouth("sad");
      }
    }, 2000);

    function destroy() {
      clearTimeout(peekTimer);
      clearPeekLookTimers();
      clearTimeout(idleLookTimer);
      clearTimeout(idleLookTimerB);
      clearTimeout(zzzTimer);
      clearTimeout(yawnTimer);
      clearInterval(idleCheckInterval);
      clearInterval(restingWatchdog);
      mascot.removeEventListener("animationend", endPeek);
      document.removeEventListener("mousemove", onEyeTrackMouseMove);
    }
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js):
    // idleCheckInterval (setInterval criado uma vez, pra sempre),
    // peekLookTimers/idleLookTimer/idleLookTimerB (ciclo de "espiada"/
    // "olhar à toa") e o timer de soneca/zzz — todos parados de
    // verdade, cada um recomeçando sua própria janela do zero ao
    // retomar (mesmo padrão de pauseAmbientTimers em mascot.js).
    // restingWatchdog fica de fora de propósito: é só uma comparação de
    // timestamps (custo desprezível) que, corretamente, continua
    // podendo colocar a instância pra "dormir" sozinha por inatividade
    // mesmo invisível — reduz atividade ainda mais, não o contrário. ----
    function pause() {
      idlePaused = true;
      clearTimeout(peekTimer);
      clearPeekLookTimers();
      clearInterval(idleCheckInterval);
      idleCheckInterval = null;
      stopIdleLook();
      clearTimeout(zzzTimer);
      zzzTimer = null;
      clearTimeout(yawnTimer);
      yawnTimer = null;
      if (restingPending) {
        restingPending = false;
        mascot.classList.remove("pm-yawning");
      }
    }
    function resume() {
      idlePaused = false;
      if (!idleCheckInterval) idleCheckInterval = setInterval(idleCheckTick, 400);
      if (getState() === STATE.HIDDEN) schedulePeek();
      if (isResting()) snoreStep();
    }

    return {
      schedulePeek: schedulePeek,
      cancelPeek: cancelPeek,
      stopIdleLook: stopIdleLook,
      wakeFromResting: wakeFromResting,
      pause: pause,
      resume: resume,
      destroy: destroy,
    };
  }


  // ---- #erro-de-rede: generaliza a reação de erro de JavaScript já
  // existente (ver page-events.js) pra falhas de rede de verdade —
  // fetch() respondendo com status >= 400 ou rejeitando (erro de
  // rede/CORS), e XMLHttpRequest terminando em erro/timeout ou com
  // status >= 400. Interceptar fetch/XHR globalmente é sensível, então
  // o monkey-patch aqui é estritamente TRANSPARENTE: nunca lança nem
  // suprime nada por conta própria, sempre repassa a chamada original
  // (ou a Promise original) exatamente como ela viria sem este módulo —
  // só observa o resultado "por cima", depois de repassar. Instalado
  // uma única vez por página (igual a attention.js/konami.js, via uma
  // flag em window, não module-scope, pra cobrir o caso raro de duas
  // cópias do bundle na mesma página), independente de quantas
  // instâncias do mascote existirem. Só é ativado de fato (ver
  // page-events.js) quando alguma instância tem debug:true — nenhuma
  // instância "normal" paga o custo nem muda o comportamento de rede da
  // página à toa. ----
  var NET_ERROR_LISTENERS = (window.__pageMascotNetListeners = window.__pageMascotNetListeners || []);

  function notifyNetError() {
    for (var i = 0; i < NET_ERROR_LISTENERS.length; i++) {
      try {
        NET_ERROR_LISTENERS[i]();
      } catch (e) {
        /* um assinante não pode derrubar os outros nem a interceptação */
      }
    }
  }

  function installNetworkPatch() {
    if (window.__pageMascotNetPatched) return;
    window.__pageMascotNetPatched = true;
    if (typeof window.fetch === "function") {
      var originalFetch = window.fetch;
      window.fetch = function () {
        // "result" é exatamente a Promise que originalFetch devolveria
        // sem este módulo — devolvida tal e qual pra quem chamou
        // fetch(); só penduramos um then()/catch() de observação, que
        // não altera o valor com que ela resolve/rejeita.
        var result = originalFetch.apply(this, arguments);
        if (result && typeof result.then === "function") {
          result.then(
            function (response) {
              if (response && response.status >= 400) notifyNetError();
            },
            function () {
              notifyNetError();
            }
          );
        }
        return result;
      };
    }
    if (typeof window.XMLHttpRequest === "function") {
      var originalOpen = window.XMLHttpRequest.prototype.open;
      window.XMLHttpRequest.prototype.open = function () {
        // addEventListener (não onerror/onload) pra nunca pisar num
        // handler que o próprio código da página já tenha atribuído.
        // Guard por instância (não só por página): páginas que reusam o
        // MESMO objeto XMLHttpRequest pra várias requisições (padrão
        // comum em retries) chamam open() de novo nele — sem o guard,
        // cada chamada empilhava mais um listener, multiplicando
        // notifyNetError() por erro real.
        if (!this.__pageMascotNetBound) {
          this.__pageMascotNetBound = true;
          this.addEventListener("error", notifyNetError);
          this.addEventListener("timeout", notifyNetError);
          this.addEventListener("load", function () {
            if (this.status >= 400) notifyNetError();
          });
        }
        return originalOpen.apply(this, arguments);
      };
    }
  }

  // Inscreve um assinante pra ser avisado (sem nenhum argumento — só
  // "algo deu errado numa requisição") a cada falha de rede observada.
  // Garante a interceptação instalada antes de inscrever. Retorna uma
  // função pra cancelar a inscrição.
  function onNetworkError(cb) {
    installNetworkPatch();
    NET_ERROR_LISTENERS.push(cb);
    return function unsubscribe() {
      var idx = NET_ERROR_LISTENERS.indexOf(cb);
      if (idx >= 0) NET_ERROR_LISTENERS.splice(idx, 1);
    };
  }


  // ---- reações a eventos globais da página: scroll (reposiciona se sair
  // da área visível, comenta perto do fim da página), redimensionamento
  // de janela/zoom, envio/validação de formulário, erro de script e erro
  // de rede (fetch/XHR — modo debug). Isolado do resto do createMascot()
  // porque só reage a eventos de window/document (e, pro erro de rede,
  // a network-monitor.js) e decide, no máximo, chamar
  // startJumpTo/startFallTo — nunca é chamado de dentro da própria
  // locomoção. ----

  function createPageEventReactions(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var clearPatrolTimer = deps.clearPatrolTimer;
    var scrollMode = deps.scrollMode;
    var startFallTo = deps.startFallTo;
    var startJumpTo = deps.startJumpTo;
    var pickNearestTarget = deps.pickNearestTarget;
    var bubble = deps.bubble;
    var t = deps.t;
    var isNearMascot = deps.isNearMascot;
    var setMouth = deps.setMouth;
    var debugEnabled = deps.debugEnabled;
    // ---- #26-viewport: avisa mascot.js quando o elemento-alvo entra/sai
    // da área visível da TELA atual (scroll), pra ele poder zerar os
    // timers por completo (ver pauseAllActivity/resumeAllActivityIfNeeded
    // lá) — bem diferente de handleScrollCheck() logo abaixo, que
    // REPOSICIONA o bichinho quando ele sai de tela. Os dois convivem sem
    // briga: não tem problema o IntersectionObserver reportar "saiu" por
    // um instante até handleScrollCheck() (acionado pelo mesmo scroll)
    // decidir pra onde pular/cair — a próxima entrada reporta "voltou" de
    // novo normalmente. ----
    var onViewportVisibilityChange = deps.onViewportVisibilityChange;

    var bottomCommented = false;
    var formReactCooldownUntil = 0;

    // ---- scroll: se ele sair da área visível, reposiciona ----
    var scrollCheckScheduled = false;
    function onScroll() {
      if (scrollCheckScheduled) return;
      scrollCheckScheduled = true;
      scheduleFrame(function () {
        scrollCheckScheduled = false;
        handleScrollCheck();
      });
    }
    function handleScrollCheck() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var r = mascot.getBoundingClientRect();
      var vh = window.innerHeight;
      var floaty = scrollMode === "float";
      if (r.bottom < 0) {
        clearPatrolTimer();
        startFallTo(pickNearestTarget(), floaty);
      } else if (r.top > vh) {
        clearPatrolTimer();
        startJumpTo(pickNearestTarget(), null, floaty);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    // ---- #26-viewport: IntersectionObserver observando o próprio
    // elemento, threshold 0 ("pelo menos parcialmente visível" já conta
    // como visível). root:null usa o viewport da janela — exatamente o
    // "está na área visível da tela atual" pedido. Sem IntersectionObserver
    // (ambiente muito antigo/teste sem DOM real), simplesmente não
    // observa nada — a instância segue sem esse gatilho extra, só com
    // document.hidden como hoje. ----
    var viewportObserver = null;
    if (onViewportVisibilityChange && typeof IntersectionObserver === "function") {
      viewportObserver = new IntersectionObserver(
        function (entries) {
          var entry = entries[entries.length - 1];
          onViewportVisibilityChange(!!(entry && entry.isIntersecting));
        },
        { root: null, threshold: 0 }
      );
      viewportObserver.observe(mascot);
    }

    // ---- #35: comenta (uma vez por visita) ao chegar perto do fim de
    // uma página comprida ----
    var bottomCheckScheduled = false;
    function onScrollBottomCheck() {
      if (bottomCheckScheduled) return;
      bottomCheckScheduled = true;
      scheduleFrame(function () {
        bottomCheckScheduled = false;
        if (bottomCommented || getState() !== STATE.WALKING || isResting()) return;
        var doc = document.documentElement;
        var scrolled = window.scrollY + window.innerHeight;
        if (doc.scrollHeight > window.innerHeight * 1.3 && scrolled >= doc.scrollHeight - 40) {
          bottomCommented = true;
          bubble.queue(t("bottomOfPage"), 1800);
        }
      });
    }
    window.addEventListener("scroll", onScrollBottomCheck, { passive: true });

    // ---- #8/#38: reposiciona se o redimensionamento da janela (ou o
    // zoom, via visualViewport) deixar ele fora da área visível ----
    var resizeScheduled = false;
    function onWindowResize() {
      if (resizeScheduled) return;
      resizeScheduled = true;
      scheduleFrame(function () {
        resizeScheduled = false;
        handleScrollCheck();
      });
    }
    window.addEventListener("resize", onWindowResize);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", onWindowResize);

    // ---- #19: reage perto de formulários (comemora ao enviar, fica
    // preocupado quando a validação nativa reprova um campo) ----
    function onFormSubmit(e) {
      if (getState() !== STATE.WALKING || isResting()) return;
      if (performance.now() < formReactCooldownUntil) return;
      if (!isNearMascot(e.target, 260)) return;
      formReactCooldownUntil = performance.now() + 6000;
      setMouth("happy");
      bubble.queue(t("formHappy"), 1600);
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 1600);
    }
    function onFormInvalid(e) {
      if (getState() !== STATE.WALKING || isResting()) return;
      if (performance.now() < formReactCooldownUntil) return;
      if (!isNearMascot(e.target, 260)) return;
      formReactCooldownUntil = performance.now() + 6000;
      setMouth("sad");
      bubble.queue(t("formSad"), 1600);
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 1600);
    }
    document.addEventListener("submit", onFormSubmit, true);
    // "invalid" não borbulha — só chega em quem escuta na fase de captura.
    document.addEventListener("invalid", onFormInvalid, true);

    // ---- #39: se algo quebrar na página (debug apenas), fica preocupado ----
    var onWindowError = null;
    // ---- #erro-de-rede: generalização do #39 acima pra falhas de rede
    // de verdade (fetch/XHR — ver network-monitor.js), mesmo gate de
    // debug:true. Reaproveita a mesma reação de humor triste, mas com
    // uma frase mais específica no balão, já que aqui dá pra saber que
    // foi uma requisição (não um erro de script qualquer) que falhou. ----
    var unsubscribeNetworkError = null;
    if (debugEnabled) {
      onWindowError = function () {
        if (getState() === STATE.WALKING || getState() === STATE.JUMPING) {
          setMouth("sad");
          setTimeout(function () {
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 1200);
        }
      };
      window.addEventListener("error", onWindowError);
      unsubscribeNetworkError = onNetworkError(function () {
        if (getState() === STATE.WALKING || getState() === STATE.JUMPING) {
          setMouth("sad");
          bubble.queue(t("networkError"), 1600);
          setTimeout(function () {
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
          }, 1600);
        }
      });
    }

    function destroy() {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScrollBottomCheck);
      window.removeEventListener("resize", onWindowResize);
      if (window.visualViewport) window.visualViewport.removeEventListener("resize", onWindowResize);
      document.removeEventListener("submit", onFormSubmit, true);
      document.removeEventListener("invalid", onFormInvalid, true);
      if (onWindowError) window.removeEventListener("error", onWindowError);
      if (unsubscribeNetworkError) unsubscribeNetworkError();
      if (viewportObserver) viewportObserver.disconnect();
    }

    return {
      destroy: destroy,
    };
  }


  // ---- pequenos efeitos "de enfeite" que só pisca/tocam de vez em
  // quando, sem depender de locomoção: aceno de braço, momento de
  // espelho, piscar de olhos, glitch do robot, chilro do baby-dino,
  // comentário de troca de período do dia, e a folha que cai e pode ser
  // "pega". Isolado do resto do createMascot() porque cada um é só um
  // setTimeout que se reagenda e mexe em classes/som/balão — nenhum
  // deles sobrevive sozinho a um pulo/queda/arrasto no meio (quem chama
  // start/stop decide isso). armWaveTimer/mirrorTimer/periodCheckTimer/
  // leafTimer continuam acessíveis em pauseAmbientTimers/
  // resumeAmbientTimersIfNeeded/finishReturn/destroy em mascot.js, por
  // isso cada um tem seu próprio par schedule/stop aqui, em vez de um
  // destroy() único cobrindo tudo. ----
  function createAmbientFx(deps) {
    var mascot = deps.mascot;
    var mascotSvg = deps.mascotSvg;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var species = deps.species;
    var setMirrorActive = deps.setMirrorActive;
    var audio = deps.audio;
    var bubble = deps.bubble;
    var setMouth = deps.setMouth;
    var emit = deps.emit;
    var t = deps.t;
    var pos = deps.pos;
    var getSize = deps.getSize;
    var applyAmbientAccessories = deps.applyAmbientAccessories;
    var getLastPeriodBucket = deps.getLastPeriodBucket;
    var setLastPeriodBucket = deps.setLastPeriodBucket;
    // #carnaval: confete caindo ao redor enquanto a fantasia de Carnaval
    // estiver ativa — reaproveita o mesmo spawnConfetti() de impact-effects.js
    // (já usado na dança do Konami Code e no react("happy")) em vez de
    // duplicar o sistema de partículas.
    var spawnConfetti = deps.spawnConfetti;
    // #baby-dino-espirro: reaproveita spawnParticles (impact-effects.js) pra uma
    // partícula pequena na hora do espirro — ver scheduleDinoSneeze mais
    // abaixo.
    var spawnParticles = deps.spawnParticles;
    // ---- #sem-esticar-a-pagina: left/top (não transform) além da borda
    // direita/inferior da viewport conta pro scrollWidth/scrollHeight do
    // documento (a esquerda/acima de 0, não — o navegador não cria
    // "scroll negativo" — por isso só as duas abaixo precisam de clamp).
    // Mesmo espírito do clampTravel em impact-effects.js, mas pra uma posição
    // ABSOLUTA de nascimento (poeira do magnetic, folha ambiente), não
    // um deslocamento relativo. ----
    function clampSpawnX(x) {
      var max = window.scrollX + window.innerWidth - 4;
      return x > max ? max : x;
    }
    function clampSpawnY(y) {
      var max = window.scrollY + window.innerHeight - 4;
      return y > max ? max : y;
    }
    // ---- #acessibilidade: opção cirúrgica (distinta de
    // prefers-reduced-motion, que já desliga o recurso inteiro) — só
    // suprime o "glitch" abaixo (troca rápida de opacidade/filtro), o
    // resto da deambulação de enfeite (aceno, espelho, piscar etc.)
    // continua normal mesmo com ela ligada. ----
    var reducedFlash = deps.reducedFlash;

    var armWaveTimer = null;
    var mirrorTimer = null;
    var blinkTimer = null;
    var glitchTimer = null;
    var dinoRoarTimer = null;
    var periodCheckTimer = null;
    var leafTimer = null;
    var carnivalConfettiTimer = null;
    // #robot-led-parado: diferente do glitch (rápido, estroboscópico),
    // essa luzinha é um fade lento — acende só depois de MUITO tempo sem
    // andar de verdade.
    var robotLedTimer = null;
    var robotLedObserver = null;
    var robotLedWasWalking = true;
    // #baby-dino-espirro: espirro raro, bem espaçado.
    var dinoSneezeTimer = null;
    // #magnetic-poeira: poeira ambiente sutil, puxada pro corpo enquanto anda.
    var magneticDustTimer = null;
    var slimeDripTimer = null;
    var cactoFlowerTimer = null;
    var cactoSpineTimer = null;
    var ufoBeamTimer = null;
    var ufoBeepTimer = null;
    var bubbleRiseTimer = null;
    var bubbleGlugTimer = null;
    // ---- os setTimeout "de remover classe" aninhados dentro dos
    // callbacks acima (ex. tirar .pm-waving/.pm-glitching/.pm-sneezing
    // de volta alguns ms depois) não tinham variável própria nem entrada
    // em destroy() — rastreados aqui só pra isso, sem mudar nenhum
    // comportamento (são sempre descartáveis; destruir no meio só evita
    // que mexam em classList de um nó já fora do DOM). ----
    var pendingClassTimers = [];
    function track(id) {
      pendingClassTimers.push(id);
      return id;
    }

    // ---- braços: acenam de vez em quando, não o tempo todo ----
    function scheduleArmWave() {
      clearTimeout(armWaveTimer);
      armWaveTimer = setTimeout(function () {
        if ((getState() === STATE.WALKING || getState() === STATE.JUMPING) && !isResting()) {
          mascot.classList.add("pm-waving");
          track(
            setTimeout(function () {
              mascot.classList.remove("pm-waving");
            }, 950)
          );
        }
        scheduleArmWave();
      }, 3500 + Math.random() * 5000);
    }

    // ---- #9: de vez em quando, um momento de "espelho" com o mouse ----
    function scheduleMirrorMoment() {
      clearTimeout(mirrorTimer);
      mirrorTimer = setTimeout(function () {
        if (getState() === STATE.WALKING && !isResting()) {
          setMirrorActive(true);
          track(
            setTimeout(function () {
              setMirrorActive(false);
              if (getState() === STATE.WALKING) mascotSvg.style.transform = "";
            }, 2800)
          );
        }
        scheduleMirrorMoment();
      }, 14000 + Math.random() * 16000);
    }

    // ---- #11: pisca os olhos de vez em quando, parado ou andando ----
    function scheduleBlink() {
      clearTimeout(blinkTimer);
      blinkTimer = setTimeout(function () {
        if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting()) {
          mascot.classList.add("pm-blinking");
          track(
            setTimeout(function () {
              mascot.classList.remove("pm-blinking");
            }, 120)
          );
        }
        scheduleBlink();
      }, 2500 + Math.random() * 4000);
    }

    // ---- robot: "glitch" visual ocasional ----
    function scheduleGlitch() {
      clearTimeout(glitchTimer);
      glitchTimer = setTimeout(function () {
        if (!reducedFlash && getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting() && Math.random() < 0.5) {
          mascot.classList.add("pm-glitching");
          track(
            setTimeout(function () {
              mascot.classList.remove("pm-glitching");
            }, 220)
          );
        }
        scheduleGlitch();
      }, 6000 + Math.random() * 9000);
    }

    // ---- baby-dino: chilro/rugido fofo ocasional, sem motivo aparente —
    // boca abre + som sintetizado curto ----
    function sfxChirp() {
      audio.sweep(320, 820, 0.09, 0.13, "triangle");
      audio.tone(480, 0.07, "triangle", 0.1, 0.08);
    }
    function scheduleDinoRoar() {
      clearTimeout(dinoRoarTimer);
      dinoRoarTimer = setTimeout(function () {
        if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting() && Math.random() < 0.5) {
          mascot.classList.add("pm-roaring");
          sfxChirp();
          track(
            setTimeout(function () {
              mascot.classList.remove("pm-roaring");
            }, 260)
          );
        }
        scheduleDinoRoar();
      }, 7000 + Math.random() * 10000);
    }

    // ---- robot: luzinha ("LED") que começa a piscar BEM devagar (fade
    // de 2.6s por ciclo, nunca um pisca-pisca rápido — isso é o que o
    // distingue do glitch acima) depois de ficar muito tempo parado de
    // verdade (sem ".pm-walking" — cobre tanto a soneca por inatividade
    // quanto qualquer outra pausa longa), e some assim que volta a andar.
    // Em vez de um polling periódico (que pode "furar" rajadas curtas de
    // caminhada entre pausas de patrulha, contando tempo parado que nunca
    // foi contínuo de verdade), observa só a TRANSIÇÃO real da classe
    // ".pm-walking" via MutationObserver — o timer de ROBOT_LED_IDLE_
    // THRESHOLD_MS só nasce quando ela some, e é cancelado no instante
    // em que reaparece, então sempre mede um intervalo parado contínuo
    // de verdade, não uma amostragem. ----
    var ROBOT_LED_IDLE_THRESHOLD_MS = 25000; // ~25s parado até começar a piscar
    function armRobotLedTimer() {
      clearTimeout(robotLedTimer);
      robotLedTimer = setTimeout(function () {
        if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING) mascot.classList.add("pm-led-blinking");
      }, ROBOT_LED_IDLE_THRESHOLD_MS);
    }
    function onRobotWalkClassChange() {
      var walking = mascot.classList.contains("pm-walking");
      if (walking === robotLedWasWalking) return;
      robotLedWasWalking = walking;
      if (walking) {
        clearTimeout(robotLedTimer);
        mascot.classList.remove("pm-led-blinking");
      } else {
        armRobotLedTimer();
      }
    }
    function scheduleRobotLed() {
      stopRobotLed();
      robotLedWasWalking = mascot.classList.contains("pm-walking");
      if (!robotLedWasWalking) armRobotLedTimer();
      if (window.MutationObserver) {
        robotLedObserver = new MutationObserver(onRobotWalkClassChange);
        robotLedObserver.observe(mascot, { attributes: true, attributeFilter: ["class"] });
      }
    }
    function stopRobotLed() {
      clearTimeout(robotLedTimer);
      if (robotLedObserver) robotLedObserver.disconnect();
      robotLedObserver = null;
      robotLedWasWalking = true;
      mascot.classList.remove("pm-led-blinking");
    }

    // ---- baby-dino: espirro raro, puramente charme — a cabeça recua de
    // leve e "explode" pra frente rápido (ver .pm-sneezing no CSS), com
    // um som curtinho (tone()) e uma partícula pequena. Bem mais raro que
    // o chilro (minutos, não segundos). ----
    var DINO_SNEEZE_MIN_MS = 2 * 60 * 1000;
    var DINO_SNEEZE_MAX_MS = 4 * 60 * 1000;
    function sfxSneeze() {
      audio.tone(190, 0.04, "triangle", 0.07, 0);
      audio.tone(540, 0.06, "triangle", 0.1, 0.05);
    }
    function scheduleDinoSneeze() {
      clearTimeout(dinoSneezeTimer);
      dinoSneezeTimer = setTimeout(function () {
        if (getState() !== STATE.HIDDEN && getState() !== STATE.PEEKING && !isResting()) {
          mascot.classList.add("pm-sneezing");
          sfxSneeze();
          if (spawnParticles) {
            var size = getSize();
            spawnParticles(pos.x + size * 0.75, pos.y + size * 0.3);
          }
          track(
            setTimeout(function () {
              mascot.classList.remove("pm-sneezing");
            }, 420)
          );
        }
        scheduleDinoSneeze();
      }, DINO_SNEEZE_MIN_MS + Math.random() * (DINO_SNEEZE_MAX_MS - DINO_SNEEZE_MIN_MS));
    }

    // ---- magnetic: poeira ambiente sutil, puxada em direção ao corpo
    // enquanto anda (nenhum data-pm-magnetic existe nesta branch — ver
    // README/mascot.js — então é só poeira do ar mesmo, não algo
    // "metálico" específico da página). Cada partícula nasce um pouco
    // afastada do corpo e converge pra ele, sumindo ao "ser absorvida"
    // (ver pm-magnet-dust-pull no CSS). ----
    function spawnMagneticDust() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var dust = document.createElement("div");
      dust.className = "pm-magnet-dust";
      var angle = Math.random() * Math.PI * 2;
      var startDist = size * 1.3 + Math.random() * size * 0.7;
      var cx = pos.x + size / 2;
      var cy = pos.y + size / 2;
      var startX = clampSpawnX(cx + Math.cos(angle) * startDist);
      var startY = clampSpawnY(cy + Math.sin(angle) * startDist);
      dust.style.left = startX + "px";
      dust.style.top = startY + "px";
      dust.style.setProperty("--pm-dx", cx - startX + "px");
      dust.style.setProperty("--pm-dy", cy - startY + "px");
      document.body.appendChild(dust);
      dust.addEventListener("animationend", function () {
        dust.remove();
      });
    }
    function scheduleMagneticDust() {
      clearTimeout(magneticDustTimer);
      magneticDustTimer = setTimeout(function () {
        spawnMagneticDust();
        scheduleMagneticDust();
      }, 900 + Math.random() * 1300);
    }
    function stopMagneticDust() {
      clearTimeout(magneticDustTimer);
    }

    // ---- slime: borbulha/goteja sozinho de vez em quando, puro
    // ambiente (igual a poeira do magnetic acima) — uma gotinha solta
    // que escorrega pra baixo e some, sem afetar comportamento. Lê a cor
    // atual (--pm-color) e copia pro próprio elemento, já que ele vive
    // solto em document.body (fora da árvore de ".pm-mascot" que define
    // essa variável), mesma técnica do rastro de voo em impact-effects.js. ----
    function spawnSlimeDrop() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var drop = document.createElement("div");
      drop.className = "pm-slime-drop";
      drop.style.left = pos.x + size / 2 + "px";
      drop.style.top = pos.y + size * 0.92 + "px";
      drop.style.setProperty("--pm-color", window.getComputedStyle(mascot).getPropertyValue("--pm-color"));
      document.body.appendChild(drop);
      drop.addEventListener("animationend", function () {
        drop.remove();
      });
    }
    function scheduleSlimeDrip() {
      clearTimeout(slimeDripTimer);
      slimeDripTimer = setTimeout(function () {
        spawnSlimeDrop();
        scheduleSlimeDrip();
      }, 8000 + Math.random() * 14000);
    }
    function stopSlimeDrip() {
      clearTimeout(slimeDripTimer);
    }

    // ---- cacto: duas rea­ções ambiente independentes, bem espaçadas no
    // tempo — florzinha rara que desabrocha e murcha no topo do tronco
    // (puro charme, nenhuma função), e um espinho ocasional que se solta
    // e cai (igual a folha abaixo, mas sem a brincadeira de "pegar"). ----
    var CACTO_FLOWER_MIN_MS = 2 * 60 * 1000;
    var CACTO_FLOWER_MAX_MS = 4 * 60 * 1000;
    function spawnCactoFlower() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var flower = document.createElement("div");
      flower.className = "pm-cacto-flower";
      flower.style.left = pos.x + size / 2 - 7 + "px";
      flower.style.top = pos.y - 6 + "px";
      document.body.appendChild(flower);
      flower.addEventListener("animationend", function () {
        flower.remove();
      });
    }
    function scheduleCactoFlower() {
      clearTimeout(cactoFlowerTimer);
      cactoFlowerTimer = setTimeout(function () {
        spawnCactoFlower();
        scheduleCactoFlower();
      }, CACTO_FLOWER_MIN_MS + Math.random() * (CACTO_FLOWER_MAX_MS - CACTO_FLOWER_MIN_MS));
    }
    function stopCactoFlower() {
      clearTimeout(cactoFlowerTimer);
    }
    function spawnCactoSpine() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var spine = document.createElement("div");
      spine.className = "pm-cacto-spine";
      spine.style.left = pos.x + size * 0.5 + (Math.random() * size * 0.5 - size * 0.25) + "px";
      spine.style.top = pos.y + size * 0.25 + Math.random() * size * 0.4 + "px";
      document.body.appendChild(spine);
      spine.addEventListener("animationend", function () {
        spine.remove();
      });
    }
    function scheduleCactoSpine() {
      clearTimeout(cactoSpineTimer);
      cactoSpineTimer = setTimeout(function () {
        spawnCactoSpine();
        scheduleCactoSpine();
      }, 20000 + Math.random() * 25000);
    }
    function stopCactoSpine() {
      clearTimeout(cactoSpineTimer);
    }

    // ---- ufo: duas reações ambiente independentes — feixe de luz
    // cônico que desce por um instante e some (tipo abdução, puro
    // charme visual), e um bipe/zumbido sci-fi curto, sem motivo
    // aparente, só som (sem nenhum elemento visual, diferente de todo
    // o resto desta seção). ----
    var UFO_BEAM_MIN_MS = 45000;
    var UFO_BEAM_MAX_MS = 90000;
    function spawnUfoBeam() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var beam = document.createElement("div");
      beam.className = "pm-ufo-beam";
      beam.style.left = pos.x + size * 0.3 + "px";
      beam.style.top = pos.y + size * 0.85 + "px";
      beam.style.width = size * 0.4 + "px";
      beam.style.height = size * 0.9 + "px";
      document.body.appendChild(beam);
      beam.addEventListener("animationend", function () {
        beam.remove();
      });
    }
    function scheduleUfoBeam() {
      clearTimeout(ufoBeamTimer);
      ufoBeamTimer = setTimeout(function () {
        spawnUfoBeam();
        scheduleUfoBeam();
      }, UFO_BEAM_MIN_MS + Math.random() * (UFO_BEAM_MAX_MS - UFO_BEAM_MIN_MS));
    }
    function stopUfoBeam() {
      clearTimeout(ufoBeamTimer);
    }
    function sfxUfoBeep() {
      audio.tone(880, 0.05, "square", 0.08, 0);
      audio.tone(660, 0.05, "square", 0.08, 0.08);
      audio.tone(990, 0.06, "square", 0.07, 0.16);
    }
    function scheduleUfoBeep() {
      clearTimeout(ufoBeepTimer);
      ufoBeepTimer = setTimeout(function () {
        if (getState() === STATE.WALKING && !isResting() && Math.random() < 0.5) sfxUfoBeep();
        scheduleUfoBeep();
      }, 8000 + Math.random() * 12000);
    }
    function stopUfoBeep() {
      clearTimeout(ufoBeepTimer);
    }

    // ---- fish-in-bubble: duas reações ambiente independentes — uma
    // bolhinha pequena que sobe da bolha principal e some perto do topo
    // (puro charme visual, mesma técnica da gotinha do slime, só subindo
    // em vez de escorregando) e um "glub-glub" curto e grave, sem motivo
    // aparente, só som (igual o bipe do ufo). ----
    function spawnBubbleRise() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var drop = document.createElement("div");
      drop.className = "pm-bubble-rise";
      drop.style.left = pos.x + size * (0.35 + Math.random() * 0.3) + "px";
      drop.style.top = pos.y + size * 0.55 + "px";
      document.body.appendChild(drop);
      drop.addEventListener("animationend", function () {
        drop.remove();
      });
    }
    function scheduleBubbleRise() {
      clearTimeout(bubbleRiseTimer);
      bubbleRiseTimer = setTimeout(function () {
        spawnBubbleRise();
        scheduleBubbleRise();
      }, 6000 + Math.random() * 10000);
    }
    function stopBubbleRise() {
      clearTimeout(bubbleRiseTimer);
    }
    function sfxBubbleGlug() {
      audio.tone(220, 0.07, "sine", 0.07, 0);
      audio.tone(180, 0.08, "sine", 0.07, 0.09);
    }
    function scheduleBubbleGlug() {
      clearTimeout(bubbleGlugTimer);
      bubbleGlugTimer = setTimeout(function () {
        if (getState() === STATE.WALKING && !isResting() && Math.random() < 0.5) sfxBubbleGlug();
        scheduleBubbleGlug();
      }, 9000 + Math.random() * 14000);
    }
    function stopBubbleGlug() {
      clearTimeout(bubbleGlugTimer);
    }

    // ---- #40: se a sessão atravessar de manhã pra tarde (etc.), um
    // comentário extra, além do que já diz ao sair ----
    function schedulePeriodCheck() {
      clearTimeout(periodCheckTimer);
      periodCheckTimer = setTimeout(function () {
        applyAmbientAccessories();
        if (getState() === STATE.WALKING && !isResting()) {
          var hour = new Date().getHours();
          var bucket = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
          var lastBucket = getLastPeriodBucket();
          if (lastBucket && bucket !== lastBucket) bubble.queue(t(bucket), 1600);
          setLastPeriodBucket(bucket);
        }
        schedulePeriodCheck();
      }, 5 * 60 * 1000);
    }

    // ---- #41: de vez em quando, uma folha cai por perto — se ele
    // continuar parado bem embaixo quando ela chegar ao chão, "pega" ----
    function spawnLeaf() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var size = getSize();
      var leaf = document.createElement("div");
      leaf.className = "pm-leaf";
      var startX = clampSpawnX(pos.x + size / 2 + (Math.random() * 160 - 80));
      leaf.style.left = startX + "px";
      leaf.style.top = pos.y - 220 + "px";
      document.body.appendChild(leaf);
      leaf.addEventListener("animationend", function () {
        var leafRect = leaf.getBoundingClientRect();
        leaf.remove();
        if (getState() !== STATE.WALKING || isResting()) return;
        var mr = mascot.getBoundingClientRect();
        if (Math.abs(leafRect.left - (mr.left + mr.width / 2)) < size * 0.6) {
          mascot.classList.add("pm-waving");
          setMouth("happy");
          bubble.queue(t("caught"), 1300);
          emit("catch", {});
          track(
            setTimeout(function () {
              mascot.classList.remove("pm-waving");
              if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
            }, 900)
          );
        }
      });
    }
    function scheduleLeaf() {
      clearTimeout(leafTimer);
      leafTimer = setTimeout(function () {
        spawnLeaf();
        scheduleLeaf();
      }, 20000 + Math.random() * 25000);
    }

    // #carnaval: confete periódico enquanto anda por aí com a fantasia
    // de Carnaval ativa (checa a própria classe, que não muda depois de
    // criado — ver applyCostume() em appearance.js — em vez de guardar
    // esse estado duplicado aqui).
    function scheduleCarnivalConfetti() {
      clearTimeout(carnivalConfettiTimer);
      carnivalConfettiTimer = setTimeout(function () {
        if (mascot.classList.contains("pm-costume-carnival") && getState() === STATE.WALKING && !isResting()) {
          spawnConfetti();
        }
        scheduleCarnivalConfetti();
      }, 6000 + Math.random() * 6000);
    }
    function stopCarnivalConfetti() {
      clearTimeout(carnivalConfettiTimer);
    }

    function stopArmWave() {
      clearTimeout(armWaveTimer);
    }
    function stopMirror() {
      clearTimeout(mirrorTimer);
    }
    function stopPeriodCheck() {
      clearTimeout(periodCheckTimer);
    }
    function stopLeaf() {
      clearTimeout(leafTimer);
    }

    function destroy() {
      clearTimeout(armWaveTimer);
      clearTimeout(mirrorTimer);
      clearTimeout(blinkTimer);
      clearTimeout(glitchTimer);
      clearTimeout(dinoRoarTimer);
      clearTimeout(leafTimer);
      clearTimeout(periodCheckTimer);
      clearTimeout(carnivalConfettiTimer);
      clearTimeout(robotLedTimer);
      if (robotLedObserver) robotLedObserver.disconnect();
      clearTimeout(dinoSneezeTimer);
      clearTimeout(magneticDustTimer);
      clearTimeout(slimeDripTimer);
      clearTimeout(cactoFlowerTimer);
      clearTimeout(cactoSpineTimer);
      clearTimeout(ufoBeamTimer);
      clearTimeout(ufoBeepTimer);
      clearTimeout(bubbleRiseTimer);
      clearTimeout(bubbleGlugTimer);
      pendingClassTimers.forEach(clearTimeout);
      pendingClassTimers.length = 0;
    }

    return {
      scheduleArmWave: scheduleArmWave,
      scheduleMirrorMoment: scheduleMirrorMoment,
      scheduleBlink: scheduleBlink,
      scheduleGlitch: scheduleGlitch,
      scheduleDinoRoar: scheduleDinoRoar,
      schedulePeriodCheck: schedulePeriodCheck,
      scheduleLeaf: scheduleLeaf,
      scheduleCarnivalConfetti: scheduleCarnivalConfetti,
      scheduleRobotLed: scheduleRobotLed,
      stopRobotLed: stopRobotLed,
      scheduleDinoSneeze: scheduleDinoSneeze,
      scheduleMagneticDust: scheduleMagneticDust,
      stopMagneticDust: stopMagneticDust,
      scheduleSlimeDrip: scheduleSlimeDrip,
      stopSlimeDrip: stopSlimeDrip,
      scheduleCactoFlower: scheduleCactoFlower,
      stopCactoFlower: stopCactoFlower,
      scheduleCactoSpine: scheduleCactoSpine,
      stopCactoSpine: stopCactoSpine,
      scheduleUfoBeam: scheduleUfoBeam,
      stopUfoBeam: stopUfoBeam,
      scheduleUfoBeep: scheduleUfoBeep,
      stopUfoBeep: stopUfoBeep,
      scheduleBubbleRise: scheduleBubbleRise,
      stopBubbleRise: stopBubbleRise,
      scheduleBubbleGlug: scheduleBubbleGlug,
      stopBubbleGlug: stopBubbleGlug,
      stopArmWave: stopArmWave,
      stopMirror: stopMirror,
      stopPeriodCheck: stopPeriodCheck,
      stopLeaf: stopLeaf,
      stopCarnivalConfetti: stopCarnivalConfetti,
      destroy: destroy,
    };
  }


  // ---- pequenos efeitos "de impacto" sem estado próprio: partículas ao
  // emergir, confete (dança/comemoração), tropeço, e o susto de clicar
  // fora dele — tudo side-effect puro em cima do DOM/áudio/balão, sem
  // nunca mexer no loop de locomoção. Por isso fica fora daqui
  // dance()/fleeFromCursor(), que cancelam/reiniciam o rAF e por isso
  // continuam em mascot.js. ----

  function createEffects(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var wakeFromResting = deps.wakeFromResting;
    var setMouth = deps.setMouth;
    var emit = deps.emit;
    var audio = deps.audio;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var isOwnElement = deps.isOwnElement;
    var touchMouseActivity = deps.touchMouseActivity;

    // ---- #sem-esticar-a-pagina: --pm-dx/--pm-dy viram um transform CSS
    // (ver pm-particle-burst/pm-confetti-fall no CSS), e um transform sem
    // limite CONTA pro scrollWidth/scrollHeight do documento mesmo sem
    // nenhum overflow:visible explícito — perto de uma borda (ex.: o
    // próprio mascote ricocheteando bem na parede direita do arremesso),
    // a explosão de partículas empurrava a página pra ficar mais larga
    // que a viewport por ~600ms (no mobile isso aparece como a página
    // "esticando"/dando zoom out sozinha em vez de só mostrar o baque).
    // Encurta o alcance na mesma direção em vez de cancelar o efeito —
    // longe de qualquer borda, nunca entra em ação. ----
    function clampTravel(originPx, deltaPx, axis, finalMultiplier) {
      var mult = finalMultiplier || 1;
      var min = (axis === "x" ? window.scrollX : window.scrollY) + 4;
      var max = min + (axis === "x" ? window.innerWidth : window.innerHeight) - 8;
      var finalPx = originPx + deltaPx * mult;
      if (finalPx > max) return (max - originPx) / mult;
      if (finalPx < min) return (min - originPx) / mult;
      return deltaPx;
    }

    function spawnParticles(x, y) {
      for (var i = 0; i < 10; i++) {
        var angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9;
        var dist = 18 + Math.random() * 46;
        var dx = clampTravel(x, Math.cos(angle) * dist, "x");
        var dy = clampTravel(y, Math.sin(angle) * dist, "y");
        var p = document.createElement("div");
        p.className = "pm-particle";
        p.style.left = x + "px";
        p.style.top = y + "px";
        p.style.setProperty("--pm-dx", dx + "px");
        p.style.setProperty("--pm-dy", dy + "px");
        document.body.appendChild(p);
        (function (el) {
          setTimeout(function () {
            el.remove();
          }, 600);
        })(p);
      }
    }

    // ---- #28: confete colorido — na dança do Konami Code e no
    // react("happy") público (ideia #22) ----
    var CONFETTI_COLORS = ["#ff6ec7", "#ffd54a", "#4fd1c5", "#7c83fd", "#ff8a3d"];
    function spawnConfetti() {
      var r = mascot.getBoundingClientRect();
      var cx = r.left + window.scrollX + r.width / 2;
      var cy = r.top + window.scrollY;
      for (var i = 0; i < 14; i++) {
        var p = document.createElement("div");
        p.className = "pm-confetti";
        p.style.left = cx + "px";
        p.style.top = cy + "px";
        p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        // #sem-esticar-a-pagina: o keyframe final soma --pm-dx * 1.4 (ver
        // pm-confetti-fall no CSS) — o clamp precisa prever esse alcance
        // real, não só o valor bruto aqui.
        p.style.setProperty("--pm-dx", clampTravel(cx, (Math.random() * 2 - 1) * 70, "x", 1.4) + "px");
        p.style.setProperty("--pm-dy", -40 - Math.random() * 60 + "px");
        p.style.setProperty("--pm-rot", Math.random() * 720 - 360 + "deg");
        document.body.appendChild(p);
        (function (el) {
          setTimeout(function () {
            el.remove();
          }, 900);
        })(p);
      }
    }

    // ---- #circle-marca-de-pneu: traço sutil e semi-transparente deixado
    // periodicamente na "borda" (chão) enquanto o circle rola de verdade
    // (ver circleAdvance em species-movement.js) — some sozinho via
    // transição de opacidade do CSS, mesmo padrão de criação/limpeza de
    // elemento temporário de spawnParticles/spawnConfetti acima. ----
    function spawnTireMark(x, y) {
      var m = document.createElement("div");
      m.className = "pm-tire-mark";
      m.style.left = x + "px";
      m.style.top = y + "px";
      document.body.appendChild(m);
      setTimeout(function () {
        m.classList.add("pm-tire-mark-fade");
      }, 1200);
      setTimeout(function () {
        m.remove();
      }, 2600);
    }

    // ---- #rastro-de-voo: cópia semi-transparente e decrescente do
    // sprite, deixada pra trás a cada poucos quadros durante o voo
    // rápido do arremesso (ver throwStep em mascot.js, que já limita a
    // FREQUÊNCIA de chamada — aqui só falta tetar a QUANTIDADE viva ao
    // mesmo tempo, TRAIL_MAX, e garantir que cada uma suma sozinha).
    // Clona só o .pm-svg (não o .pm-mascot inteiro) pra não duplicar
    // balão/fantasia/outros overlays — e copia as variáveis de cor
    // (custom properties, só elas, nunca o style inteiro, que poderia
    // trazer junto um "transition" inline de setSize() em andamento e
    // brigar com a transição de opacidade do próprio rastro) do
    // elemento real pro clone, senão fill:var(--pm-color) não acharia
    // nada herdado (o clone vai direto pro <body>, fora de .pm-mascot).
    var TRAIL_MAX = 5;
    var TRAIL_LIFE_MS = 260;
    var trailEls = [];
    function spawnTrail(x, y, sizePx) {
      var svgEl = mascot.querySelector(".pm-svg");
      if (!svgEl) return;
      while (trailEls.length >= TRAIL_MAX) {
        var oldest = trailEls.shift();
        if (oldest.parentNode) oldest.remove();
      }
      var cs = window.getComputedStyle(mascot);
      var el = document.createElement("div");
      el.className = "pm-trail";
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.style.width = sizePx + "px";
      el.style.height = sizePx + "px";
      el.style.setProperty("--pm-color", cs.getPropertyValue("--pm-color"));
      el.style.setProperty("--pm-color-2", cs.getPropertyValue("--pm-color-2"));
      el.style.setProperty("--pm-eye-color", cs.getPropertyValue("--pm-eye-color"));
      var svgClone = svgEl.cloneNode(true);
      // Preserva a direção (espelhamento) que o .pm-facing-left normalmente
      // dá via CSS (que exige a classe no próprio .pm-mascot ancestral,
      // ausente aqui) — direto no clone, pra não deixar o rastro sempre
      // "olhando" pra direita mesmo arremessado indo pra esquerda.
      if (mascot.classList.contains("pm-facing-left")) {
        svgClone.style.transform = "scaleX(-1)";
      }
      el.appendChild(svgClone);
      document.body.appendChild(el);
      trailEls.push(el);
      // Começa opaco (ver .pm-trail no CSS) e só move pra opacity:0 no
      // quadro seguinte — sem esse adiamento de 1 frame, a transição de
      // opacidade nunca dispara (o navegador aplicaria os dois estados
      // no mesmo paint).
      scheduleFrame(function () {
        el.classList.add("pm-trail-fade");
      });
      setTimeout(function () {
        var idx = trailEls.indexOf(el);
        if (idx !== -1) trailEls.splice(idx, 1);
        el.remove();
      }, TRAIL_LIFE_MS);
    }

    function playStumble(sayPhrase) {
      mascot.classList.add("pm-stumble");
      audio.tone(160, 0.05, "square", 0.08, 0);
      setTimeout(function () {
        mascot.classList.remove("pm-stumble");
      }, 420);
      if (sayPhrase && Math.random() < 0.5) bubble.queue(randomFrom(dict.stumble), 1300);
    }

    // ---- #5: reage (se assusta) quando algo fora dele é clicado ----
    function startle() {
      if (isResting()) wakeFromResting();
      setMouth("surprised");
      mascot.classList.add("pm-startled");
      setTimeout(function () {
        mascot.classList.remove("pm-startled");
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, 260);
      emit("startle", {});
    }
    function onDocumentClick(e) {
      touchMouseActivity();
      if (getState() !== STATE.WALKING && getState() !== STATE.JUMPING) return;
      if (mascot.contains(e.target) || isOwnElement(e.target)) return;
      if (Math.random() < 0.15) startle();
    }
    document.addEventListener("click", onDocumentClick);

    function destroy() {
      document.removeEventListener("click", onDocumentClick);
      // Sem isso, destruir a instância em pleno voo (arremesso) deixava
      // pra trás qualquer rastro ainda vivo, órfão no <body> pro resto
      // da vida da página (o setTimeout de cada um nunca mais tem efeito
      // nenhum depois de já ter sido removido aqui).
      trailEls.forEach(function (el) {
        el.remove();
      });
      trailEls.length = 0;
    }

    return {
      spawnParticles: spawnParticles,
      spawnConfetti: spawnConfetti,
      spawnTireMark: spawnTireMark,
      spawnTrail: spawnTrail,
      playStumble: playStumble,
      startle: startle,
      destroy: destroy,
    };
  }


  // ---- #ideias-fora-da-caixa: reações passivas a sinais do AMBIENTE da
  // página/navegador — nunca do próprio corpo/locomoção (isso continua
  // em mascot.js) e nunca do conteúdo copiado/selecionado (ver a exceção
  // pontual e documentada do clipboard em mascot.js, bem mais estrita).
  // Cada reação só dispara com o bichinho de fato visível e andando
  // (canReact()), tem seu próprio cooldown (a maioria "uma vez só" por
  // sessão) e nunca interfere no que está observando — só lê, nunca
  // bloqueia/transforma um evento real da página. Isolado do resto de
  // createMascot() pelo mesmo padrão de deps-injection de proximity.js/
  // impact-effects.js. ----
  function createAwarenessReactions(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var setMouth = deps.setMouth;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var startle = deps.startle;
    var getLastMouseMove = deps.getLastMouseMove;

    function canReact() {
      // document.hidden (nunca state===WALKING sozinho, que não muda
      // enquanto a aba fica em segundo plano — ver pauseAllActivity em
      // mascot.js) evita reações/balões acumulando fora da vista.
      return getState() === STATE.WALKING && !isResting() && !document.hidden;
    }
    function resetMouthSoon(ms) {
      setTimeout(function () {
        if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
      }, ms || 1400);
    }

    var timers = [];
    function after(fn, ms) {
      var id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    }
    var intervals = [];
    function every(fn, ms) {
      var id = setInterval(fn, ms);
      intervals.push(id);
      return id;
    }

    // ---- #1: lê o <title> da aba (só o texto, nunca o resto da página)
    // e reage quando ele muda pra uma cara de erro ou de sucesso ----
    var lastTitle = document.title;
    var titleCooldownUntil = 0;
    var TITLE_ERROR_RE = /erro|error|falhou|failed|404|500|exception/i;
    var TITLE_SUCCESS_RE = /sucesso|success|parabéns|parabens|congrat|ganhador|winner/i;
    function titleCheckTick() {
      if (document.title === lastTitle) return;
      lastTitle = document.title;
      if (!canReact() || performance.now() < titleCooldownUntil) return;
      if (TITLE_ERROR_RE.test(lastTitle)) {
        titleCooldownUntil = performance.now() + 12000;
        setMouth("sad");
        bubble.queue(randomFrom(dict.titleErrorReaction), 1800);
        resetMouthSoon(1800);
      } else if (TITLE_SUCCESS_RE.test(lastTitle)) {
        titleCooldownUntil = performance.now() + 12000;
        setMouth("happy");
        bubble.queue(randomFrom(dict.titleSuccessReaction), 1800);
        resetMouthSoon(1800);
      }
    }
    every(titleCheckTick, 2500);

    // ---- #2: percebe erro de JS sem nunca engolir/alterar o erro
    // real — sempre repassa pro console.error/handler original antes
    // (ou depois) de reagir. Patch GLOBAL (uma vez só por página, flag
    // em window), já que console/onerror não são por instância. ----
    var jsErrorCooldownUntil = 0;
    function reactToJsError() {
      if (!canReact() || performance.now() < jsErrorCooldownUntil) return;
      jsErrorCooldownUntil = performance.now() + 8000;
      setMouth("surprised");
      bubble.queue(randomFrom(dict.jsErrorReaction), 1700);
      resetMouthSoon(1700);
    }
    if (!window.__pageMascotConsolePatched) {
      window.__pageMascotConsolePatched = true;
      window.__pageMascotOnJsError = [];
      var origConsoleError = console.error;
      console.error = function () {
        origConsoleError.apply(console, arguments);
        window.__pageMascotOnJsError.forEach(function (cb) {
          cb();
        });
      };
      window.addEventListener("error", function () {
        window.__pageMascotOnJsError.forEach(function (cb) {
          cb();
        });
      });
    }
    window.__pageMascotOnJsError.push(reactToJsError);

    // ---- #3: implicância com Comic Sans — varredura leve (amostra
    // limitada de elementos, não o DOM inteiro) uma vez por sessão ----
    var comicSansChecked = false;
    // ---- #performance: antes, document.querySelectorAll("*") materializava
    // TODO nó da página pra só então amostrar ~60 deles — com várias
    // instâncias criadas perto uma da outra (cada uma roda esta checagem
    // uma vez, ~2.2s depois de criada), isso virava um pico de centenas
    // de milhares de nós percorridos de uma vez só, logo no começo da
    // página. TreeWalker visita nó por nó sem nunca alocar essa lista
    // inteira, e pára assim que junta COMIC_SANS_MAX_SAMPLES amostras —
    // em página grande, isso examina só os primeiros ~COMIC_SANS_STRIDE *
    // COMIC_SANS_MAX_SAMPLES nós em vez de um espalhamento uniforme pela
    // página inteira; troca aceitável pra uma checagem que já era "leve"
    // e puramente cosmética de propósito. ----
    var COMIC_SANS_STRIDE = 37;
    var COMIC_SANS_MAX_SAMPLES = 60;
    function checkComicSans() {
      if (comicSansChecked || !canReact()) return;
      comicSansChecked = true;
      var root = document.body || document.documentElement;
      if (!root) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      var seen = 0;
      var samples = 0;
      while (samples < COMIC_SANS_MAX_SAMPLES && walker.nextNode()) {
        seen++;
        if ((seen - 1) % COMIC_SANS_STRIDE !== 0) continue;
        samples++;
        var el = walker.currentNode;
        if (mascot.contains(el)) continue;
        var ff = window.getComputedStyle(el).fontFamily;
        if (ff && /comic sans/i.test(ff)) {
          setMouth("sad");
          bubble.queue(randomFrom(dict.uglyFontReaction), 2000);
          resetMouthSoon(2000);
          return;
        }
      }
    }

    // ---- #4: percebe banner de cookie/consentimento (padrões comuns de
    // id/classe), só enquanto ele ainda não foi dispensado ----
    var cookieBannerDone = false;
    function checkCookieBanner() {
      if (cookieBannerDone || !canReact()) return;
      var candidates = document.querySelectorAll(
        '[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="gdpr" i], [class*="gdpr" i]'
      );
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (mascot.contains(el)) continue;
        var r = el.getBoundingClientRect();
        if (r.width > 150 && r.height > 30 && window.getComputedStyle(el).visibility !== "hidden") {
          cookieBannerDone = true;
          setMouth("sad");
          bubble.queue(randomFrom(dict.cookieBannerReaction), 2000);
          resetMouthSoon(2000);
          return;
        }
      }
    }

    // ---- #6: sussurra uma saudação baseada no fuso horário real do
    // visitante — só a hora local (já é o fuso do próprio navegador) e
    // o NOME do fuso via Intl, nunca geolocalização. Uma vez por sessão. ----
    function whisperTimezone() {
      if (!canReact()) return;
      var tz = "?";
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "?";
      } catch (e) {
        /* Intl indisponível — segue sem nome de fuso */
      }
      var hour = new Date().getHours();
      var key = hour < 5 || hour >= 19 ? "knowsYourTimeEvening" : hour < 12 ? "knowsYourTimeMorning" : "knowsYourTimeAfternoon";
      var text = (dict[key] || "").replace("{tz}", tz);
      if (!text) return;
      bubble.queue(text, 2600);
    }

    // ---- #12: quebra de personagem só em ambiente de desenvolvimento
    // (localhost/127.0.0.1/*.localhost/*.test) — uma vez por sessão ----
    function maybeDevModeComment() {
      if (!canReact()) return;
      var h = location.hostname;
      var isDev = h === "localhost" || h === "127.0.0.1" || h === "[::1]" || /\.localhost$|\.test$/.test(h);
      if (!isDev) return;
      bubble.queue(randomFrom(dict.devModeComment), 2200);
    }

    // ---- #50: reconhece a demo oficial (o próprio domínio do projeto)
    // e solta uma linha única que não existe em nenhum outro site ----
    function maybeHomeSweetHome() {
      if (!canReact()) return;
      if (location.hostname !== "caiofalcaosilva.github.io") return;
      bubble.queue(dict.homeSweetHome, 2600);
    }

    // Os quatro "comentários de uma vez só" acima disparam em instantes
    // levemente escalonados após a construção, como se fossem reparando
    // no ambiente aos poucos — nunca todos no mesmo frame.
    after(checkComicSans, 2200);
    after(checkCookieBanner, 1200);
    after(whisperTimezone, 9000 + Math.random() * 6000);
    after(maybeDevModeComment, 3200);
    after(maybeHomeSweetHome, 4200);
    // Cookie banners aparecem e são dispensados rápido — tenta mais
    // algumas vezes nos primeiros segundos, depois desiste.
    every(checkCookieBanner, 1500);
    after(function () {
      cookieBannerDone = true;
    }, 20000);

    // ---- #17: fica nervoso se a PRÓPRIA página começar a compartilhar
    // a tela (nunca detecta um compartilhamento de fora — isso o
    // JavaScript não expõe, por privacidade). Patch GLOBAL, uma vez por
    // página, da mesma forma que #2 acima. ----
    var screenShareCooldownUntil = 0;
    function reactToScreenShare() {
      if (!canReact() || performance.now() < screenShareCooldownUntil) return;
      screenShareCooldownUntil = performance.now() + 30000;
      if (startle) startle();
      bubble.queue(randomFrom(dict.screenShareNervous), 2000);
    }
    if (!window.__pageMascotScreenShareOnFns) {
      window.__pageMascotScreenShareOnFns = [];
      if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && !window.__pageMascotScreenSharePatched) {
        window.__pageMascotScreenSharePatched = true;
        var origGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getDisplayMedia = function () {
          window.__pageMascotScreenShareOnFns.forEach(function (cb) {
            cb();
          });
          return origGetDisplayMedia.apply(navigator.mediaDevices, arguments);
        };
      }
    }
    window.__pageMascotScreenShareOnFns.push(reactToScreenShare);

    // ---- #26: "derrete" se perceber o DevTools aberto — heurística
    // clássica de diferença entre outer/inner, exigindo 2 leituras
    // seguidas (3s) acima do limiar antes de disparar, pra não confundir
    // com um redimensionamento manual de janela qualquer. Só reage na
    // transição fechado->aberto (não fica repetindo enquanto continua
    // aberto), e pode disparar de novo se fechar e abrir outra vez. ----
    var DEVTOOLS_THRESHOLD = 160;
    var devtoolsStreak = 0;
    var devtoolsOpenState = false;
    function devtoolsCheckTick() {
      var widthDiff = window.outerWidth - window.innerWidth;
      var heightDiff = window.outerHeight - window.innerHeight;
      var looksOpen = widthDiff > DEVTOOLS_THRESHOLD || heightDiff > DEVTOOLS_THRESHOLD;
      devtoolsStreak = looksOpen ? devtoolsStreak + 1 : 0;
      var sustainedOpen = devtoolsStreak >= 2;
      if (sustainedOpen && !devtoolsOpenState) {
        devtoolsOpenState = true;
        if (canReact()) {
          mascot.classList.add("pm-melting");
          bubble.queue(randomFrom(dict.devtoolsMeltComment), 2200);
          after(function () {
            mascot.classList.remove("pm-melting");
          }, 2600);
        }
      } else if (!looksOpen) {
        devtoolsOpenState = false;
      }
    }
    every(devtoolsCheckTick, 1500);

    // ---- #31: percebe indecisão de aba — muitas trocas (ficou
    // escondida/voltou) numa janela curta de tempo ----
    var hiddenAtTimestamps = [];
    var tabIndecisionCooldownUntil = 0;
    function onVisibilityForIndecision() {
      if (!document.hidden) return;
      var now = performance.now();
      hiddenAtTimestamps.push(now);
      while (hiddenAtTimestamps.length && now - hiddenAtTimestamps[0] > 20000) hiddenAtTimestamps.shift();
      if (hiddenAtTimestamps.length >= 4 && now > tabIndecisionCooldownUntil) {
        tabIndecisionCooldownUntil = now + 30000;
        hiddenAtTimestamps.length = 0;
        // A reação só aparece quando ele voltar a ficar visível de
        // verdade (ver resumeAllActivityIfNeeded em mascot.js) — fica
        // pendente e dispara na próxima vez que canReact() for true.
        pendingTabIndecision = true;
      }
    }
    var pendingTabIndecision = false;
    function tabIndecisionFlushTick() {
      if (!pendingTabIndecision || !canReact()) return;
      pendingTabIndecision = false;
      bubble.queue(randomFrom(dict.tabIndecisionComment), 2000);
    }
    document.addEventListener("visibilitychange", onVisibilityForIndecision);
    every(tabIndecisionFlushTick, 1000);

    // ---- #32: detecta zoom de acessibilidade bem alto (heurística
    // outerWidth/innerWidth — não existe uma API direta de zoom de
    // página) e troca o balão pra um modo de letras maiores ----
    function zoomCheckTick() {
      if (!window.outerWidth || !window.innerWidth) return;
      var pct = (window.outerWidth / window.innerWidth) * 100;
      mascot.classList.toggle("pm-big-letters", pct > 150);
    }
    every(zoomCheckTick, 3000);

    // ---- #34: reconhece um padrão de "rage click" em OUTRO lugar da
    // página (cliques no próprio bichinho já têm sua reação de
    // irritação própria, ver mood.js/registerPoke) — cliques muito
    // rápidos e repetidos quase no mesmo pixel ----
    var rageClicks = [];
    var rageClickCooldownUntil = 0;
    function onDocumentClickForRage(e) {
      if (mascot.contains(e.target)) return;
      var now = performance.now();
      rageClicks.push({ x: e.clientX, y: e.clientY, t: now });
      while (rageClicks.length && now - rageClicks[0].t > 900) rageClicks.shift();
      if (rageClicks.length < 4 || now < rageClickCooldownUntil) return;
      var first = rageClicks[0];
      var allClose = rageClicks.every(function (c) {
        return Math.hypot(c.x - first.x, c.y - first.y) < 30;
      });
      if (!allClose || !canReact()) return;
      rageClickCooldownUntil = now + 15000;
      rageClicks.length = 0;
      if (startle) startle();
      bubble.queue(randomFrom(dict.rageClickConcern), 2200);
    }
    document.addEventListener("click", onDocumentClickForRage, true);

    // ---- #25: sujeira procedural de negligência — 3 estágios de
    // poeira visual (só classes CSS, nunca CSS Houdini Paint Worklet,
    // que o Firefox/Safari não suportam) conforme o tempo desde o
    // último movimento de mouse em QUALQUER lugar da página (mesmo
    // sinal que idle.js já usa pra tristeza/soneca por negligência, ver
    // dinoNeglected/enterResting em idle.js). Só é removida de verdade
    // com um carinho de verdade (ver notifyPetted, chamado por
    // mascot.js/input.js), não apenas voltando a mexer o mouse em
    // qualquer canto da página. ----
    var grimeClearedAt = getLastMouseMove ? getLastMouseMove() : performance.now();
    var grimeCommentShown = false;
    function grimeCheckTick() {
      if (!getLastMouseMove) return;
      if (grimeClearedAt >= getLastMouseMove()) {
        mascot.classList.remove("pm-grimy-1", "pm-grimy-2", "pm-grimy-3");
        return;
      }
      var idleMs = performance.now() - getLastMouseMove();
      var level = idleMs > 300000 ? 3 : idleMs > 150000 ? 2 : idleMs > 60000 ? 1 : 0;
      mascot.classList.toggle("pm-grimy-1", level === 1);
      mascot.classList.toggle("pm-grimy-2", level === 2);
      mascot.classList.toggle("pm-grimy-3", level === 3);
      if (level === 3 && !grimeCommentShown && canReact()) {
        grimeCommentShown = true;
        bubble.queue(randomFrom(dict.grimyComment), 2000);
      }
      if (level < 3) grimeCommentShown = false;
    }
    every(grimeCheckTick, 5000);
    // Chamado de fora (mascot.js, via input.js) sempre que ele leva um
    // carinho de verdade (segurar sem mover ou o atalho do clique
    // direito) — nunca por cutucada rápida nem por simples movimento de
    // mouse, pra "lavável só com carinho" valer de verdade.
    function notifyPetted() {
      grimeClearedAt = performance.now();
      var wasGrimy =
        mascot.classList.contains("pm-grimy-1") || mascot.classList.contains("pm-grimy-2") || mascot.classList.contains("pm-grimy-3");
      mascot.classList.remove("pm-grimy-1", "pm-grimy-2", "pm-grimy-3");
      if (wasGrimy && canReact()) bubble.queue(randomFrom(dict.cleanedUpComment), 1800);
    }

    // ---- #23: depois de negligenciado por tempo suficiente (e só com a
    // aba de fato visível — não faz sentido mexer no título de uma aba
    // que ninguém está olhando agora), sequestra o <title> por um
    // instante bem curto pedindo atenção, e devolve sozinho. Cooldown
    // longo depois de cada vez, pra nunca virar algo repetitivo/chato. ----
    var ATTENTION_HIJACK_IDLE_MS = 50000;
    var titleHijacked = false;
    var titleHijackCooldownUntil = 0;
    var savedTitle = null;
    function titleHijackTick() {
      if (!getLastMouseMove || document.hidden || titleHijacked) return;
      var idleMs = performance.now() - getLastMouseMove();
      if (idleMs > ATTENTION_HIJACK_IDLE_MS && performance.now() > titleHijackCooldownUntil && canReact()) {
        titleHijacked = true;
        savedTitle = document.title;
        document.title = dict.attentionTitleText;
        after(function () {
          if (titleHijacked) {
            document.title = savedTitle;
            titleHijacked = false;
            titleHijackCooldownUntil = performance.now() + 120000;
          }
        }, 1400);
      }
    }
    every(titleHijackTick, 4000);

    function destroy() {
      // Nunca deixa o <title> sequestrado pra trás se a instância for
      // destruída bem no meio da janela curta do #23.
      if (titleHijacked && savedTitle != null) document.title = savedTitle;
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
      timers.length = 0;
      intervals.length = 0;
      document.removeEventListener("visibilitychange", onVisibilityForIndecision);
      document.removeEventListener("click", onDocumentClickForRage, true);
      var jsIdx = window.__pageMascotOnJsError ? window.__pageMascotOnJsError.indexOf(reactToJsError) : -1;
      if (jsIdx !== -1) window.__pageMascotOnJsError.splice(jsIdx, 1);
      var ssIdx = window.__pageMascotScreenShareOnFns ? window.__pageMascotScreenShareOnFns.indexOf(reactToScreenShare) : -1;
      if (ssIdx !== -1) window.__pageMascotScreenShareOnFns.splice(ssIdx, 1);
    }

    return {
      notifyPetted: notifyPetted,
      destroy: destroy,
    };
  }


  // ---- #ideias-fora-da-caixa: reações a sinais de HARDWARE/ambiente
  // físico real — tudo via Web API padrão, sempre feature-detectada (no
  // próprio navegador que não suportar, cada pedaço vira um no-op
  // silencioso, nunca um erro) e sem jamais pedir geolocalização. Mesmo
  // padrão deps-injection de proximity.js/impact-effects.js/awareness.js. ----
  function createSensorReactions(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var playStumble = deps.playStumble;

    function canReact() {
      return getState() === STATE.WALKING && !isResting() && !document.hidden;
    }

    var timers = [];
    function after(fn, ms) {
      var id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    }
    // ---- cada entrada guarda fn/ms junto do id pra pause()/resume()
    // poderem recriar o setInterval depois de pausado (ver #26-viewport
    // em mascot.js) — sem isso, esses timers continuavam rodando com a
    // instância escondida/fora da tela, e podiam inclusive religar de
    // volta um AudioContext que o próprio pause() tinha suspendido
    // (bubble.queue()/tone() chamam ensureAudio(), que faz resume()). ----
    var intervals = [];
    function every(fn, ms) {
      var entry = { fn: fn, ms: ms, id: setInterval(fn, ms) };
      intervals.push(entry);
      return entry.id;
    }
    function pause() {
      for (var i = 0; i < intervals.length; i++) {
        if (intervals[i].id != null) {
          clearInterval(intervals[i].id);
          intervals[i].id = null;
        }
      }
    }
    function resume() {
      for (var i = 0; i < intervals.length; i++) {
        if (intervals[i].id == null) {
          intervals[i].id = setInterval(intervals[i].fn, intervals[i].ms);
        }
      }
    }

    // ---- #14: sabe se o ambiente está escuro (modo escuro do SO OU hora
    // local tardia/madrugada — nunca geolocalização) e "equipa" uma
    // lanterna visual (ver .pm-lantern no CSS) ----
    var darkMql = null;
    try {
      darkMql = window.matchMedia("(prefers-color-scheme: dark)");
    } catch (e) {
      /* matchMedia indisponível — segue só pela hora */
    }
    function isDarkNow() {
      var hour = new Date().getHours();
      var lateHour = hour >= 19 || hour < 6;
      return (darkMql && darkMql.matches) || lateHour;
    }
    var wasDark = false;
    function darkCheckTick() {
      var dark = isDarkNow();
      mascot.classList.toggle("pm-lantern", dark);
      if (dark && !wasDark && canReact()) {
        bubble.queue(randomFrom(dict.darkEnvironmentComment), 1800);
      }
      wasDark = dark;
    }
    darkCheckTick();
    every(darkCheckTick, 60000);
    if (darkMql && darkMql.addEventListener) darkMql.addEventListener("change", darkCheckTick);

    // ---- #15: reage a sacudida do celular (devicemotion) — tontura/
    // tropeço, reaproveitando playStumble() já existente. Em iOS 13+ o
    // navegador só entrega eventos reais depois de uma permissão pedida
    // a partir de um gesto do usuário (não dá pra pedir sozinho aqui, em
    // segundo plano) — nesses aparelhos o listener fica pendurado sem
    // nunca disparar, de forma inofensiva, até esse gesto acontecer em
    // outro lugar do app. Em Android funciona direto, sem prompt nenhum. ----
    var SHAKE_THRESHOLD = 28; // m/s² de variação entre amostras consecutivas
    var shakeCooldownUntil = 0;
    var lastAccel = null;
    function onDeviceMotion(e) {
      var a = e.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      if (lastAccel) {
        var delta = Math.abs(a.x - lastAccel.x) + Math.abs(a.y - lastAccel.y) + Math.abs(a.z - lastAccel.z);
        if (delta > SHAKE_THRESHOLD) {
          var now = performance.now();
          if (now >= shakeCooldownUntil && canReact()) {
            shakeCooldownUntil = now + 4000;
            if (playStumble) playStumble(true);
          }
        }
      }
      lastAccel = a;
    }
    if (window.DeviceMotionEvent) {
      window.addEventListener("devicemotion", onDeviceMotion);
    }

    // ---- #16: camuflagem de verdade — amostra a cor média de uma
    // imagem próxima (canvas 8x8, bem barato) e empresta --pm-color por
    // alguns segundos, tentando se misturar ao fundo. Imagens de outra
    // origem sem CORS liberado "sujam" o canvas (SecurityError ao ler
    // getImageData) — nesse caso simplesmente desiste em silêncio. ----
    var originalColorValue = null;
    var camouflageCooldownUntil = 0;
    function nearestBigImage() {
      var r = mascot.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var imgs = document.querySelectorAll("img");
      var best = null;
      var bestDist = 260;
      for (var i = 0; i < imgs.length; i++) {
        var img = imgs[i];
        if (!img.complete || !img.naturalWidth) continue;
        var ir = img.getBoundingClientRect();
        if (ir.width < 24 || ir.height < 24) continue;
        var d = Math.hypot(ir.left + ir.width / 2 - cx, ir.top + ir.height / 2 - cy);
        if (d < bestDist) {
          bestDist = d;
          best = img;
        }
      }
      return best;
    }
    function tryCamouflage() {
      if (!canReact() || performance.now() < camouflageCooldownUntil) return;
      var img = nearestBigImage();
      if (!img) return;
      try {
        var canvas = document.createElement("canvas");
        canvas.width = 8;
        canvas.height = 8;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 8, 8);
        var data = ctx.getImageData(0, 0, 8, 8).data;
        var rr = 0,
          gg = 0,
          bb = 0,
          n = 0;
        for (var p = 0; p < data.length; p += 4) {
          rr += data[p];
          gg += data[p + 1];
          bb += data[p + 2];
          n++;
        }
        rr = Math.round(rr / n);
        gg = Math.round(gg / n);
        bb = Math.round(bb / n);
        var hex =
          "#" +
          [rr, gg, bb]
            .map(function (v) {
              var s = v.toString(16);
              return s.length < 2 ? "0" + s : s;
            })
            .join("");
        if (originalColorValue == null) originalColorValue = window.getComputedStyle(mascot).getPropertyValue("--pm-color");
        camouflageCooldownUntil = performance.now() + 45000;
        mascot.style.setProperty("--pm-color", hex);
        mascot.classList.add("pm-camouflaged");
        bubble.queue(randomFrom(dict.camouflageComment), 1800);
        after(function () {
          mascot.classList.remove("pm-camouflaged");
          if (originalColorValue != null) mascot.style.setProperty("--pm-color", originalColorValue);
        }, 6000);
      } catch (e) {
        /* canvas "sujo" por imagem de outra origem sem CORS — ignora */
      }
    }
    every(tryCamouflage, 17000);

    // ---- #18: "sente" a qualidade da internet (Network Information
    // API — Chrome/Edge, feature-detectada) e deixa o andar visualmente
    // mais truncado/com soluços em conexões lentas, via classe CSS
    // (ver .pm-laggy no CSS) — puramente visual, sem nenhum texto. ----
    var connection = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
    function connectionCheckTick() {
      if (!connection) return;
      var slow = connection.saveData === true || connection.effectiveType === "slow-2g" || connection.effectiveType === "2g";
      mascot.classList.toggle("pm-laggy", slow);
    }
    if (connection) {
      connectionCheckTick();
      if (connection.addEventListener) connection.addEventListener("change", connectionCheckTick);
    }

    // ---- #19: liga a energia dele na bateria REAL do dispositivo
    // (Battery API — depreciada/Chrome-only, feature-detectada) ----
    var batteryObj = null;
    function batteryCheckTick() {
      if (!batteryObj) return;
      var low = batteryObj.level < 0.2 && !batteryObj.charging;
      var wasLow = mascot.classList.contains("pm-low-battery");
      mascot.classList.toggle("pm-low-battery", low);
      if (low && !wasLow && canReact()) bubble.queue(randomFrom(dict.lowBatteryYawn), 2000);
    }
    if (navigator.getBattery) {
      navigator
        .getBattery()
        .then(function (battery) {
          batteryObj = battery;
          batteryCheckTick();
          battery.addEventListener("levelchange", batteryCheckTick);
          battery.addEventListener("chargingchange", batteryCheckTick);
        })
        .catch(function () {
          /* Battery API recusada/indisponível — segue sem esse sinal */
        });
    }

    function destroy() {
      timers.forEach(clearTimeout);
      intervals.forEach(function (entry) {
        if (entry.id != null) clearInterval(entry.id);
      });
      timers.length = 0;
      intervals.length = 0;
      if (darkMql && darkMql.removeEventListener) darkMql.removeEventListener("change", darkCheckTick);
      window.removeEventListener("devicemotion", onDeviceMotion);
      if (connection && connection.removeEventListener) connection.removeEventListener("change", connectionCheckTick);
      if (batteryObj) {
        batteryObj.removeEventListener("levelchange", batteryCheckTick);
        batteryObj.removeEventListener("chargingchange", batteryCheckTick);
      }
    }

    return {
      pause: pause,
      resume: resume,
      destroy: destroy,
    };
  }


  // ---- fantasia sazonal, "é meu aniversário?" e acessórios ambientais
  // (tema escuro do sistema, modo coruja noturna): tudo puro
  // classList/matchMedia em cima de opts, sem nenhuma ligação com o
  // loop de locomoção — por isso sai inteiro daqui, inclusive o
  // matchMedia que o tema escuro usa (themeMql fica só dentro deste
  // módulo agora). ----
  // ---- #carnaval: data da Páscoa do ano via Computus (algoritmo
  // Meeus/Jones/Butcher, calendário gregoriano) — o Carnaval é sempre 47
  // dias antes da Páscoa (Terça-feira de Carnaval/Mardi Gras), então a
  // "janela" de sexta-feira de Carnaval (4 dias antes dessa terça) até
  // quarta-feira de cinzas (1 dia depois) dá 6 dias corridos, calculados
  // de novo a cada ano em vez de datas fixas como as outras fantasias.
  // Extraída como função pura de módulo (não depende de `opts`/`mascot`)
  // só pra poder ser testada isoladamente, no mesmo espírito das outras
  // funções puras extraídas de mascot.js (ver test/). ----
  function easterDate(year) {
    var a = year % 19;
    var b = Math.floor(year / 100);
    var c = year % 100;
    var d = Math.floor(b / 4);
    var e = b % 4;
    var f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4);
    var k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = março, 4 = abril
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }
  function isCarnivalWindow(now) {
    var easter = easterDate(now.getFullYear());
    var start = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 51); // sexta-feira de Carnaval
    var end = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 46); // quarta-feira de cinzas
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return today >= start && today <= end;
  }

  function createAppearance(deps) {
    var mascot = deps.mascot;
    var opts = deps.opts;

    // ---- #decisão-carnaval/natal: ambos viraram categorias EXPLÍCITAS
    // próprias ("carnival"/"christmas"), não sub-modos de "party"/"winter"
    // ativados só por data — porque o desenho visual de cada uma é
    // diferente o bastante (máscara+confete vs. cone+pompom; laço+sino
    // vs. gorro completo) pra merecer sua própria classe CSS e seu
    // próprio valor de `costume` que também pode ser forçado o ano todo
    // (`costume: "carnival"`/`"christmas"`), exatamente como halloween/
    // valentine/etc. já funcionam. "party" continua sendo só o
    // chapéu-cone de aniversário; "winter" continua sendo o gorro
    // genérico de fim de ano pro resto do inverno que sobra fora da
    // janela mais estreita do Natal. ----
    var COSTUMES = ["party", "winter", "halloween", "valentine", "carnival", "christmas"];
    function applyCostume() {
      var i;
      for (i = 0; i < COSTUMES.length; i++) mascot.classList.remove("pm-costume-" + COSTUMES[i]);
      var mode = opts.costume || "auto";
      if (mode === "none") return;
      if (mode !== "auto") {
        if (COSTUMES.indexOf(mode) !== -1) mascot.classList.add("pm-costume-" + mode);
        return;
      }
      var now = new Date();
      var mm = String(now.getMonth() + 1);
      if (mm.length < 2) mm = "0" + mm;
      var dd = String(now.getDate());
      if (dd.length < 2) dd = "0" + dd;
      if (opts.birthday && opts.birthday === mm + "-" + dd) {
        mascot.classList.add("pm-costume-party");
        return;
      }
      // Carnaval vem logo depois do aniversário na prioridade — raramente
      // (só em anos de Páscoa bem cedo) a janela de Carnaval pode tocar a
      // borda inicial da janela de Valentine (10-14 de fevereiro); nesse
      // caso raro o Carnaval vence, por ser a janela calculada (mais
      // específica daquele ano) em vez de uma data fixa de calendário.
      if (isCarnivalWindow(now)) {
        mascot.classList.add("pm-costume-carnival");
        return;
      }
      var month = now.getMonth() + 1;
      var day = now.getDate();
      if (month === 10 && day >= 25) {
        mascot.classList.add("pm-costume-halloween");
      } else if (month === 2 && day >= 10 && day <= 14) {
        mascot.classList.add("pm-costume-valentine");
      } else if (month === 12 && day >= 1 && day <= 25) {
        // Janela estreita e específica do Natal (1-25/dez) tem prioridade
        // sobre a janela genérica de inverno, que cobre só o que sobra
        // (26/dez a 5/jan) — ver tabela no README.
        mascot.classList.add("pm-costume-christmas");
      } else if ((month === 12 && day >= 26) || (month === 1 && day <= 5)) {
        mascot.classList.add("pm-costume-winter");
      }
    }
    applyCostume();

    function isBirthdayToday() {
      if (!opts.birthday) return false;
      var now = new Date();
      var mm = String(now.getMonth() + 1);
      if (mm.length < 2) mm = "0" + mm;
      var dd = String(now.getDate());
      if (dd.length < 2) dd = "0" + dd;
      return opts.birthday === mm + "-" + dd;
    }

    // ---- #33/#34: acessórios ambientais (não são fantasia sazonal —
    // reagem ao tema do sistema e à hora do relógio, não à data) ----
    var themeMql = null;
    function applyAmbientAccessories() {
      mascot.classList.toggle("pm-theme-dark", !!(themeMql && themeMql.matches));
      var hour = new Date().getHours();
      mascot.classList.toggle("pm-night-owl", hour >= 23 || hour < 5);
    }
    if (window.matchMedia) {
      themeMql = window.matchMedia("(prefers-color-scheme: dark)");
      applyAmbientAccessories();
      if (themeMql.addEventListener) themeMql.addEventListener("change", applyAmbientAccessories);
    } else {
      applyAmbientAccessories();
    }

    function destroy() {
      if (themeMql && themeMql.removeEventListener) themeMql.removeEventListener("change", applyAmbientAccessories);
    }

    return {
      applyAmbientAccessories: applyAmbientAccessories,
      isBirthdayToday: isBirthdayToday,
      destroy: destroy,
    };
  }


  // ---- reações à proximidade do cursor fora do próprio corpo: modo
  // "arisco" (foge se o cursor fica perto demais por tempo demais),
  // "quase caiu" (sobressalto rápido se o cursor só passa perto) e
  // esquivar de um drag-and-drop de arquivo. Os três só observam o
  // cursor e, quando decidem agir, chamam startJumpTo/pickJumpTarget
  // (que ficam em mascot.js, por serem do núcleo da locomoção) —
  // edge/lastMouseX/Y/patrolTimer continuam em mascot.js também, e
  // chegam aqui via getter/setter, como em outros módulos. ----
  function createProximityReactions(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var setMouth = deps.setMouth;
    var emit = deps.emit;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var shy = deps.shy;
    var startJumpTo = deps.startJumpTo;
    var pickJumpTarget = deps.pickJumpTarget;
    var getMouseXY = deps.getMouseXY;
    var setMouseXY = deps.setMouseXY;
    var getEdge = deps.getEdge;
    var setEdge = deps.setEdge;
    var stopPatrol = deps.stopPatrol;
    var getViewportCenter = deps.getViewportCenter;

    var nearMissCooldownUntil = 0;
    var shyNearSince = 0;
    var shyCooldownUntil = 0;
    var shyCheckInterval = null;

    function fleeFromCursor() {
      stopPatrol();
      setMouth("surprised");
      if (Math.random() < 0.6) bubble.queue(randomFrom(dict.scared), 1400);
      emit("flee", {});
      startJumpTo(pickFarJumpTarget());
    }
    // Igual pickJumpTarget, mas tenta algumas vezes e fica com o poleiro
    // mais longe do cursor, em vez de um aleatório — é assim que ele
    // escolhe pra onde fugir.
    function pickFarJumpTarget() {
      var best = null;
      var bestEdge = null;
      var bestDist = -1;
      var mouse = getMouseXY();
      for (var i = 0; i < 4; i++) {
        var candidate = pickJumpTarget();
        var d = Math.hypot(candidate.x - mouse.x, candidate.y - mouse.y);
        if (d > bestDist) {
          bestDist = d;
          best = candidate;
          bestEdge = getEdge();
        }
      }
      setEdge(bestEdge);
      return best;
    }
    function shyCheckTick() {
      if (getState() !== STATE.WALKING || isResting()) {
        shyNearSince = 0;
        return;
      }
      var now = performance.now();
      if (now < shyCooldownUntil) return;
      var c = getViewportCenter();
      var cx = c.x;
      var cy = c.y;
      var mouse = getMouseXY();
      var d = Math.hypot(mouse.x - cx, mouse.y - cy);
      if (d < 70) {
        if (!shyNearSince) shyNearSince = now;
        else if (now - shyNearSince > 1200) {
          shyNearSince = 0;
          shyCooldownUntil = now + 6000;
          fleeFromCursor();
        }
      } else {
        shyNearSince = 0;
      }
    }
    if (shy) {
      shyCheckInterval = setInterval(shyCheckTick, 250);
    }

    // ---- #3: "quase caiu" — um sobressalto rápido se o cursor passar
    // perto, sem chegar ao raio do #31 (sempre ativo, independente da
    // opção "shy") ----
    function nearMissTick() {
      if (getState() !== STATE.WALKING || isResting()) return;
      var now = performance.now();
      if (now < nearMissCooldownUntil) return;
      var c = getViewportCenter();
      var cx = c.x;
      var cy = c.y;
      var mouse = getMouseXY();
      var d = Math.hypot(mouse.x - cx, mouse.y - cy);
      if (d < 110 && d >= 70) {
        nearMissCooldownUntil = now + 4000;
        setMouth("surprised");
        setTimeout(function () {
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        }, 400);
      }
    }
    var nearMissInterval = setInterval(nearMissTick, 300);

    // ---- #9: sai do caminho se um drag-and-drop de arquivo passar perto ----
    function onWindowDragOver(e) {
      if (getState() !== STATE.WALKING || isResting()) return;
      if (performance.now() < nearMissCooldownUntil) return;
      var c = getViewportCenter();
      var d = Math.hypot(e.clientX - c.x, e.clientY - c.y);
      if (d < 90) {
        nearMissCooldownUntil = performance.now() + 3000;
        setMouseXY(e.clientX, e.clientY);
        stopPatrol();
        startJumpTo(pickFarJumpTarget());
      }
    }
    window.addEventListener("dragover", onWindowDragOver);

    function destroy() {
      clearInterval(shyCheckInterval);
      clearInterval(nearMissInterval);
      window.removeEventListener("dragover", onWindowDragOver);
    }
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js): os
    // dois setInterval são criados uma vez na construção e rodam pra
    // sempre — aqui param/retomam de verdade, sem perder nenhum estado
    // (shyNearSince/shyCooldownUntil/nearMissCooldownUntil continuam
    // intactos; só a batida periódica some enquanto invisível). ----
    function pause() {
      clearInterval(shyCheckInterval);
      shyCheckInterval = null;
      clearInterval(nearMissInterval);
      nearMissInterval = null;
    }
    function resume() {
      if (shy && !shyCheckInterval) shyCheckInterval = setInterval(shyCheckTick, 250);
      if (!nearMissInterval) nearMissInterval = setInterval(nearMissTick, 300);
    }

    return {
      pause: pause,
      resume: resume,
      destroy: destroy,
    };
  }



  // ---- reações entre instâncias DIFERENTES na mesma página: cumprimento
  // (#6/#32), pega-pega (#pega-pega), briga/abraço (#20) e o "totem" ao
  // soltar bem em cima de outra (#21). Cada instância só lê o REGISTRY
  // compartilhado e decide/reage sozinha — nunca controla o estado da
  // OUTRA instância nem muda sua trajetória/velocidade; quando duas estão
  // perto o bastante, as duas detectam a outra nos seus próprios laços e
  // cada uma reage por conta própria, sem nenhuma coordenação entre elas
  // além do REGISTRY. Isolado do resto de createMascot() pelo mesmo
  // padrão de deps-injection de proximity.js/awareness.js/
  // impact-effects.js. getSelfHandle/getPos/getSize são getters (não
  // valores diretos) de propósito: selfHandle só existe depois que
  // mascot.js termina de montá-lo (REGISTRY.push), e size muda de
  // verdade se setSize() for chamado depois — um valor capturado direto
  // na criação deste módulo ficaria desatualizado. ----
  function createSocialReactions(deps) {
    var mascot = deps.mascot;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var isResting = deps.isResting;
    var dormant = deps.dormant;
    var getPos = deps.getPos;
    var getSize = deps.getSize;
    var getSelfHandle = deps.getSelfHandle;
    var setMouth = deps.setMouth;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var t = deps.t;
    var randomFrom = deps.randomFrom;
    var emit = deps.emit;
    var startle = deps.startle;
    var startJumpTo = deps.startJumpTo;
    var stopPatrol = deps.stopPatrol;
    var trackCosmetic = deps.trackCosmetic;

    var greetCooldownUntil = 0;
    function greetCheckTick() {
      var state = getState();
      if (state !== STATE.WALKING || isResting()) return;
      var now = performance.now();
      if (now < greetCooldownUntil) return;
      var selfHandle = getSelfHandle();
      var pos = getPos();
      for (var i = 0; i < REGISTRY.length; i++) {
        var other = REGISTRY[i];
        if (other === selfHandle) continue;
        if (other.getState() !== STATE.WALKING) continue;
        var op = other.getPos();
        var d = Math.hypot(op.x - pos.x, op.y - pos.y);
        if (d < 70) {
          greetCooldownUntil = now + 15000;
          // #32: com um grupo grande por perto, uma saudação mais animada.
          var walkingCount = 1;
          for (var k = 0; k < REGISTRY.length; k++) {
            if (REGISTRY[k] !== selfHandle && REGISTRY[k].getState() === STATE.WALKING) walkingCount++;
          }
          bubble.show(walkingCount >= 3 ? t("greetCrowd") : t("greet"), 1200);
          emit("greet", {});
          // #30: às vezes, em vez de seguir patrulhando sozinho, vai
          // atrás de quem acabou de cumprimentar por um tempo.
          if (!dormant && Math.random() < 0.3) {
            stopPatrol();
            startJumpTo({ x: op.x, y: op.y });
          }
          break;
        }
      }
    }
    var greetCheckTimer = setInterval(greetCheckTick, 1500);

    // ---- #pega-pega: duas instâncias (de qualquer espécie) que passam
    // muito perto uma da outra ENQUANTO AMBAS estão de fato andando (não
    // só "disponíveis pra andar", ver isMoving() do selfHandle) trocam
    // uma reação rápida de susto/riso — decisão de design: só isso, nada
    // de perseguição nem fuga de verdade (sem mudar trajetória/
    // velocidade de ninguém), pra ficar decorativo e simples sem
    // precisar controlar o estado interno da OUTRA instância a partir
    // daqui. Limiar proporcional ao próprio tamanho (1.5x), como pedido,
    // em vez de um valor fixo em px. Reaproveita startle() (já usado pro
    // susto de clique fora dele) e as frases de "scared" (já usadas pelo
    // modo arisco) em vez de criar reação/textos exclusivos pra mais
    // esse encontro casual. ----
    var tagCooldownUntil = 0;
    function tagCheckTick() {
      var state = getState();
      if (state !== STATE.WALKING || isResting() || dormant) return;
      var selfHandle = getSelfHandle();
      if (!selfHandle.isMoving()) return;
      var now = performance.now();
      if (now < tagCooldownUntil) return;
      var pos = getPos();
      var size = getSize();
      for (var ti = 0; ti < REGISTRY.length; ti++) {
        var otherTag = REGISTRY[ti];
        if (otherTag === selfHandle) continue;
        if (otherTag.getState() !== STATE.WALKING || !otherTag.isMoving || !otherTag.isMoving()) continue;
        var otp = otherTag.getPos();
        var dTag = Math.hypot(otp.x - pos.x, otp.y - pos.y);
        if (dTag < size * 1.5) {
          tagCooldownUntil = now + 6000;
          startle();
          bubble.queue(randomFrom(dict.scared), 1400);
          break;
        }
      }
    }
    var tagCheckTimer = setInterval(tagCheckTick, 350);

    // ---- #20: duas instâncias que chegam a se ENCOSTAR de verdade (bem
    // mais perto que o #pega-pega acima) "brigam" ou se agarram — mesma
    // filosofia de tagCheckTick: puramente decorativo, cada instância
    // decide e reage sozinha (sem nenhum controle sobre o estado da
    // OUTRA, sem mudar trajetória/velocidade de ninguém), via o mesmo
    // REGISTRY compartilhado. A escolha entre brigar/abraçar é por
    // instância, não combinada entre as duas — às vezes uma abraça
    // enquanto a outra "briga", o que é só mais uma variação de
    // personalidade, não um bug. ----
    var fightCuddleCooldownUntil = 0;
    function fightCuddleCheckTick() {
      var state = getState();
      if (state !== STATE.WALKING || isResting() || dormant) return;
      var selfHandle = getSelfHandle();
      if (!selfHandle.isMoving()) return;
      var now = performance.now();
      if (now < fightCuddleCooldownUntil) return;
      var pos = getPos();
      var size = getSize();
      for (var fi = 0; fi < REGISTRY.length; fi++) {
        var otherFc = REGISTRY[fi];
        if (otherFc === selfHandle) continue;
        if (otherFc.getState() !== STATE.WALKING || !otherFc.isMoving || !otherFc.isMoving()) continue;
        var ofp = otherFc.getPos();
        var dFc = Math.hypot(ofp.x - pos.x, ofp.y - pos.y);
        if (dFc < size * 0.8) {
          fightCuddleCooldownUntil = now + 8000;
          if (Math.random() < 0.5) {
            mascot.classList.add("pm-bumped");
            trackCosmetic(
              setTimeout(function () {
                mascot.classList.remove("pm-bumped");
              }, 420)
            );
            bubble.queue(randomFrom(dict.fightReaction), 1600);
          } else {
            setMouth("happy");
            bubble.queue(randomFrom(dict.cuddleReaction), 1800);
            trackCosmetic(
              setTimeout(function () {
                if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
              }, 1800)
            );
          }
          break;
        }
      }
    }
    var fightCuddleCheckTimer = setInterval(fightCuddleCheckTick, 400);

    // ---- #21: solto (release sem velocidade de arremesso, ver
    // onSoftRelease em input.js) bem em cima de outra instância — reação
    // de "totem" puramente visual/decorativa, sem nenhuma física de
    // encaixe de verdade (não gruda nem acompanha a outra instância
    // depois — só o instante do pouso). ----
    function onSoftRelease(x, y) {
      var selfHandle = getSelfHandle();
      var size = getSize();
      for (var si = 0; si < REGISTRY.length; si++) {
        var otherSt = REGISTRY[si];
        if (otherSt === selfHandle) continue;
        var osp = otherSt.getPos();
        if (Math.hypot(osp.x - x, osp.y - y) < size * 0.9) {
          mascot.classList.add("pm-stacked-on");
          bubble.queue(randomFrom(dict.stackedOnComment), 1800);
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-stacked-on");
            }, 1400)
          );
          break;
        }
      }
    }

    // ---- pausa/retomada completa (ver #26-viewport em mascot.js): os 3
    // setInterval são criados uma vez na construção e rodam pra sempre —
    // aqui param/retomam de verdade, sem perder nenhum estado (os
    // cooldowns continuam intactos; só a batida periódica some enquanto
    // invisível). ----
    function pause() {
      clearInterval(greetCheckTimer);
      greetCheckTimer = null;
      clearInterval(tagCheckTimer);
      tagCheckTimer = null;
      clearInterval(fightCuddleCheckTimer);
      fightCuddleCheckTimer = null;
    }
    function resume() {
      if (!greetCheckTimer) greetCheckTimer = setInterval(greetCheckTick, 1500);
      if (!tagCheckTimer) tagCheckTimer = setInterval(tagCheckTick, 350);
      if (!fightCuddleCheckTimer) fightCuddleCheckTimer = setInterval(fightCuddleCheckTick, 400);
    }
    function destroy() {
      clearInterval(greetCheckTimer);
      clearInterval(tagCheckTimer);
      clearInterval(fightCuddleCheckTimer);
    }

    return {
      onSoftRelease: onSoftRelease,
      pause: pause,
      resume: resume,
      destroy: destroy,
    };
  }



  // ---- física exclusiva da espécie "magnetic": grudar numa instância
  // próxima ao pousar perto dela (#atração-magnética) e, ao bater com
  // força numa parede/teto em pleno arremesso, os pedaços se soltarem e
  // caírem espalhados, cada um com sua própria física local, até
  // tremerem/flutuarem de leve e se remontarem sozinhos de volta ao
  // lugar (#magnetic-desmontável) — substitui por completo a tontura/
  // desmaio normal só pro magnetic, nesse caso específico. Isolado do
  // resto de createMascot() pelo mesmo padrão de deps-injection de
  // proximity.js/social.js/awareness.js/impact-effects.js. clamp é
  // passado via deps (não importado de mascot.js) pra não criar um
  // import circular, mesmo padrão já usado por idle.js. getPos/getSize/
  // getPatrolTimer são getters (não valores diretos) de propósito: pos
  // é mutado por outras partes do código o tempo todo, size muda se
  // setSize() for chamado, e patrolTimer é uma variável COMPARTILHADA de
  // verdade com o resto de mascot.js (startMagnetStick precisa dela
  // cancelável por quem mais mexer em patrolTimer, não uma cópia
  // própria). ----
  function createMagneticPhysics(deps) {
    var mascot = deps.mascot;
    var mascotSvg = deps.mascotSvg;
    var getPos = deps.getPos;
    var getSize = deps.getSize;
    var applyPos = deps.applyPos;
    var clamp = deps.clamp;
    var emit = deps.emit;
    var audio = deps.audio;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var setMouth = deps.setMouth;
    var isResting = deps.isResting;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var setState = deps.setState;
    var startJumpTo = deps.startJumpTo;
    var pickNearestTarget = deps.pickNearestTarget;
    var startPatrolSegment = deps.startPatrolSegment;
    var startLoop = deps.startLoop;
    var getPatrolTimer = deps.getPatrolTimer;
    var setPatrolTimer = deps.setPatrolTimer;
    var getSelfHandle = deps.getSelfHandle;
    var THROW_MAX_SPEED = deps.THROW_MAX_SPEED;

    // ---- #atração-magnética: sempre que pousa perto o bastante de
    // outra instância (por ter ido atrás dela de propósito, ou só por
    // acaso), "gruda" ali tremendo de leve por um tempo antes de soltar
    // e retomar a patrulha normal — não importa o motivo de ter chegado
    // perto, é assim que o magnetismo reage. ----
    function isNearOtherInstance(x, y, threshold) {
      var selfHandle = getSelfHandle();
      for (var i = 0; i < REGISTRY.length; i++) {
        if (REGISTRY[i] === selfHandle) continue;
        var op = REGISTRY[i].getPos();
        if (Math.hypot(op.x - x, op.y - y) < threshold) return true;
      }
      return false;
    }
    function startMagnetStick() {
      mascot.classList.add("pm-magnet-stuck");
      clearTimeout(getPatrolTimer());
      setPatrolTimer(
        setTimeout(function () {
          mascot.classList.remove("pm-magnet-stuck");
          if (getState() !== STATE.WALKING || isResting()) return;
          startPatrolSegment();
          mascot.classList.add("pm-walking");
          startLoop();
        }, 1800 + Math.random() * 1400)
      );
    }

    // ---- #magnetic-desmontável: ao bater com força numa parede/teto,
    // os pedaços se soltam e caem espalhados, cada um com sua própria
    // física local (gravidade + quique, até assentar num "chão" que é
    // mais raso pra pernas — já perto do chão real — e bem mais fundo
    // pra cabeça — ver MAGNET_PIECE_DEFS). Depois de assentados, tremem/
    // flutuam de leve por um tempo e só então se puxam de volta ao
    // lugar.
    //
    // As distâncias de queda e o chute inicial são proporcionais a
    // `size`: usar a razão real da grade do SVG (ex.: braços caem só
    // 50/400 ≈ 12% da altura) deixava o espalhar quase imperceptível em
    // tamanhos normais (uns poucos pixels, sem tempo de voo pra
    // acumular deslocamento horizontal visível) — por isso as frações
    // aqui são bem mais generosas que a geometria real, de propósito,
    // e a gravidade é mais branda que a do arremesso (THROW_GRAVITY)
    // pelo mesmo motivo: gravidade mais fraca por si só não cria
    // "mais quique lateral" (isso quem dá é vx), mas alonga o tempo
    // de voo até cair — e é só com mais tempo no ar que esse vx
    // lateral tem chance de se acumular em deslocamento visível antes
    // de assentar. ----
    var MAGNET_PIECE_DEFS = [
      // groundRatio: fração de `size` que cada peça percorre até
      // "tocar o chão" — cabeça cai mais que os braços, que caem mais
      // que as pernas (já perto do chão de verdade), mas nenhuma cai
      // tão pouco a ponto de não dar pra notar.
      // originX/originY: mesmo transform-origin do CSS de cada peça
      // (page-mascot.css) — o giro não acontece em volta do centro
      // do retângulo, então o cálculo de limite de tela precisa
      // saber o pivô de verdade pra não deixar a ponta mais longe
      // dele escapar da borda.
      { sel: ".pm-magnet-head", groundRatio: 0.7, originX: 0.5, originY: 0.5 },
      { sel: ".pm-magnet-chest", groundRatio: 0.5, originX: 0.5, originY: 0.5 },
      { sel: ".pm-arm-left", groundRatio: 0.45, originX: 1, originY: 0.5 },
      { sel: ".pm-arm-right", groundRatio: 0.45, originX: 0, originY: 0.5 },
      { sel: ".pm-leg-left", groundRatio: 0.3, originX: 0.5, originY: 0 },
      { sel: ".pm-leg-right", groundRatio: 0.3, originX: 0.5, originY: 0 },
    ];
    var MAGNET_SCATTER_GRAVITY = 900; // px/s² — bem mais branda que THROW_GRAVITY, de propósito
    var MAGNET_SCATTER_RESTITUTION = 0.35;
    var MAGNET_SCATTER_MAX_BOUNCES = 3;
    var MAGNET_SCATTER_STOP_SPEED = 20; // px/s
    var MAGNET_SETTLE_PAUSE = 900; // ms — fica parado no chão antes de começar a tremer/levitar
    var MAGNET_TREMBLE_HOLD = 2000; // ms — "leve flutuada... tremer um pouco"
    var MAGNET_REASSEMBLE_MS = 1100; // ms — devagar o bastante pra dar tempo de ver voltando pro lugar
    var magnetScattering = false;
    var magnetPieces = null;
    var magnetScatterLastTs = 0;
    var magnetScatterRafId = 0;
    var magnetSettledAt = 0;
    var magnetTrembleUntil = 0;
    var magnetTrembleTimer = null;
    // A arte do magnetic mora num <svg viewBox="0 0 400 400"> —
    // translate(Npx) num elemento lá dentro desloca N unidades desse
    // espaço de 400, não N pixels reais da tela (o navegador encolhe
    // tudo pelo fator size/400 ao renderizar). A física abaixo é toda
    // calculada em pixels reais (proporcional a `size`, como o resto
    // do arremesso) — esse fator converte de volta pra unidades do
    // viewBox só na hora de escrever o transform, senão o espalhar
    // fica praticamente invisível num mascote pequeno.
    var magnetScatterSvgUnitsPerPx = 1;

    function isScattering() {
      return magnetScattering;
    }

    // Devolve cada pedaço pra pose montada normal, sem animação —
    // usado tanto ao terminar de remontar de verdade quanto ao
    // interromper o espalhar na marra (#cancelThrow, pegar no meio).
    function resetMagnetPieces() {
      cancelFrame(magnetScatterRafId);
      clearTimeout(magnetTrembleTimer);
      if (magnetPieces) {
        magnetPieces.forEach(function (p) {
          p.el.style.transition = "";
          p.el.style.transform = "";
          p.el.style.animation = "";
        });
      }
      magnetScattering = false;
      magnetPieces = null;
    }

    function startMagnetScatter(impactSpeed) {
      if (magnetScattering) return;
      magnetScattering = true;
      var pos = getPos();
      var size = getSize();
      // #eventos: dispara no instante exato em que as peças se soltam
      // (só a espécie magnetic chega aqui, ao bater forte numa parede
      // em pleno arremesso — ver chamador em throwStep).
      emit("scatter", { impactSpeed: impactSpeed });
      // O corpo inteiro parava de "voar" só na aparência (a
      // tontura/desmaio normal ficava suprimida), mas o throwStep
      // continuava rodando por baixo, arrastando o <svg> inteiro
      // (e as peças juntas dentro dele) pela tela — por isso parecia
      // só "bagunçado se ajustando" em vez de pedaços soltando e
      // caindo cada um no seu lugar. Travar aqui (ver chamadores em
      // throwStep) e neutralizar o giro da jogada: dali em diante só
      // o transform local de cada peça manda.
      mascotSvg.style.transition = "";
      mascotSvg.style.transform = "";
      magnetScatterSvgUnitsPerPx = 400 / size;
      var forceFactor = clamp(impactSpeed / THROW_MAX_SPEED, 0.4, 1);
      // Primeiro TODAS as escritas (desligar transition/animation
      // das 6 peças), só depois TODAS as leituras de geometria (ver
      // abaixo) — intercalar escrita e leitura de cada peça, uma de
      // cada vez, forçaria um reflow síncrono por peça (6 ao todo)
      // em vez de só 1.
      var els = MAGNET_PIECE_DEFS.map(function (def) {
        var el = mascot.querySelector(def.sel);
        el.style.transition = "";
        // Cabeça/peito/braços flutuam sozinhos o tempo todo via
        // animação CSS contínua (ver pm-magnet-float-* no CSS) — só
        // pausá-la (animation-play-state) não bastava: uma animação,
        // mesmo pausada, continua ganhando do transform inline do
        // mesmo elemento na cascata, então o espalhar nunca aparecia
        // nessas 4 peças (só as pernas, que não têm essa animação,
        // se moviam de verdade). Precisa desligar a animação de
        // verdade pra o transform calculado aqui valer.
        el.style.animation = "none";
        return el;
      });
      var bodyRect = mascot.getBoundingClientRect();
      magnetPieces = MAGNET_PIECE_DEFS.map(function (def, i) {
        var el = els[i];
        // Mede a posição real (já sem animação, ainda sem nenhum
        // transform do espalhar) de CADA peça, em vez de estimar um
        // deslocamento genérico — só assim dá pra travar exatamente
        // na borda real da tela sem nenhuma sobrar pra fora,
        // independente do tamanho/posição de cada peça dentro do
        // corpo (braço já começa mais pra fora, cabeça é mais larga
        // etc.). O "chão" de cada peça também vira a borda de baixo
        // real da tela (nenhuma mais fica flutuando numa "base" solta
        // no meio do ar, no ponto em que bateu na parede) — groundRatio
        // só entorta um pouco esse chão pra cima, pra dar uma
        // variedade de quem toca primeiro, sem nunca ultrapassar.
        var pieceRect = el.getBoundingClientRect();
        var offLeft = pieceRect.left - bodyRect.left;
        var offTop = pieceRect.top - bodyRect.top;
        // p.x/p.y somam direto em cima de pos.x/pos.y (coordenada de
        // página, por causa do position:absolute) — tem que entrar
        // na conta, senão o limite fica deslocado exatamente pela
        // distância que o corpo já caiu até travar na parede.
        // Cada peça também gira (vrot) sem parar enquanto voa, em
        // torno do SEU próprio pivô (ver originX/originY acima, que
        // reproduz o transform-origin real do CSS — não é o centro
        // do retângulo pra braço/perna). Qualquer canto pode acabar
        // apontando em qualquer direção a partir do pivô, então o
        // raio de giro seguro é a maior distância do pivô até um dos
        // 4 cantos — não a diagonal inteira nem a metade da largura.
        var originPxX = def.originX * pieceRect.width;
        var originPxY = def.originY * pieceRect.height;
        var corners = [
          [0 - originPxX, 0 - originPxY],
          [pieceRect.width - originPxX, 0 - originPxY],
          [0 - originPxX, pieceRect.height - originPxY],
          [pieceRect.width - originPxX, pieceRect.height - originPxY],
        ];
        var rotRadius = 0;
        for (var c = 0; c < corners.length; c++) {
          var dist = Math.sqrt(corners[c][0] * corners[c][0] + corners[c][1] * corners[c][1]);
          if (dist > rotRadius) rotRadius = dist;
        }
        return {
          el: el,
          sel: def.sel,
          // Só a geometria fixa da peça (não muda durante o
          // espalhar) — os limites de tela em si (minPxX/maxPxX/...)
          // são derivados disso a cada frame em
          // magnetPieceScreenBounds(), igual o resto da física do
          // arremesso já faz, pra continuar corretos se a janela for
          // redimensionada ou a página rolar no meio do espalhar.
          offLeft: offLeft,
          offTop: offTop,
          originPxX: originPxX,
          originPxY: originPxY,
          rotRadius: rotRadius,
          groundRatio: def.groundRatio,
          x: 0,
          y: 0,
          // Chute inicial proporcional a `size`, não um px/s fixo —
          // senão um mascote grande espalharia pouco (relativamente) e
          // um pequeno espalharia demais.
          vx: (Math.random() * 2 - 1) * size * 4 * forceFactor,
          vy: -(size * 1.5 + Math.random() * size) * forceFactor,
          rot: 0,
          vrot: (Math.random() * 2 - 1) * 420 * forceFactor,
          bounces: 0,
          settled: false,
        };
      });
      magnetScatterLastTs = performance.now();
      magnetScatterRafId = scheduleFrame(magnetScatterStep);
    }

    // O corpo fica congelado (pos.x/pos.y) no ponto do impacto
    // enquanto as peças se espalham — mas se a janela for
    // redimensionada BEM menor nesse meio-tempo, esse ponto
    // congelado pode deixar de existir dentro da tela nova (a
    // verificação normal de "saiu da área visível" não roda aqui,
    // só vale pra STATE.WALKING). Sem isso, não haveria NENHUMA
    // posição válida pras peças, já que todas são relativas a um
    // âncora que nem está mais na tela. Prende o corpo de volta pra
    // dentro da viewport atual (sem animação — ele já está parado)
    // antes de calcular o limite de cada peça.
    function clampMagnetBodyToViewport() {
      var pos = getPos();
      var size = getSize();
      var nx = clamp(pos.x, window.scrollX, window.scrollX + window.innerWidth - size);
      var ny = clamp(pos.y, window.scrollY, window.scrollY + window.innerHeight - size);
      if (nx !== pos.x || ny !== pos.y) {
        pos.x = nx;
        pos.y = ny;
        applyPos();
      }
    }

    // Deriva os limites reais de tela pra uma peça NO INSTANTE ATUAL
    // (não guardados do início do espalhar) — assim, se a janela for
    // redimensionada ou a página rolar enquanto as peças ainda estão
    // voando/tremendo, o limite acompanha a viewport nova, igual o
    // throwStep já faz pro corpo inteiro.
    function magnetPieceScreenBounds(p) {
      var pos = getPos();
      var minPxX = window.scrollX - pos.x - p.offLeft - p.originPxX + p.rotRadius;
      var maxPxX = window.scrollX + window.innerWidth - pos.x - p.offLeft - p.originPxX - p.rotRadius;
      var minPxY = window.scrollY - pos.y - p.offTop - p.originPxY + p.rotRadius;
      var maxPxY = window.scrollY + window.innerHeight - pos.y - p.offTop - p.originPxY - p.rotRadius;
      return {
        minPxX: minPxX,
        maxPxX: maxPxX,
        minPxY: minPxY,
        maxPxY: maxPxY,
        groundY: maxPxY - p.groundRatio * getSize() * 0.3,
      };
    }

    function magnetScatterStep(ts) {
      if (!magnetScattering) return;
      clampMagnetBodyToViewport();
      var dt = Math.min((ts - magnetScatterLastTs) / 1000, 0.032);
      magnetScatterLastTs = ts;
      var allSettled = true;
      for (var i = 0; i < magnetPieces.length; i++) {
        var p = magnetPieces[i];
        var b = magnetPieceScreenBounds(p);
        if (!p.settled) {
          p.vy += MAGNET_SCATTER_GRAVITY * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          // Nenhuma peça pode ultrapassar a borda da tela — limites
          // exatos medidos pra essa peça específica, recalculados
          // agora mesmo (ver magnetPieceScreenBounds), não uma
          // margem genérica nem um valor congelado do início do voo.
          if (p.x < b.minPxX) {
            p.x = b.minPxX;
            p.vx = -p.vx * MAGNET_SCATTER_RESTITUTION;
            // Mesmo amortecimento de giro do quique no chão (ver
            // abaixo) — sem isso, só a batida no chão freava o
            // giro, e um quique de parede/teto deixava a peça
            // girando pra sempre no mesmo ritmo, sem motivo pra
            // ser diferente.
            p.vrot *= 0.5;
          } else if (p.x > b.maxPxX) {
            p.x = b.maxPxX;
            p.vx = -p.vx * MAGNET_SCATTER_RESTITUTION;
            p.vrot *= 0.5;
          }
          if (p.y < b.minPxY) {
            p.y = b.minPxY;
            p.vy = -p.vy * MAGNET_SCATTER_RESTITUTION;
            p.vrot *= 0.5;
          }
          if (p.y >= b.groundY) {
            p.y = b.groundY;
            p.bounces++;
            if (p.bounces >= MAGNET_SCATTER_MAX_BOUNCES || Math.abs(p.vy) < MAGNET_SCATTER_STOP_SPEED) {
              p.vy = 0;
              p.vx = 0;
              p.vrot = 0;
              p.settled = true;
            } else {
              p.vy = -p.vy * MAGNET_SCATTER_RESTITUTION;
              p.vx *= 0.6;
              p.vrot *= 0.5;
            }
          }
          allSettled = false;
        }
        p.el.style.transform =
          "translate(" +
          (p.x * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px," +
          (p.y * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px) rotate(" +
          p.rot.toFixed(2) +
          "deg)";
      }
      if (allSettled) {
        magnetSettledAt = performance.now();
        magnetTrembleUntil = magnetSettledAt + MAGNET_SETTLE_PAUSE + MAGNET_TREMBLE_HOLD;
        magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
        return;
      }
      magnetScatterRafId = scheduleFrame(magnetScatterStep);
    }

    // Depois de cair, fica parado de verdade por um tempo (sem
    // nenhum jitter ainda) antes de começar a "leve flutuada... tremer
    // um pouco" — só então começa o jitter, até o tempo de espera
    // acabar, aí sim começa a remontagem de verdade.
    function magnetScatterTrembleStep() {
      if (!magnetScattering) return;
      clampMagnetBodyToViewport();
      var size = getSize();
      var tNow = performance.now();
      if (tNow < magnetSettledAt + MAGNET_SETTLE_PAUSE) {
        magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
        return;
      }
      // ---- #tremor-proporcional-ao-size: a amplitude em si (jx/jy)
      // era um valor fixo em px (2.2px, calibrado visualmente num
      // `size` de referência de 44) — invisível demais num mascote
      // bem pequeno (ex. 30) e proporcionalmente fraco demais num bem
      // grande (ex. 120). Agora é uma fração de `size` (mesma
      // proporção de antes: 2.2/44 = 5%), igual o resto da física do
      // magnetic já escala por `size` (ver startMagnetScatter acima).
      // jr (rotação, em graus) não é medido em pixels, então não
      // precisa (nem deve) escalar com size. ----
      var trembleAmp = size * 0.05;
      var trembleYBias = size * (-1.4 / 44);
      magnetPieces.forEach(function (p, i) {
        var b = magnetPieceScreenBounds(p);
        var jx = Math.sin(tNow / 90 + i * 1.7) * trembleAmp;
        var jy = Math.sin(tNow / 70 + i * 2.3) * trembleAmp + trembleYBias;
        var jr = Math.sin(tNow / 110 + i * 0.9) * 2.5;
        // O tremor em si nunca pode empurrar a peça pra fora da tela
        // (mesmos limites exatos do espalhar, recalculados agora).
        var tx = clamp(p.x + jx, b.minPxX, b.maxPxX);
        var ty = clamp(p.y + jy, b.minPxY, b.groundY);
        p.el.style.transform =
          "translate(" +
          (tx * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px," +
          (ty * magnetScatterSvgUnitsPerPx).toFixed(2) +
          "px) rotate(" +
          (p.rot + jr).toFixed(2) +
          "deg)";
      });
      if (tNow < magnetTrembleUntil) {
        magnetScatterRafId = scheduleFrame(magnetScatterTrembleStep);
        return;
      }
      startMagnetReassemble();
    }

    function startMagnetReassemble() {
      var pos = getPos();
      // Centro de retorno = o tronco: o corpo "sobe" (ou desce) pra
      // onde o peito realmente caiu — não fica remontando no ponto no
      // ar onde bateu na parede. Desloca pos.x/y pelo tanto que o
      // peito andou, e subtrai esse mesmo tanto de toda peça (o
      // próprio peito inclusive, que assim já fica exatamente em
      // translate(0,0)) — ninguém pula de lugar nesse instante, só
      // muda em relação a quê a remontagem converge.
      var chest = magnetPieces.filter(function (p) {
        return p.sel === ".pm-magnet-chest";
      })[0];
      if (chest) {
        // Captura antes de mexer em qualquer peça — chest.x/y mudam
        // assim que o próprio peito for processado no forEach abaixo.
        var chestX = chest.x;
        var chestY = chest.y;
        // ---- #remontagem-sem-piscar: move a âncora do corpo (pos.x/y)
        // e o offset local de cada peça (p.x/y) são as DUAS metades da
        // mesma mudança de referencial — se a âncora andar antes do
        // offset local das peças ser recalculado no DOM (ou vice-versa
        // só no estado JS sem refletir no style.transform ainda), a
        // posição absoluta na tela conta esse deslocamento em DOBRO por
        // um quadro, fazendo as peças "piscarem" longe da tela antes de
        // corrigir sozinhas ao longo da transição. Por isso, antes de
        // mexer em pos.x/y, cada peça já escreve no próprio
        // style.transform o offset JÁ compensado (sem transição, sem
        // animar) — a posição absoluta na tela não muda nada ainda,
        // só a referência interna. Só depois de forçar o navegador a
        // aplicar esse "snap" (reflow) é que a âncora do corpo se move
        // de verdade e a transição suave pra translate(0,0) começa.
        magnetPieces.forEach(function (p) {
          p.el.style.transition = "none";
          p.el.style.transform =
            "translate(" +
            ((p.x - chestX) * magnetScatterSvgUnitsPerPx).toFixed(2) +
            "px," +
            ((p.y - chestY) * magnetScatterSvgUnitsPerPx).toFixed(2) +
            "px) rotate(" +
            p.rot.toFixed(2) +
            "deg)";
          p.x -= chestX;
          p.y -= chestY;
        });
        void mascot.offsetHeight; // força o reflow antes de ligar a transição abaixo
        pos.x += chestX;
        pos.y += chestY;
        applyPos();
      }
      audio.tone(480, 0.04, "sine", 0.1, 0);
      audio.tone(520, 0.05, "sine", 0.09, 0.05);
      magnetPieces.forEach(function (p) {
        p.el.style.transition = "transform " + MAGNET_REASSEMBLE_MS / 1000 + "s cubic-bezier(0.34, 1.56, 0.64, 1)";
        p.el.style.transform = "translate(0px,0px) rotate(0deg)";
      });
      magnetTrembleTimer = setTimeout(function () {
        if (!magnetScattering) return;
        resetMagnetPieces();
        setState(STATE.WALKING);
        bubble.show(randomFrom(dict.reassembled), 2200);
        emit("reassembled", {});
        setMouth("neutral");
        if (isResting()) return;
        startJumpTo(pickNearestTarget());
      }, MAGNET_REASSEMBLE_MS + 30);
    }

    return {
      isNearOtherInstance: isNearOtherInstance,
      startMagnetStick: startMagnetStick,
      startMagnetScatter: startMagnetScatter,
      resetMagnetPieces: resetMagnetPieces,
      isScattering: isScattering,
    };
  }



  // ---- três comportamentos "querer voltar pra casa" isolados de
  // createMascot() pelo mesmo padrão de deps-injection de social.js/
  // magnetic-physics.js/proximity.js: espiar a borda (scheduleEdgePeek/
  // startEdgePeek/edgePeekWalkStep/performEdgePeek), voltar sozinho de
  // vez em quando (scheduleHomesickCheck/startPipeHome/startPipeDescend/
  // pipeStep, estilo "Mário entrando no cano") e o retorno "de verdade"
  // ao esconder (startReturn/returnStep/finishReturn, sugado/girando) —
  // mais dois tiques puramente cosméticos que moram no mesmo timer-
  // family (scheduleHiccup/scheduleCheekyLie). Muitas variáveis mutáveis
  // de mascot.js são genuinamente compartilhadas com o sistema de pulo/
  // arremesso normal (jumpFrom/target/jumpStart/jumpDuration/rafId) —
  // por isso entram como getters/setters, não valores diretos, mesmo
  // padrão já usado por patrolTimer/pos/size nos outros módulos
  // extraídos. clamp/lerp vêm via deps (não importados de mascot.js)
  // pra não criar um import circular, mesmo padrão de idle.js/
  // magnetic-physics.js. ----
  function createHomesick(deps) {
    var mascot = deps.mascot;
    var mascotSvg = deps.mascotSvg;
    var getPos = deps.getPos;
    var getSize = deps.getSize;
    var applyPos = deps.applyPos;
    var clamp = deps.clamp;
    var lerp = deps.lerp;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var setState = deps.setState;
    var isResting = deps.isResting;
    var setResting = deps.setResting;
    var species = deps.species;
    var getEdge = deps.getEdge;
    var getPatrolTimer = deps.getPatrolTimer;
    var setPatrolTimer = deps.setPatrolTimer;
    var getRafId = deps.getRafId;
    var setRafId = deps.setRafId;
    var getJumpStart = deps.getJumpStart;
    var setJumpStart = deps.setJumpStart;
    var getJumpDuration = deps.getJumpDuration;
    var setJumpDuration = deps.setJumpDuration;
    var jumpFrom = deps.jumpFrom;
    var getTarget = deps.getTarget;
    var setTarget = deps.setTarget;
    var getFeetOffset = deps.getFeetOffset;
    var getLastHiddenAt = deps.getLastHiddenAt;
    var setLastHiddenAt = deps.setLastHiddenAt;
    var activeAnchor = deps.activeAnchor;
    var rectPage = deps.rectPage;
    var homeSpot = deps.homeSpot;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var emit = deps.emit;
    var setMouth = deps.setMouth;
    var setClasses = deps.setClasses;
    var setEyesTransition = deps.setEyesTransition;
    var setEyesTransform = deps.setEyesTransform;
    var trackCosmetic = deps.trackCosmetic;
    var startPatrolSegment = deps.startPatrolSegment;
    var startLoop = deps.startLoop;
    var startJumpTo = deps.startJumpTo;
    var audio = deps.audio;
    var ambientFx = deps.ambientFx;
    var setMirrorActive = deps.setMirrorActive;
    var clearAwakeVariationTimer = deps.clearAwakeVariationTimer;
    var stopIdleLook = deps.stopIdleLook;
    var schedulePeek = deps.schedulePeek;
    var affection = deps.affection;
    var goodbyeMessage = deps.goodbyeMessage;
    var stats = deps.stats;
    var isSulking = deps.isSulking;
    var squareBeginSegment = deps.squareBeginSegment;
    var circleSettleFlat = deps.circleSettleFlat;
    var clearSpeciesVisual = deps.clearSpeciesVisual;
    var advanceGroundMove = deps.advanceGroundMove;
    var faceTowards = deps.faceTowards;
    var updateDebug = deps.updateDebug;
    var isSquareTumbleFlip = deps.isSquareTumbleFlip;
    var cancelThrow = deps.cancelThrow;
    var removeDragListeners = deps.removeDragListeners;

    var homesickTimer = null;
    var edgePeekTimer = null;
    var cheekyLieTimer = null;
    var hiccupTimer = null;
    // ---- exclusivos do retorno "de verdade" (startReturn/returnStep) —
    // nunca lidos fora daqui, diferente de jumpFrom/target/jumpStart/
    // jumpDuration (compartilhados com o pulo normal, ver acima). ----
    var returnFrom = { x: 0, y: 0 };
    var returnStart = 0;
    var returnDuration = 850;

    // ---- de vez em quando, ele vai até a ponta de onde está, se
    // inclina pra olhar lá embaixo e comenta a altura. Loop próprio (não
    // mexe no walkStep/patrolTimer compartilhado) pra que, se algo
    // interromper no meio do caminho (scroll, arrasto, susto), ele
    // simplesmente pare sem deixar nenhum estado travado ----
    function scheduleEdgePeek() {
      clearTimeout(edgePeekTimer);
      edgePeekTimer = setTimeout(function () {
        // Medo de altura não faz sentido pra ghost/ufo: flutuam livre,
        // nunca estão "em cima" de um elemento com uma borda de verdade.
        if (getState() === STATE.WALKING && !isResting() && species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") startEdgePeek();
        scheduleEdgePeek();
      }, 15000 + Math.random() * 18000);
    }
    function startEdgePeek() {
      clearTimeout(getPatrolTimer());
      var pos = getPos();
      var edge = getEdge();
      var toMin = Math.abs(pos.x - edge.minX);
      var toMax = Math.abs(pos.x - edge.maxX);
      var edgeX = toMin > toMax ? edge.minX : edge.maxX;
      if (species === "square") squareBeginSegment();
      mascot.classList.add("pm-walking");
      edgePeekWalkStep(performance.now(), edgeX);
    }
    function edgePeekWalkStep(ts, edgeX, prevTs) {
      if (getState() !== STATE.WALKING || isResting()) return;
      var pos = getPos();
      var edge = getEdge();
      var dt = Math.min((ts - (prevTs == null ? ts : prevTs)) / 1000, 0.1);
      var dx = edgeX - pos.x;
      var dist = Math.abs(dx);
      if (dist < 3) {
        pos.x = edgeX;
        if (species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") pos.y = edge.y;
        applyPos();
        mascot.classList.remove("pm-walking");
        clearSpeciesVisual();
        if (species === "circle") circleSettleFlat();
        performEdgePeek();
        return;
      }
      if (!isSquareTumbleFlip()) {
        faceTowards(dx);
      }
      advanceGroundMove(dx, dist, dt);
      applyPos();
      updateDebug();
      setRafId(
        scheduleFrame(function (nextTs) {
          edgePeekWalkStep(nextTs, edgeX, ts);
        })
      );
    }
    function performEdgePeek() {
      mascot.classList.add("pm-peeking-down");
      setMouth("surprised");
      emit("peek", {});
      // ---- rastreado (não só cosmético): esse callback chama
      // startLoop(), que recria rafId via scheduleFrame() — se a
      // instância for destruída nesse 1.5s e esse timer não for
      // cancelado, ele religaria sozinho o laço de animação (rAF) de
      // uma instância já destruída, sobre um nó possivelmente fora do
      // DOM, pra sempre. ----
      trackCosmetic(
        setTimeout(function () {
          if (getState() !== STATE.WALKING) return;
          mascot.classList.remove("pm-peeking-down");
          setMouth("neutral");
          bubble.queue(randomFrom(dict.height), 2400);
          startPatrolSegment();
          mascot.classList.add("pm-walking");
          startLoop();
        }, 1500)
      );
    }

    // ---- de vez em quando, se quiser e a âncora estiver visível, ele
    // volta sozinho (igual o Mário entrando no cano) ----
    function isAnchorVisible() {
      return elVisible(activeAnchor().triggerEl);
    }
    function scheduleHomesickCheck() {
      clearTimeout(homesickTimer);
      // ---- #afeto: quem respondeu "sim" ao diálogo de patamar máximo
      // (ver affection.js) fica por mais tempo — a checagem acontece
      // mais espaçada e com uma chance bem menor de decidir voltar, em
      // vez de só uma frase diferente. ----
      var stayLonger = affection.isStayLonger();
      var chance = stayLonger ? 0.12 : 0.35;
      var minDelay = stayLonger ? 20000 : 9000;
      var spanDelay = stayLonger ? 25000 : 9000;
      homesickTimer = setTimeout(function () {
        if (getState() === STATE.WALKING && !isResting() && isAnchorVisible() && Math.random() < chance) {
          clearTimeout(getPatrolTimer());
          startPipeHome();
          return;
        }
        scheduleHomesickCheck();
      }, minDelay + Math.random() * spanDelay);
    }

    // ---- #11: "soluço" visual raríssimo e surreal — um glitch rápido e
    // puramente cosmético (CSS puro, ver .pm-hiccup/@keyframes
    // pm-hiccup-glitch no CSS), nunca tocando diretamente no transform
    // inline de cada .pm-px (várias espécies já usam isso pra animar
    // partes próprias — robot/magnetic/baby-dino etc. — mexer ali por
    // fora quebraria essas animações). Sem efeito funcional nenhum, só
    // estética. ----
    function scheduleHiccup() {
      clearTimeout(hiccupTimer);
      hiccupTimer = setTimeout(function () {
        if (getState() === STATE.WALKING && !isResting() && Math.random() < 0.08) triggerHiccup();
        scheduleHiccup();
      }, 120000 + Math.random() * 180000);
    }
    function triggerHiccup() {
      mascot.classList.add("pm-hiccup");
      mascot.addEventListener("animationend", function onHiccupEnd(e) {
        if (e.target !== mascot) return;
        mascot.removeEventListener("animationend", onHiccupEnd);
        mascot.classList.remove("pm-hiccup");
      });
    }

    // ---- #8: de vez em quando, solta uma mentirinha inofensiva —
    // personalidade de "narrador não confiável" cheio de graça, sem
    // nenhum efeito além da fala em si (ver stats.lies, exposto por
    // getStats() pra quem quiser contar quantas vezes ele já mentiu). ----
    function scheduleCheekyLie() {
      clearTimeout(cheekyLieTimer);
      cheekyLieTimer = setTimeout(function () {
        if (getState() === STATE.WALKING && !isResting() && !isSulking() && Math.random() < 0.4) {
          stats.lies++;
          bubble.queue(randomFrom(dict.cheekyLie), 2400);
        }
        scheduleCheekyLie();
      }, 60000 + Math.random() * 60000);
    }
    function startPipeHome() {
      var pos = getPos();
      var size = getSize();
      var r = rectPage(activeAnchor().triggerEl);
      var standSpot = { x: r.left + r.width / 2 - size / 2, y: r.top - getFeetOffset() };
      startJumpTo(standSpot, function () {
        bubble.show(goodbyeMessage);
        mascot.classList.add("pm-waving");
        trackCosmetic(
          setTimeout(function () {
            bubble.hide();
            startPipeDescend();
          }, 1000)
        );
      });
    }
    function startPipeDescend() {
      var pos = getPos();
      cancelFrame(getRafId());
      jumpFrom.x = pos.x;
      jumpFrom.y = pos.y;
      var r = rectPage(activeAnchor().triggerEl);
      setTarget({ x: pos.x, y: r.top + r.height * 0.35 });
      setJumpStart(performance.now());
      setJumpDuration(1300);
      setState(STATE.RETURNING);
      // Sem "pm-out" desde já: a base ".pm-mascot" sozinha já é
      // z-index:-1, então ele nasce atrás da âncora a descida inteira,
      // não só na metade do caminho.
      setClasses("pm-pipe");
      audio.sfxPipe();
      setRafId(scheduleFrame(pipeStep));
    }
    function pipeStep(ts) {
      if (getState() !== STATE.RETURNING) return;
      var target = getTarget();
      var tt = clamp((ts - getJumpStart()) / getJumpDuration(), 0, 1);
      var pos = getPos();
      pos.y = lerp(jumpFrom.y, target.y, tt);
      applyPos();
      mascotSvg.style.transform = "scale(" + lerp(1, 0.7, tt) + ")";
      if (tt >= 1) {
        finishReturn();
        return;
      }
      setRafId(scheduleFrame(pipeStep));
    }

    // ---- voltar pra dentro da âncora: sugado, girando, some por trás ----
    function startReturn() {
      // hide() pode chamar isso com state===THROWN (guard mais
      // permissivo que o do clique no gatilho) — sem isso, o loop do
      // arremesso/espalhar do magnetic (rafId/magnetScatterRafId são
      // variáveis separadas) ficava órfão rodando em paralelo, e ao
      // terminar fazia state=WALKING, reaparecendo o mascote depois da
      // página já ter mandado escondê-lo.
      cancelThrow();
      cancelFrame(getRafId());
      clearTimeout(getPatrolTimer());
      clearSpeciesVisual();
      removeDragListeners();
      bubble.hide();
      var pos = getPos();
      returnFrom.x = pos.x;
      returnFrom.y = pos.y;
      var target = homeSpot();
      setTarget(target);
      returnStart = performance.now();
      var dist = Math.hypot(target.x - returnFrom.x, target.y - returnFrom.y);
      returnDuration = clamp(dist / 260, 0.45, 1.1) * 1000;
      // ---- #item2-áudio: fade out antes do som de "sugado" — ele (e a
      // trilha que ainda estiver tocando) somem suavemente junto com a
      // animação, em vez de cortar o som na marra quando a trilha para
      // de vez em finishReturn(). ----
      audio.fadeOut();
      audio.sfxSuck(returnDuration / 1000);
      setState(STATE.RETURNING);
      setClasses("pm-out pm-returning");
      setRafId(scheduleFrame(returnStep));
    }
    function returnStep(ts) {
      if (getState() !== STATE.RETURNING) return;
      var target = getTarget();
      var tt = clamp((ts - returnStart) / returnDuration, 0, 1);
      var eased = tt * tt * tt; // acelera com a aproximação, como sugado
      var pos = getPos();
      pos.x = lerp(returnFrom.x, target.x, eased);
      pos.y = lerp(returnFrom.y, target.y, eased);
      applyPos();
      mascotSvg.style.transform = "rotate(" + tt * 1080 + "deg) scale(" + lerp(1, 0.2, eased) + ")";
      if (tt > 0.72 && mascot.classList.contains("pm-out")) {
        // Nos últimos instantes, derruba pro fundo (z-index da base, -1)
        // pra parecer que ele mergulha por trás da âncora, não por cima.
        mascot.classList.remove("pm-out");
      }
      if (tt >= 1) {
        finishReturn();
        return;
      }
      setRafId(scheduleFrame(returnStep));
    }
    function finishReturn() {
      ambientFx.stopArmWave();
      clearTimeout(homesickTimer);
      ambientFx.stopMirror();
      clearTimeout(edgePeekTimer);
      clearTimeout(cheekyLieTimer);
      clearTimeout(hiccupTimer);
      setMirrorActive(false);
      audio.stopMusic();
      // ---- #item3-áudio: escondido = "dormindo" de novo, zera a
      // contagem de tempo acordado e desliga a variação rítmica até o
      // próximo emerge() reiniciar o timer. ----
      clearAwakeVariationTimer();
      audio.setLongSession(false);
      stopIdleLook();
      setResting(false);
      setState(STATE.HIDDEN);
      setLastHiddenAt(performance.now());
      mascotSvg.style.transform = "";
      setEyesTransition("");
      setEyesTransform("");
      mascot.style.left = "";
      mascot.style.top = "";
      mascot.style.bottom = "";
      mascot.style.marginLeft = "";
      mascot.classList.remove("pm-resting", "pm-annoyed");
      setMouth("neutral");
      activeAnchor().wrapper.appendChild(mascot);
      setClasses("pm-hidden");
      emit("hide", {});
      schedulePeek();
    }

    // ---- retomada de pipeStep/returnStep ao voltar do segundo plano
    // (ver resumeLoopIfNeeded em mascot.js) — precisa reiniciar o
    // relógio de interpolação (jumpStart pro cano, returnStart pro
    // retorno normal) igual o resto do rAF faz ao retomar, senão o tt
    // calculado pularia de onde tinha parado direto pro fim. ----
    function resumePipeStep() {
      setJumpStart(performance.now());
      setRafId(scheduleFrame(pipeStep));
    }
    function resumeReturnStep() {
      returnStart = performance.now();
      setRafId(scheduleFrame(returnStep));
    }

    function pause() {
      clearTimeout(homesickTimer);
      clearTimeout(edgePeekTimer);
      clearTimeout(cheekyLieTimer);
      clearTimeout(hiccupTimer);
    }
    function resume() {
      scheduleHomesickCheck();
      scheduleEdgePeek();
      scheduleCheekyLie();
      scheduleHiccup();
    }
    function destroy() {
      pause();
    }

    return {
      scheduleHomesickCheck: scheduleHomesickCheck,
      scheduleEdgePeek: scheduleEdgePeek,
      scheduleCheekyLie: scheduleCheekyLie,
      scheduleHiccup: scheduleHiccup,
      startReturn: startReturn,
      resumePipeStep: resumePipeStep,
      resumeReturnStep: resumeReturnStep,
      pause: pause,
      resume: resume,
      destroy: destroy,
    };
  }



  // ---- #física-de-arremesso: extraído de mascot.js — voo físico de
  // verdade ao soltar o arrasto com velocidade (ver THROW_MIN_SPEED em
  // input.js), ricocheteando nas bordas da área visível até encontrar o
  // chão (ou, pras espécies que flutuam livre — ghost/ufo/fish-in-bubble
  // — até a resistência do ar parar o voo sem nunca "cair"), depois
  // arrastando no chão por atrito até parar e reagir (tontura/desmaio).
  // Também cuida do som/efeito de impacto por espécie e do acoplamento
  // com o magnetic (que se espalha em pedaços num baque forte em vez de
  // só ricochetear inteiro — ver magneticPhysics.startMagnetScatter). ----
  function createThrowPhysics(deps) {
    var mascot = deps.mascot;
    var getPos = deps.getPos;
    var getSize = deps.getSize;
    var applyPos = deps.applyPos;
    var clamp = deps.clamp;
    var species = deps.species;
    var STATE = deps.STATE;
    var getState = deps.getState;
    var setState = deps.setState;
    var isResting = deps.isResting;
    var getRafId = deps.getRafId;
    var setRafId = deps.setRafId;
    var getPatrolTimer = deps.getPatrolTimer;
    var setPatrolTimer = deps.setPatrolTimer;
    var setStandingEl = deps.setStandingEl;
    var setClasses = deps.setClasses;
    var svgSpinSet = deps.svgSpinSet;
    var svgSpinSetTransition = deps.svgSpinSetTransition;
    var svgSpinClear = deps.svgSpinClear;
    var clearSpeciesVisual = deps.clearSpeciesVisual;
    var audio = deps.audio;
    var bubble = deps.bubble;
    var dict = deps.dict;
    var randomFrom = deps.randomFrom;
    var emit = deps.emit;
    var setMouth = deps.setMouth;
    var updateAria = deps.updateAria;
    var updateDebug = deps.updateDebug;
    var checkAchievements = deps.checkAchievements;
    var stats = deps.stats;
    var effects = deps.effects;
    var registerSevereThrow = deps.registerSevereThrow;
    var startJumpTo = deps.startJumpTo;
    var pickNearestTarget = deps.pickNearestTarget;
    var magneticPhysics = deps.magneticPhysics;
    var trackCosmetic = deps.trackCosmetic;
    var THROW_GRAVITY = deps.THROW_GRAVITY;
    var THROW_MAX_SPEED = deps.THROW_MAX_SPEED;
    var THROW_WALL_RESTITUTION = deps.THROW_WALL_RESTITUTION;
    var THROW_FAINT_IMPACT = deps.THROW_FAINT_IMPACT;

    var THROW_SPIN_RATE = 0.6; // grau de giro no ar por px percorrido na horizontal
    var THROW_SLIDE_FRICTION = 2000; // px/s² — freia o arrasto no chão
    var THROW_SLIDE_STOP_SPEED = 15; // px/s — abaixo disso, considera parado de vez
    // ghost/ufo não têm física de chão (flutuam livre, atravessam tudo,
    // nunca tocam o chão — mesma razão de já serem excluídos do tropeço
    // aleatório e da espiada de borda em outro lugar deste arquivo).
    // Arremessá-los não os faz "cair": sem gravidade, só resistência do
    // ar freando até parar, flutuando onde for que parem.
    var THROW_FLOAT_DRAG = 1400; // px/s² — resistência do ar
    // ---- #rastro-de-voo: conta quadros dentro do voo físico atual
    // (throwStep) só pra espaçar a criação do rastro, zerado a cada novo
    // arremesso (startThrow), nunca durante o arrasto/tontura.
    var THROW_TRAIL_EVERY_N_FRAMES = 3; // um rastro a cada 3 quadros, não todo quadro

    // ---- #física-de-arremesso: velocidade de verdade ao soltar o arrasto ----
    var throwVX = 0;
    var throwVY = 0;
    var throwLastTs = 0;
    var throwPeakImpact = 0;
    var throwSpinDeg = 0;
    var throwTrailFrame = 0;
    // Enquanto true, o rAF em andamento é throwSlideStep (arrastando no
    // chão), não throwStep (ainda no ar) — só usado por
    // resumeThrowStep pra retomar a função certa se a aba ficar em
    // segundo plano no meio do arremesso.
    var throwOnGround = false;
    // Enquanto true, o arremesso em andamento é de uma espécie que
    // flutua livre (ghost/ufo/fish-in-bubble — sem gravidade/chão) —
    // usado por resumeThrowStep pra retomar o rAF certo.
    var throwIsFloating = false;
    // Decidido no instante do impacto com o chão: se vai desmaiar,
    // continua rolando durante o arrasto (ver throwSlideStep) em vez de
    // endireitar, pra desmaiar na posição em que realmente parou.
    var throwWillFaint = false;
    // Enquanto true, o impacto já terminou e ele só está tonto/
    // desmaiado esperando acordar (um setTimeout comum, sem rAF) — usado
    // por isRecovering()/resumeThrowStep pra saber que não há voo pra
    // retomar nesse momento.
    var throwRecovering = false;

    function isRecovering() {
      return throwRecovering;
    }

    // ---- permite pegar o mascote a qualquer momento do arremesso (voo,
    // arrasto no chão, tontura/desmaio ou o magnetic se espalhando/
    // remontando) — ele não deveria ficar "intangível" só por estar no
    // meio de uma reação física. Cancela o que estiver rolando (rAF e o
    // timer de despertar) e limpa qualquer giro/transição pendentes
    // antes do arrasto normal assumir o controle. ----
    function cancelThrow() {
      cancelFrame(getRafId());
      clearTimeout(getPatrolTimer());
      throwRecovering = false;
      throwOnGround = false;
      throwIsFloating = false;
      throwWillFaint = false;
      svgSpinClear();
      magneticPhysics.resetMagnetPieces();
    }

    function startThrow(vx, vy) {
      cancelFrame(getRafId());
      clearTimeout(getPatrolTimer());
      clearSpeciesVisual();
      var speed0 = Math.hypot(vx, vy);
      if (speed0 > THROW_MAX_SPEED) {
        var scale = THROW_MAX_SPEED / speed0;
        vx *= scale;
        vy *= scale;
        speed0 = THROW_MAX_SPEED;
      }
      throwVX = vx;
      throwVY = vy;
      throwPeakImpact = speed0;
      throwSpinDeg = 0;
      throwOnGround = false;
      throwTrailFrame = 0;
      throwIsFloating = species === "ghost" || species === "ufo" || species === "fish-in-bubble";
      throwLastTs = performance.now();
      setState(STATE.THROWN);
      setClasses("pm-out pm-thrown");
      // Garante giro instantâneo quadro a quadro (sem herdar a transição
      // suave que o pouso anterior deixou, ver throwStep).
      svgSpinSetTransition("");
      audio.tone(320, 0.05, "triangle", 0.12, 0);
      // #eventos: só chega aqui quando a velocidade de soltura já passou
      // do THROW_MIN_SPEED (ver input.js) — ou seja, a física de
      // arremesso de verdade vai mesmo ativar, não um arrasto normal.
      // vx/vy já vêm clampados ao THROW_MAX_SPEED acima.
      emit("thrown", { vx: throwVX, vy: throwVY });
      // ---- #conquistas: "thrown10" conta arremessos de verdade (só
      // chega aqui quando a física de arremesso realmente ativa, ver
      // THROW_MIN_SPEED em input.js — não um arrasto solto suave) ----
      stats.throws++;
      checkAchievements();
      setRafId(scheduleFrame(throwIsFloating ? throwStepFloat : throwStep));
    }
    // ghost/ufo/fish-in-bubble: sem gravidade, só desaceleram no ar por
    // resistência até parar — ricocheteiam nas 4 bordas da área visível
    // (igual já flutuam livre só dentro da viewport), mas nunca "caem":
    // a reação de tontura/desmaio acontece flutuando, onde quer que
    // tenham parado, nunca no chão.
    function throwStepFloat(ts) {
      if (getState() !== STATE.THROWN) return;
      var pos = getPos();
      var size = getSize();
      var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
      throwLastTs = ts;
      var speed = Math.hypot(throwVX, throwVY);
      if (speed > 0) {
        var dragFactor = Math.max(0, 1 - (THROW_FLOAT_DRAG * dt) / speed);
        throwVX *= dragFactor;
        throwVY *= dragFactor;
      }
      var nx = pos.x + throwVX * dt;
      var ny = pos.y + throwVY * dt;

      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      var minY = window.scrollY + 2;
      var maxY = window.scrollY + window.innerHeight - size - 2;
      var bounced = false;
      if (nx < minX) {
        nx = minX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      } else if (nx > maxX) {
        nx = maxX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      }
      if (ny < minY) {
        ny = minY;
        throwVY = -throwVY * THROW_WALL_RESTITUTION;
        bounced = true;
      } else if (ny > maxY) {
        ny = maxY;
        throwVY = -throwVY * THROW_WALL_RESTITUTION;
        bounced = true;
      }
      pos.x = nx;
      pos.y = ny;
      applyPos();
      updateDebug();

      if (bounced) {
        var impact = Math.hypot(throwVX, throwVY);
        if (impact > throwPeakImpact) throwPeakImpact = impact;
        var bounceIntensity = clamp(impact / THROW_MAX_SPEED, 0.2, 1);
        playImpactSound(240, 0.05, bounceIntensity, 0.04, 0.14);
        effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
      }

      if (Math.hypot(throwVX, throwVY) < THROW_SLIDE_STOP_SPEED) {
        setStandingEl(null);
        // Espécies que flutuam livre nunca desmaiam de verdade (o ghost
        // já "morreu" antes, e um disco voador nunca toca o chão pra
        // desmaiar nele) — no máximo ficam tontas/assustadas.
        playThrowImpactReaction(false);
        return;
      }
      setRafId(scheduleFrame(throwStepFloat));
    }
    // Voo físico: gravidade de verdade, ricocheteando nas paredes
    // esquerda/direita/teto da área visível (perdendo energia a cada
    // batida) até encontrar o "chão" — a borda inferior da página
    // visível AGORA, nunca a de baixo do documento inteiro — e então
    // passa pro arrasto (ver startThrowSlide). Nunca ignora o chão: é a
    // única condição que de fato encerra o voo, então ele sempre acaba
    // pousando ali, mais cedo ou mais tarde.
    function throwStep(ts) {
      if (getState() !== STATE.THROWN) return;
      var pos = getPos();
      var size = getSize();
      var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
      throwLastTs = ts;
      throwVY += THROW_GRAVITY * dt;
      var nx = pos.x + throwVX * dt;
      var ny = pos.y + throwVY * dt;

      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      var minY = window.scrollY + 2;
      var floorY = window.scrollY + window.innerHeight - size;
      var bounced = false;
      // Velocidade de ANTES do ricochete (a restituição, logo abaixo,
      // sempre perde energia — nunca bate em 2300px/s DEPOIS de um
      // ricochete, já que o arremesso em si tem teto de 2800px/s). O
      // espalhar do magnetic precisa da força real do baque, não do que
      // sobrou depois de perder metade da energia na parede.
      var preBounceSpeed = Math.hypot(throwVX, throwVY);
      if (nx < minX) {
        nx = minX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      } else if (nx > maxX) {
        nx = maxX;
        throwVX = -throwVX * THROW_WALL_RESTITUTION;
        bounced = true;
      }
      if (ny < minY) {
        ny = minY;
        throwVY = -throwVY * THROW_WALL_RESTITUTION;
        bounced = true;
      }

      if (ny >= floorY) {
        // Bateu no chão: nunca "passa direto" dele — trava exatamente na
        // linha certa (nunca abaixo) e vira arrasto, carregando a
        // velocidade horizontal que ainda tinha no momento do impacto.
        var floorImpact = Math.hypot(throwVX, throwVY);
        if (floorImpact > throwPeakImpact) throwPeakImpact = floorImpact;
        // Intensidade do baque — som e volume devem refletir a força
        // real do impacto, não ser sempre o mesmo "toc" não importa se
        // foi um tombo leve ou uma pancada forte.
        var floorIntensity = clamp(floorImpact / THROW_MAX_SPEED, 0.2, 1);
        // Decide aqui, no instante do impacto, se vai desmaiar — o
        // impacto do chão é sempre o último que pode contar (depois
        // disso só arrasto, sem mais choques), então throwPeakImpact já
        // está no valor final que a reação vai usar.
        throwWillFaint = throwPeakImpact >= THROW_FAINT_IMPACT;
        pos.x = nx;
        pos.y = floorY;
        applyPos();
        if (throwWillFaint) {
          // Vai desmaiar: continua rolando (ver throwSlideStep) em vez
          // de endireitar — desmaia na posição exata em que parar de
          // rolar, não de pé.
        } else {
          // Não vai desmaiar: só tontura, continua caindo em pé —
          // desacelera o giro até a posição ereta mais próxima em vez de
          // travar em 0deg num único quadro (um giro de verdade não para
          // instantaneamente ao tocar o chão, ele vai freando).
          var nearestUpright = Math.round(throwSpinDeg / 360) * 360;
          svgSpinSetTransition("transform 0.18s ease-out");
          svgSpinSet(nearestUpright);
          trackCosmetic(
            setTimeout(function () {
              svgSpinClear();
            }, 190)
          );
        }
        setStandingEl(null);
        playImpactSound(220, 0.06, floorIntensity, 0.05, 0.15);
        effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
        startThrowSlide(throwVX);
        return;
      }

      pos.x = nx;
      pos.y = ny;
      applyPos();
      throwSpinDeg += throwVX * dt * THROW_SPIN_RATE;
      svgSpinSet(throwSpinDeg);
      updateDebug();
      // ---- #rastro-de-voo: em pleno voo (chegou até aqui sem bater em
      // nada neste quadro) — um a cada THROW_TRAIL_EVERY_N_FRAMES
      // quadros, nunca todo quadro, pra não sobrecarregar; o próprio
      // effects.spawnTrail cuida do teto de elementos vivos ao mesmo
      // tempo e da limpeza (ver impact-effects.js). ----
      throwTrailFrame++;
      if (throwTrailFrame % THROW_TRAIL_EVERY_N_FRAMES === 0) {
        effects.spawnTrail(pos.x, pos.y, size);
      }

      if (bounced) {
        var impact = Math.hypot(throwVX, throwVY);
        if (impact > throwPeakImpact) throwPeakImpact = impact;
        // Mesma ideia do baque no chão: um raspão de leve na parede não
        // pode soar igual a uma batida forte.
        var bounceIntensity = clamp(impact / THROW_MAX_SPEED, 0.2, 1);
        playImpactSound(240, 0.05, bounceIntensity, 0.04, 0.14);
        effects.spawnParticles(pos.x + size / 2, pos.y + size / 2);
        // Jogado com força e bateu numa parede/teto: pro magnetic, os
        // pedaços se soltam e se espalham em vez de só ricochetear
        // inteiro — substitui a tontura/desmaio normal dele só nesse
        // caso (ver startMagnetScatter).
        if (species === "magnetic" && preBounceSpeed >= THROW_FAINT_IMPACT) {
          // O corpo trava exatamente no ponto do baque — a partir daqui
          // quem continua a animação são as peças soltas
          // (startMagnetScatter), não o voo do corpo inteiro.
          magneticPhysics.startMagnetScatter(preBounceSpeed);
          return;
        }
      }
      setRafId(scheduleFrame(throwStep));
    }
    // Arrasto no chão: a velocidade horizontal que sobrou do impacto vai
    // freando por atrito até parar — "se arrasta um pouco de acordo com
    // a velocidade" (quanto mais forte bateu, mais longe escorrega) — só
    // então reage (tontura/desmaio).
    function startThrowSlide(vx) {
      throwVX = vx;
      throwOnGround = true;
      throwLastTs = performance.now();
      setRafId(scheduleFrame(throwSlideStep));
    }
    function throwSlideStep(ts) {
      if (getState() !== STATE.THROWN) return;
      var pos = getPos();
      var size = getSize();
      var dt = Math.min((ts - throwLastTs) / 1000, 0.032);
      throwLastTs = ts;
      var decel = THROW_SLIDE_FRICTION * dt;
      if (Math.abs(throwVX) <= decel) throwVX = 0;
      else throwVX += throwVX > 0 ? -decel : decel;
      var minX = window.scrollX + 2;
      var maxX = window.scrollX + window.innerWidth - size - 2;
      pos.x = clamp(pos.x + throwVX * dt, minX, maxX);
      applyPos();
      // Vai desmaiar: continua rolando, girando junto com a mesma
      // velocidade (já freando pelo atrito) que também freia o arrasto —
      // pára de rolar exatamente quando pára de escorregar, na posição
      // em que realmente ficou, não de pé.
      if (throwWillFaint) {
        throwSpinDeg += throwVX * dt * THROW_SPIN_RATE;
        svgSpinSet(throwSpinDeg);
      }
      if (Math.abs(throwVX) < THROW_SLIDE_STOP_SPEED) {
        throwOnGround = false;
        // Se o magnetic já se espalhou em pedaços (ver startMagnetScatter),
        // é essa sequência quem decide quando ele acorda/volta a andar —
        // não a tontura/desmaio normal.
        if (!magneticPhysics.isScattering()) playThrowImpactReaction(throwWillFaint);
        return;
      }
      setRafId(scheduleFrame(throwSlideStep));
    }
    function playThrowImpactReaction(severe) {
      // O voo físico (throwStep/throwSlideStep) já terminou, mas o
      // estado continua STATE.THROWN enquanto ele fica tonto/desmaiado —
      // de propósito: qualquer sistema de fundo que só age com
      // state===WALKING (aceno, espelho, espiada de borda, soneca por
      // inatividade...) precisa continuar bloqueado durante essa pausa,
      // senão invade o patrolTimer compartilhado e cancela o despertar
      // antes da hora (foi exatamente isso que, numa versão anterior
      // desse código, fazia ele acordar cedo demais). throwRecovering só
      // existe pra avisar resumeThrowStep que não há voo pra retomar
      // nesse meio-tempo, já que aqui não roda nenhum rAF.
      throwRecovering = true;
      // ---- #9/#43: conta pro abuso mesmo quando a espécie flutua livre
      // e por isso nunca desmaia de verdade (severe sempre false nela,
      // ver throwStepFloat) — o que importa aqui é a força real do
      // baque, não se ele resultou em desmaio visível.
      if (throwPeakImpact >= THROW_FAINT_IMPACT) registerSevereThrow();
      setMouth("sad");
      if (severe) {
        setClasses("pm-out pm-fainted");
        bubble.show("💫", 2600);
        clearTimeout(getPatrolTimer());
        setPatrolTimer(
          setTimeout(function () {
            if (!throwRecovering) return;
            throwRecovering = false;
            setState(STATE.WALKING);
            updateAria();
            mascot.classList.remove("pm-fainted");
            // O giro em que ele desmaiou (rolou até parar, ver
            // throwSlideStep) fica no giro inline do voo — sem isso ele
            // acordava e seguia andando pra sempre tombado de lado,
            // porque só a espécie square limpa esse transform sozinha
            // (squareClearVisual, dentro de startJumpTo).
            svgSpinClear();
            bubble.show(randomFrom(dict.fainted), 2200);
            setMouth("neutral");
            if (isResting()) return;
            startJumpTo(pickNearestTarget());
          }, 2800)
        );
      } else {
        setClasses("pm-out pm-dizzy");
        bubble.show(randomFrom(dict.thrown), 1900);
        clearTimeout(getPatrolTimer());
        setPatrolTimer(
          setTimeout(function () {
            if (!throwRecovering) return;
            throwRecovering = false;
            setState(STATE.WALKING);
            updateAria();
            mascot.classList.remove("pm-dizzy");
            // Mesmo cuidado do desmaio: garante que nenhum giro residual
            // sobreviva à tontura, não importa a espécie.
            svgSpinClear();
            if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
            if (isResting()) return;
            startJumpTo(pickNearestTarget());
          }, 1300)
        );
      }
    }

    // ---- #som-de-impacto-por-espécie: o volume/tom já escalava com a
    // força real da colisão (floorIntensity/bounceIntensity, 0.2-1,
    // calculados no chamador a partir de THROW_MAX_SPEED) — isso
    // continua intacto aqui, só o TIMBRE (osc.type) e a curva de
    // frequência mudam por espécie, sempre via tone()/sweep() já
    // existentes (sem nenhuma síntese paralela). baseFreq/dur/volBase/
    // volRange são os mesmos valores que cada chamador já usava antes
    // desta função existir (220/0.06 pro chão, 240/0.05 pra parede). ----
    function playImpactSound(baseFreq, dur, intensity, volBase, volRange) {
      var vol = volBase + intensity * volRange;
      if (species === "circle") {
        // "boing" elástico: sweep rápido de frequência (já existe em
        // audio.js) em vez de um tone() só — soa mais parecido com uma
        // bola quicando do que uma nota fixa.
        audio.sweep(baseFreq * 1.3, baseFreq * 2.8, dur + 0.03, vol, "triangle");
        return;
      }
      if (species === "ghost") {
        // Etéreo/suave: onda senoidal, bem mais grave e um pouco mais
        // longa — nunca o "toc" seco das espécies sólidas.
        audio.tone(baseFreq * 0.55 - intensity * 15, dur + 0.09, "sine", vol * 0.85, 0);
        return;
      }
      if (species === "ufo") {
        // Zap sci-fi: dois tons curtos em sequência (onda quadrada, bem
        // agudos) — soa mais como um disco voador "levando um choque" ao
        // ricochetear do que um impacto físico comum.
        audio.tone(baseFreq * 1.8 - intensity * 60, dur * 0.6, "square", vol, 0);
        audio.tone(baseFreq * 1.2 - intensity * 40, dur * 0.6, "square", vol * 0.8, dur * 0.5);
        return;
      }
      if (species === "fish-in-bubble") {
        // "Glub" aquático: sweep curto e grave (triangle), igual o
        // timbre líquido do resto do som dessa espécie — nunca o "toc"
        // seco das espécies sólidas, nem o tom fixo do ghost.
        audio.sweep(baseFreq * 0.9, baseFreq * 0.5 - intensity * 10, dur + 0.05, vol * 0.8, "triangle");
        return;
      }
      if (species === "magnetic") {
        // Zune elétrico, igual o resto do timbre dessa espécie (ver
        // SOUND.wave em species/magnetic.js).
        audio.tone(baseFreq - intensity * 40, dur, "sawtooth", vol, 0);
        return;
      }
      if (species === "baby-dino") {
        // Mais agudo/fofo, condizente com o resto do timbre dela.
        audio.tone(baseFreq * 1.3 - intensity * 30, dur * 0.85, "triangle", vol, 0);
        return;
      }
      // square/robot/classic: onda quadrada seca — comportamento
      // original, igual antes desta função existir.
      audio.tone(baseFreq - intensity * 40, dur, "square", vol, 0);
    }

    // ---- #22: pausa quando a aba sai de foco, retoma de onde parou ----
    // Chamado de resumeLoopIfNeeded quando state===STATE.THROWN: se já
    // estiver só tonto/desmaiado esperando acordar (throwRecovering), não
    // há voo pra retomar — é um setTimeout comum, que continua contando
    // sozinho mesmo em segundo plano.
    function resumeThrowStep() {
      if (throwRecovering) return;
      throwLastTs = performance.now();
      setRafId(scheduleFrame(throwIsFloating ? throwStepFloat : throwOnGround ? throwSlideStep : throwStep));
    }

    return {
      startThrow: startThrow,
      cancelThrow: cancelThrow,
      isRecovering: isRecovering,
      resumeThrowStep: resumeThrowStep,
    };
  }


  // ---- #tour: modo "tour guiado" — visita, em sequência, uma lista de
  // elementos marcados via seletor CSS (opção `tour`), falando a
  // mensagem correspondente em cada parada. Formato escolhido:
  // options.tour = [{ selector: "string", message: "string" }, ...] —
  // um array simples de seletor CSS + texto, em vez de exigir um
  // atributo tipo data-pm-tour-step no HTML, porque fica mais flexível
  // (qualquer elemento da página serve de parada, mesmo um que já
  // existia antes do mascote chegar, sem precisar marcar o HTML de
  // antemão) e mais simples de configurar só via JS/JSON. Um seletor que
  // não bate com nenhum elemento na página é simplesmente pulado, sem
  // travar o tour nem interromper as paradas seguintes. Isolado do resto
  // do createMascot() no mesmo padrão dos outros módulos de
  // comportamento (idle.js, page-events.js etc.): só mexe no que recebe
  // via deps, com destroy() cancelando qualquer timer pendente. Não
  // inicia sozinho — só via o método público startTour(), chamado sob
  // demanda (ver API em mascot.js). ----
  function createTour(deps) {
    var STATE = deps.STATE;
    var getState = deps.getState;
    var emergeFn = deps.emerge;
    var startJumpTo = deps.startJumpTo;
    var bubble = deps.bubble;
    var rectPage = deps.rectPage;
    var getSize = deps.getSize;
    var steps = Array.isArray(deps.steps) ? deps.steps : [];

    // Duração aproximada da animação de emerge() (ver pm-launch no CSS) —
    // só começa a andar pelas paradas depois que ela tiver terminado,
    // senão o primeiro pulo do tour cortaria a saída pela metade.
    var EMERGE_SETTLE_MS = 550;
    var TOUR_STOP_MS = 2200; // quanto tempo o balão de cada parada fica visível
    var TOUR_PAUSE_MS = 500; // pausa extra depois que o balão some, antes do próximo pulo

    var tourTimer = null;
    // Incrementado a cada start()/destroy() — invalida callbacks de uma
    // execução anterior (ex.: startTour() chamado de novo no meio de um
    // tour em andamento), sem precisar cancelar o jumpArriveCallback em
    // voo dentro de mascot.js.
    var tourToken = 0;
    // ---- pausa/retomada completa (ver #26-viewport em mascot.js):
    // guarda o próximo passo pendente (se o tour estiver parado entre
    // duas paradas, esperando tourTimer) pra poder reagendá-lo do zero
    // ao retomar — se o tour estiver NO MEIO de um pulo (startJumpTo em
    // voo) quando pausar, não há nada pra guardar aqui: esse pulo já
    // congela sozinho porque pause() em mascot.js cancela o rAF
    // compartilhado da locomoção, e retoma de onde parou quando o rAF
    // volta (mesmo mecanismo que document.hidden já usava). ----
    var pendingResumeIdx = -1;
    var pendingResumeToken = -1;

    function stepTargetFor(el) {
      var r = rectPage(el);
      var size = getSize();
      return { x: r.left + r.width / 2 - size / 2, y: r.top - size * 0.7 };
    }

    function runStep(idx, token) {
      if (token !== tourToken) return;
      if (idx >= steps.length) return;
      var step = steps[idx];
      var el = step && typeof step.selector === "string" ? document.querySelector(step.selector) : null;
      if (!el) {
        runStep(idx + 1, token);
        return;
      }
      startJumpTo(stepTargetFor(el), function () {
        if (token !== tourToken) return;
        bubble.queue(step.message || "", TOUR_STOP_MS);
        scheduleNextStep(idx + 1, token, TOUR_STOP_MS + TOUR_PAUSE_MS);
      });
    }

    function scheduleNextStep(idx, token, delayMs) {
      pendingResumeIdx = idx;
      pendingResumeToken = token;
      clearTimeout(tourTimer);
      tourTimer = setTimeout(function () {
        pendingResumeIdx = -1;
        runStep(idx, token);
      }, delayMs);
    }

    function start() {
      if (!steps.length) return;
      clearTimeout(tourTimer);
      tourToken++;
      var token = tourToken;
      if (getState() === STATE.HIDDEN || getState() === STATE.PEEKING) {
        emergeFn();
        tourTimer = setTimeout(function () {
          runStep(0, token);
        }, EMERGE_SETTLE_MS);
      } else {
        runStep(0, token);
      }
    }

    function destroy() {
      tourToken++;
      clearTimeout(tourTimer);
    }
    // ---- pausa/retomada completa: só a espera ENTRE paradas
    // (tourTimer) precisa parar — não invalida tourToken (isso é só pra
    // cancelamento de verdade em destroy()/start() de novo), então o
    // tour não é abortado, só congelado. Ao retomar, se havia um passo
    // pendente, reagenda-o do zero (mesma janela completa, não o tempo
    // restante). Se o tour estava no meio de um pulo entre paradas, não
    // há nada a reagendar aqui — ver comentário de pendingResumeIdx
    // acima. ----
    function pause() {
      clearTimeout(tourTimer);
    }
    function resume() {
      if (pendingResumeIdx < 0 || pendingResumeToken !== tourToken) return;
      var idx = pendingResumeIdx;
      var token = pendingResumeToken;
      scheduleNextStep(idx, token, TOUR_STOP_MS + TOUR_PAUSE_MS);
    }

    return { start: start, pause: pause, resume: resume, destroy: destroy };
  }


  // ---- #sync-entre-abas: sincroniza estado entre abas/documentos da
  // mesma origem rodando o mesmo widget, via BroadcastChannel — a mesma
  // ideia de "instâncias se notando" que REGISTRY já faz NA MESMA
  // página (ver a atração do species "magnetic" entre instâncias), só
  // que entre abas diferentes, onde não dá pra compartilhar um array em
  // memória. O que é sincronizado aqui: as conquistas do sistema de
  // achievements (ver achievements.js) — desbloquear uma numa aba marca
  // como desbloqueada nas outras também. Um canal por storageKey (mesmo
  // namespacing que STORAGE_KEY/MUTE_KEY já usam em mascot.js), não um
  // só pra tudo, pra duas páginas com storageKey diferentes (ver opção
  // `storageKey`) não se misturarem. Verifica suporte a BroadcastChannel
  // antes de usar (ver syncSupported abaixo) — sem suporte (navegadores
  // antigos), broadcastAchievement/onAchievementBroadcast viram no-ops
  // seguros, sem quebrar nada. ----
  var syncSupported = typeof BroadcastChannel !== "undefined";
  // Canais guardados em window (não module-scope) pelo mesmo motivo do
  // REGISTRY: cobrir o caso de duas cópias do bundle na mesma página
  // ainda assim compartilharem o mesmo canal por storageKey.
  var syncChannels = (window.__pageMascotSyncChannels = window.__pageMascotSyncChannels || {});

  function syncChannelFor(storageKeySuffix) {
    if (!syncSupported) return null;
    var name = "page-mascot:sync:" + storageKeySuffix;
    if (!syncChannels[name]) {
      try {
        syncChannels[name] = new BroadcastChannel(name);
      } catch (e) {
        return null;
      }
    }
    return syncChannels[name];
  }

  // Avisa as outras abas (nunca a própria — BroadcastChannel não entrega
  // mensagens de volta a quem postou) que a conquista "id" foi
  // desbloqueada nesta aba.
  function broadcastAchievement(storageKeySuffix, id) {
    var ch = syncChannelFor(storageKeySuffix);
    if (!ch) return;
    try {
      ch.postMessage({ type: "achievement", id: id });
    } catch (e) {
      /* ignora (ex.: canal fechado por outra instância em pleno destroy) */
    }
  }

  // Inscreve "cb(id)" pra ser chamado sempre que OUTRA aba desbloquear
  // uma conquista. Retorna uma função pra cancelar a inscrição — sempre
  // segura de chamar, mesmo sem suporte a BroadcastChannel (nesse caso é
  // um no-op).
  function onAchievementBroadcast(storageKeySuffix, cb) {
    var ch = syncChannelFor(storageKeySuffix);
    if (!ch) return function () {};
    function onMessage(e) {
      if (e.data && e.data.type === "achievement" && typeof e.data.id === "string") cb(e.data.id);
    }
    ch.addEventListener("message", onMessage);
    return function unsubscribe() {
      ch.removeEventListener("message", onMessage);
    };
  }

  // ---- #22: reclama de ter clones demais — anúncio de presença +
  // heartbeat (a cada 15s) no MESMO canal/storageKeySuffix de cima, pra
  // cada instância estimar quantas abas (da mesma origem) têm o widget
  // aberto agora. Usa Date.now() (relógio de parede), nunca
  // performance.now() (cada aba tem sua própria origem de tempo, não dá
  // pra comparar entre abas). Uma instância "vista" há mais de
  // PRESENCE_TTL_MS sem novo heartbeat é considerada fechada/inativa e
  // some da contagem sozinha, sem precisar de nenhum aviso explícito de
  // "saída" (uma aba fechada de repente, sem tempo de rodar destroy(),
  // também precisa sumir da contagem das outras eventualmente).
  var PRESENCE_TTL_MS = 40000;
  function createTabPresence(storageKeySuffix) {
    var ch = syncChannelFor(storageKeySuffix);
    var id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var seen = {};
    function onMessage(e) {
      if (e.data && e.data.type === "presence" && typeof e.data.id === "string") {
        seen[e.data.id] = Date.now();
      }
    }
    if (ch) ch.addEventListener("message", onMessage);
    function announce() {
      if (!ch) return;
      try {
        ch.postMessage({ type: "presence", id: id, t: Date.now() });
      } catch (e) {
        /* ignora (ex.: canal fechado por outra instância em pleno destroy) */
      }
    }
    announce();
    var heartbeat = ch ? setInterval(announce, 15000) : null;
    // Conta a própria aba (+1, nunca chega pela mensagem — BroadcastChannel
    // não entrega de volta a quem postou) mais toda instância vista há
    // menos de PRESENCE_TTL_MS.
    function getCount() {
      var now = Date.now();
      var count = 1;
      for (var k in seen) {
        if (now - seen[k] < PRESENCE_TTL_MS) count++;
      }
      return count;
    }
    function destroy() {
      clearInterval(heartbeat);
      if (ch) ch.removeEventListener("message", onMessage);
    }
    return { getCount: getCount, destroy: destroy };
  }



  // ---- #conquistas: sistema simples de "achievements", persistidos em
  // localStorage sob o MESMO prefixo/convenção que STORAGE_KEY/MUTE_KEY
  // já usam em mascot.js ("page-mascot:<algo>:" + storageKey). Lista
  // implementada (documentada também no README):
  //   - "thrown10": arremessou o bichinho (física de arremesso de
  //     verdade, ver startThrow em mascot.js) 10 vezes.
  //   - "poked50": cutucou o bichinho 50 vezes.
  //   - "wake5": o bichinho dormiu (soneca por inatividade) e foi
  //     acordado 5 vezes.
  // "check" recebe o objeto "stats" compartilhado da instância (o mesmo
  // que getStats() expõe) e decide se a conquista já foi alcançada —
  // nenhum contador próprio e paralelo, só lê o que o resto do código já
  // mantém. Ao desbloquear uma pela primeira vez (localmente OU avisada
  // por outra aba via tab-sync.js), mostra um popup discreto (variação
  // visual do balão de fala, mas acima dele, pra não competir) com o
  // nome da conquista. ----
  var ACHIEVEMENTS = [
    {
      id: "thrown10",
      check: function (stats) {
        return stats.throws >= 10;
      },
      name: { pt: "Arremessador", en: "Thrower", es: "Lanzador" },
    },
    {
      id: "poked50",
      check: function (stats) {
        return stats.pokes >= 50;
      },
      name: { pt: "Cutucador Profissional", en: "Professional Poker", es: "Molestador Profesional" },
    },
    {
      id: "wake5",
      check: function (stats) {
        return stats.wakes >= 5;
      },
      name: { pt: "Sono Interrompido", en: "Interrupted Nap", es: "Siesta Interrumpida" },
    },
  ];

  function createAchievements(deps) {
    var mascot = deps.mascot;
    var stats = deps.stats;
    var lang = deps.lang;
    var storageKeySuffix = deps.storageKeySuffix;

    var STORAGE_KEY = "page-mascot:achievements:" + storageKeySuffix;
    var unlocked = loadUnlocked();

    function loadUnlocked() {
      try {
        if (window.localStorage) {
          var raw = localStorage.getItem(STORAGE_KEY);
          if (raw) return JSON.parse(raw) || {};
        }
      } catch (e) {
        /* localStorage indisponível ou JSON inválido — segue sem persistir */
      }
      return {};
    }
    function saveUnlocked() {
      try {
        if (window.localStorage) localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocked));
      } catch (e) {
        /* ignora */
      }
    }
    function findAchievement(id) {
      for (var i = 0; i < ACHIEVEMENTS.length; i++) {
        if (ACHIEVEMENTS[i].id === id) return ACHIEVEMENTS[i];
      }
      return null;
    }
    function nameFor(ach) {
      return ach.name[lang] || ach.name.pt;
    }
    var popupTimer = null;
    function showPopup(ach) {
      var el = mascot.querySelector(".pm-achievement");
      if (!el) {
        el = document.createElement("div");
        el.className = "pm-achievement";
        mascot.appendChild(el);
      }
      clearTimeout(popupTimer);
      el.textContent = "\uD83C\uDFC6 " + nameFor(ach);
      // Força reflow antes de religar a classe, pra reiniciar a
      // transição mesmo se uma segunda conquista chegar enquanto a
      // primeira ainda estava visível.
      el.classList.remove("pm-visible");
      void el.offsetWidth;
      el.classList.add("pm-visible");
      popupTimer = setTimeout(function () {
        el.classList.remove("pm-visible");
      }, 2600);
    }
    // fromRemote: true quando a conquista chegou via BroadcastChannel de
    // outra aba (nesse caso não propaga de volta via broadcastAchievement
    // — sem isso, duas abas ficariam ecoando a mesma notificação pra
    // sempre). Em ambos os casos, só desbloqueia/mostra o popup se ainda
    // não estava desbloqueada — é essa checagem (unlocked[id]) que evita
    // duplicar o popup quando as duas abas alcançam a conquista quase ao
    // mesmo tempo.
    function unlock(id, fromRemote) {
      if (unlocked[id]) return;
      unlocked[id] = true;
      saveUnlocked();
      if (!fromRemote) broadcastAchievement(storageKeySuffix, id);
      var ach = findAchievement(id);
      if (ach) showPopup(ach);
    }
    function checkAll() {
      for (var i = 0; i < ACHIEVEMENTS.length; i++) {
        var ach = ACHIEVEMENTS[i];
        if (!unlocked[ach.id] && ach.check(stats)) unlock(ach.id, false);
      }
    }
    var unsubscribeRemote = onAchievementBroadcast(storageKeySuffix, function (id) {
      unlock(id, true);
    });

    function destroy() {
      clearTimeout(popupTimer);
      unsubscribeRemote();
    }

    return { checkAll: checkAll, destroy: destroy };
  }


  // ---- #afeto: contador de "afeto/amizade", persistido em localStorage
  // sob a MESMA convenção de chave que achievements.js já usa
  // ("page-mascot:<algo>:" + storageKey) — ver achievements.js. Sobe aos
  // poucos com interações positivas (nunca com cutucada que irrita) e
  // desbloqueia patamares com frases exclusivas no balão. Critério exato
  // de pontuação (documentado também no README):
  //   +1  cutucada que NÃO irrita (clique rápido comum, sem a sequência
  //       de cliques que deixa "de saco cheio" — ver mood.js)
  //   +2  carinho (clicar e SEGURAR sem arrastar, em vez de clicar rápido
  //       — ver input.js)
  //   +3  "toca aqui"/high-five (cutucar logo depois de uma comemoração
  //       — ver getLastCelebrationAt em mascot.js), em vez da cutucada
  //       comum de +1 (as duas não se somam, é uma ou outra)
  //   +5  ficar emergido/acordado sem parar por tempo demais (mesmo
  //       limiar AWAKE_VARIATION_MS — 4min — que já dispara a variação
  //       rítmica "craqueado" da trilha, ver mascot.js) — no máximo uma
  //       vez por "sessão" (reinicia a cada emerge()/hide(), igual
  //       awakeVariationTimer já faz)
  // Patamares (nomeados, com frases exclusivas por patamar em
  // affectionPoke1/2/3 no i18n — ver pickPokePhrase):
  //   0-14   (sem nome — "estranhos")
  //   15-39  "conhecidos"
  //   40-79  "amigos"
  //   80+    "melhores amigos" — ao alcançar pela primeira vez, pergunta
  //          (balão com sim/não, ver bubble.choice) se ele deve "ficar
  //          por mais tempo da próxima vez"; "sim" reduz a frequência/
  //          chance da volta voluntária pra casa (ver isStayLonger() e
  //          scheduleHomesickCheck em mascot.js) — um ajuste de
  //          comportamento interno de verdade, não só uma frase diferente.
  var AFFECTION_TIERS = [
    { id: 1, min: 15, name: { pt: "conhecidos", en: "acquaintances", es: "conocidos" } },
    { id: 2, min: 40, name: { pt: "amigos", en: "friends", es: "amigos" } },
    { id: 3, min: 80, name: { pt: "melhores amigos", en: "best friends", es: "mejores amigos" } },
  ];
  function tierForScore(score) {
    var tier = 0;
    for (var i = 0; i < AFFECTION_TIERS.length; i++) {
      if (score >= AFFECTION_TIERS[i].min) tier = AFFECTION_TIERS[i].id;
    }
    return tier;
  }

  function createAffection(deps) {
    var lang = deps.lang;
    var dict = deps.dict;
    var storageKeySuffix = deps.storageKeySuffix;
    var bubble = deps.bubble;
    var randomFrom = deps.randomFrom;

    var STORAGE_KEY = "page-mascot:affection:" + storageKeySuffix;

    function t(key) {
      return dict[key];
    }

    function loadState() {
      try {
        if (window.localStorage) {
          var raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed.score === "number") {
              return { score: parsed.score, stayLonger: !!parsed.stayLonger, askedStayLonger: !!parsed.askedStayLonger };
            }
          }
        }
      } catch (e) {
        /* localStorage indisponível ou JSON inválido — começa do zero */
      }
      return { score: 0, stayLonger: false, askedStayLonger: false };
    }
    function save() {
      try {
        if (window.localStorage) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        /* ignora */
      }
    }

    var state = loadState();
    var tier = tierForScore(state.score);

    function tierName(id) {
      var def = AFFECTION_TIERS[id - 1];
      return def.name[lang] || def.name.pt;
    }

    function askStayLonger() {
      bubble.choice(t("stayLongerQuestion"), t("stayLongerYes"), t("stayLongerNo"), function (yes) {
        state.stayLonger = !!yes;
        save();
        bubble.queue(yes ? t("stayLongerOkYes") : t("stayLongerOkNo"), 2000);
      });
    }

    // Atraso antes de anunciar o patamar novo — add() é chamado pelo
    // MESMO clique/solta que já mostra sua própria reação imediata (ex.:
    // a frase de cutucada em input.js, via bubble.show(), que NÃO passa
    // pela fila — ver bubble.js). Sem esperar, a fala do patamar seria
    // enfileirada e exibida ANTES dessa reação imediata chegar a mudar o
    // balão por fora da fila, e a troca seguinte apagaria o anúncio sem
    // ele nunca ter sido visto. Esperar mais que a duração típica dessas
    // reações imediatas (1800-2000ms) deixa o anúncio aparecer só depois
    // que elas já sumiram sozinhas, como uma fala seguinte normal.
    var TIER_ANNOUNCE_DELAY_MS = 1900;
    // ---- guardados pra destroy() poder cancelá-los — sem isso, destruir
    // a instância nos 1.9-4.5s depois de bater um patamar (bem provável,
    // já que o patamar de +5 por "ficar acordado" costuma coincidir com
    // esse mesmo instante) deixava esses callbacks disparando depois,
    // chamando bubble.queue()/choice() numa instância já morta. ----
    var tierTimers = [];
    function announceTier(newTier) {
      tierTimers.push(
        setTimeout(function () {
          bubble.queue(t("affectionTierUp").replace("{tier}", tierName(newTier)), 2400);
        }, TIER_ANNOUNCE_DELAY_MS)
      );
      if (newTier === 3 && !state.askedStayLonger) {
        state.askedStayLonger = true;
        save();
        // Depois do atraso acima MAIS o tempo da própria fala do
        // patamar — o diálogo (bubble.choice) não entra na fila (ver
        // bubble.js), por isso o atraso manual aqui também.
        tierTimers.push(setTimeout(askStayLonger, TIER_ANNOUNCE_DELAY_MS + 2600));
      }
    }

    function add(amount) {
      if (!amount) return;
      state.score += amount;
      var newTier = tierForScore(state.score);
      save();
      if (newTier > tier) {
        tier = newTier;
        announceTier(tier);
      }
    }

    // Às vezes, numa cutucada comum que não irritou, troca a frase padrão
    // por uma exclusiva do patamar atual — é assim que os patamares
    // "desbloqueiam frases/reações exclusivas" na prática (ver input.js).
    function pickPokePhrase(fallback) {
      if (tier > 0 && Math.random() < 0.5) {
        var arr = dict["affectionPoke" + tier];
        if (arr && arr.length) return randomFrom(arr);
      }
      return fallback;
    }

    function getScore() {
      return state.score;
    }
    function getTier() {
      return tier;
    }
    function isStayLonger() {
      return state.stayLonger;
    }

    function destroy() {
      tierTimers.forEach(clearTimeout);
      tierTimers.length = 0;
    }

    return {
      add: add,
      getScore: getScore,
      getTier: getTier,
      isStayLonger: isStayLonger,
      pickPokePhrase: pickPokePhrase,
      destroy: destroy,
    };
  }


  // ---- #easter-egg-nome: digitar o nome configurável (options.name) em
  // qualquer lugar da página faz ele acenar. Mesma ideia arquitetural do
  // Konami Code (konami.js) — um listener de "keydown" em document — mas
  // aqui o "buffer circular dos últimos N caracteres" é literal (N = o
  // tamanho do próprio nome): a cada tecla de verdade (e.key com 1
  // caractere, mesma checagem que o Konami já usa pra ignorar Shift,
  // Enter etc.), acrescenta ao fim e, se passou do tamanho do nome,
  // descarta o(s) mais antigo(s) — então o buffer sempre contém só os
  // últimos N caracteres digitados, prontos pra comparar com o nome
  // inteiro a cada tecla. Diferente do Konami (que é global, um único
  // listener pra toda a página, já que a sequência é fixa), este é por
  // INSTÂNCIA: cada mascote pode ter um `name` diferente, então cada um
  // precisa do seu próprio buffer. Sem options.name, a feature nem é
  // ativada (ver guarda abaixo) — zero custo extra nesse caso. ----
  function createNameEasterEgg(deps) {
    var name = deps.name;
    var onMatch = deps.onMatch;

    if (typeof name !== "string" || !name.trim()) {
      return { destroy: function () {} };
    }
    var target = name.toLowerCase();
    var buffer = "";

    function onKeydown(e) {
      var key = e.key;
      if (typeof key !== "string" || key.length !== 1) return;
      buffer += key.toLowerCase();
      if (buffer.length > target.length) buffer = buffer.slice(buffer.length - target.length);
      if (buffer === target) {
        buffer = "";
        onMatch();
      }
    }
    document.addEventListener("keydown", onKeydown);

    function destroy() {
      document.removeEventListener("keydown", onKeydown);
    }

    return { destroy: destroy };
  }



  // ---- funções puras de física/matemática, extraídas pra fora do
  // closure de createMascot só pra ficarem testáveis isoladamente (ver
  // test/) — continuam sendo usadas exatamente como antes por todo o
  // resto deste arquivo, via escopo de módulo. ----
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function shadeColor(hex, amt) {
    if (typeof hex !== "string") return hex;
    var c = hex.replace("#", "");
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    if (!/^[0-9a-fA-F]{6}$/.test(c)) return hex;
    var num = parseInt(c, 16);
    var r = clamp((num >> 16) + amt, 0, 255);
    var g = clamp(((num >> 8) & 0xff) + amt, 0, 255);
    var b = clamp((num & 0xff) + amt, 0, 255);
    return "#" + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1);
  }
  // #bouncyJump: pulo pelo ar comum (um arco único e suave) vs. quique
  // de bola (3 saltos de altura decrescente) — usado por species com
  // bouncyJump:true (hoje só circle), pra lacunas grandes demais pra
  // rolar (ver canRollAcross em species-movement.js). Também extraída
  // pra fora do closure (recebe tudo que antes lia de fora como
  // parâmetros) só pra ficar testável isoladamente.
  function jumpArcHeight(tt, ctx) {
    var jumpSmooth = ctx.jumpSmooth;
    var species = ctx.species;
    var speciesDef = ctx.speciesDef;
    var size = ctx.size;
    var amp0 = jumpSmooth ? 12 : 46;
    // Espécies que flutuam livre (ghost/ufo) nunca fazem um arco de
    // verdade — mesmo nos poucos caminhos que ainda usam STATE.JUMPING
    // de verdade (ir pra casa, soltar depois de arrastado, recuperação
    // de scroll), elas só balançam suavemente pra cima e pra baixo, como
    // se estivessem flutuando o percurso inteiro.
    if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return Math.sin(tt * Math.PI * 4) * size * 0.08;
    // hoppyJump: 3 pulinhos de altura IGUAL (não decrescente) ao longo
    // do mesmo voo — diferente do bouncyJump do circle, que simula uma
    // bola perdendo força a cada quique.
    if (speciesDef.hoppyJump) {
      var hopCount = 3;
      var hopIdx = Math.min(hopCount - 1, Math.floor(tt * hopCount));
      var hopT = tt * hopCount - hopIdx;
      return (jumpSmooth ? 10 : 30) * Math.sin(hopT * Math.PI);
    }
    if (!speciesDef.bouncyJump) return amp0 * Math.sin(tt * Math.PI);
    var bounceCount = 3;
    var segIdx = Math.min(bounceCount - 1, Math.floor(tt * bounceCount));
    var segT = tt * bounceCount - segIdx;
    var amp = amp0 * Math.pow(0.5, segIdx);
    return amp * Math.sin(segT * Math.PI);
  }

  function createMascot(triggers, opts) {
      // ---- #acessibilidade: só checado uma vez, aqui na criação — se o
      // usuário ligar "reduzir movimento" no SO DEPOIS que a instância já
      // existe, ela continuaria andando normalmente (só desliga ANTES de
      // existir qualquer listener/timer). reducedMotionMql ouve essa
      // mudança ao vivo: assim que a preferência vira "reduce" em pleno
      // uso, a instância se destrói por completo (mesmo resultado final
      // de nunca ter sido criada) — não tenta recriar a instância se a
      // preferência for desligada de novo depois, pelo mesmo motivo que
      // o README documenta isso como "desliga o recurso inteiro": uma vez
      // desligado, fica desligado até a página recarregar. ----
      var reducedMotionMql = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
      if (reducedMotionMql && reducedMotionMql.matches) {
        return {
          emerge: function () {},
          hide: function () {},
          destroy: function () {},
          getStats: function () {
            return { pokes: 0, drags: 0, emerges: 0, throws: 0, wakes: 0, lies: 0 };
          },
          getAffection: function () {
            return { score: 0, tier: 0 };
          },
          setMuted: function () {
            return true;
          },
          isMuted: function () {
            return true;
          },
          setVolume: function () {
            return 0;
          },
          getVolume: function () {
            return 0;
          },
          say: function () {},
          react: function () {},
          getMood: function () {
            return "hidden";
          },
          setSize: function () {},
          getPosition: function () {
            return { x: 0, y: 0 };
          },
          moveTo: function () {},
          startTour: function () {},
        };
      }

      var size = opts.size || 44;
      var color = opts.color || "#f15b45";
      var eyeColor = opts.eyeColor;
      var bubbleBg = opts.bubbleBg;
      var bubbleFg = opts.bubbleFg;
      var landingSelectors = opts.landingSelectors || "a, button, [data-pm-landing]";
      var species = SPECIES.hasOwnProperty(opts.species) ? opts.species : "classic";
      var speciesDef = SPECIES[species];
      var SOUND = speciesDef.sound;
      // musicNotes só existe quando alguém sobrescreve a melodia pela API
      // pública — nesse caso ignora a composição (lead+baixo) própria da
      // espécie e toca só essa lista plana, num passo fixo (ver
      // scheduleMusic mais abaixo).
      var musicNotes = opts.musicNotes || null;
      var lang = I18N[opts.lang] ? opts.lang : "pt";
      var dict = I18N[lang];
      var goodbyeMessage = opts.goodbyeMessage || dict.goodbye;
      var pokePhrases = opts.pokePhrases || dict.poke;
      var dragPhrases = opts.dragPhrases || dict.drag;
      var strongPokePhrase = pokePhrases[pokePhrases.length - 1];
      var playful = opts.playful !== false;
      var debugEnabled = !!opts.debug;
      var rememberSeen = opts.rememberSeen !== false;
      var storageKeySuffix = opts.storageKey || "default";
      var shy = !!opts.shy;
      var scrollMode = opts.scrollMode === "float" ? "float" : "snap";
      var attentionAlert = opts.attentionAlert !== false;
      var maxInstances = opts.maxInstances || 24;
      // ---- hook de integração: avisa ANTES de destroy() começar a
      // desmontar qualquer coisa, pra quem integra salvar estado (ex.
      // posição atual via getPosition()) antes da instância sumir ----
      var onBeforeDestroy = typeof opts.onBeforeDestroy === "function" ? opts.onBeforeDestroy : null;
      // ---- #acessibilidade: diferente de prefers-reduced-motion (que já
      // desliga o recurso inteiro, ver topo desta função), esta opção é
      // cirúrgica — desliga só os efeitos "estroboscópicos" (troca rápida
      // de opacidade/cor, tipo o glitch do robot e o pisca-pisca de
      // atenção da aba), mantendo o resto do movimento normal (andar,
      // pular etc.) intacto. ----
      var reducedFlash = !!opts.reducedFlash;
      // ---- #tour: modo "tour guiado" — ver tour.js pro formato exato
      // e a justificativa da escolha (array de { selector, message },
      // em vez de um atributo data-pm-tour-step no HTML). ----
      var tourSteps = Array.isArray(opts.tour) ? opts.tour : [];
      // ---- #linha-de-mira: options.dragGuide — booleana, padrão false
      // (desligada), só desenha a linha pontilhada enquanto
      // state===DRAGGING quem ligar explicitamente (ver input.js). ----
      var dragGuide = !!opts.dragGuide;
      // ---- #easter-egg-nome: nome configurável só pra essa instância —
      // ver features/name-easter-egg.js. Sem opts.name, fica desligado. ----
      var mascotName = typeof opts.name === "string" ? opts.name : null;
      // ---- #física-de-arremesso: multiplicador de intensidade da física
      // de arremesso (gravidade e sensibilidade do flick pra ativá-la —
      // ver THROW_GRAVITY/THROW_MIN_SPEED mais abaixo/em input.js).
      // Padrão 1 (comportamento de sempre); valor inválido é ignorado
      // (cai no padrão); clampado a uma faixa razoável pra nunca virar
      // física quebrada (gravidade zero/infinita, ou impossível de
      // arremessar) nem num valor extremo digitado por engano. ----
      var throwIntensity =
        typeof opts.throwIntensity === "number" && !isNaN(opts.throwIntensity) ? clamp(opts.throwIntensity, 0.25, 3) : 1;

      // ---- âncora(s): o(s) elemento(s) marcado(s) como gatilho ----
      var NATIVE_INTERACTIVE_TAGS = { A: 1, BUTTON: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1 };
      var anchors = triggers.map(function (el) {
        var wrapperEl = wrapAnchor(el);
        var originalCursor = el.style.cursor;
        el.style.cursor = "pointer";
        // ---- #acessibilidade: o README documenta qualquer elemento como
        // gatilho válido (ex. <img>/<div>) — sem isso, só elementos já
        // nativamente interativos (<a href>/<button>/...) seriam
        // alcançáveis por teclado; o resto só reagia a clique de
        // mouse/touch. <a>/<button>/<input>/<select>/<textarea>, e
        // qualquer elemento que já tenha tabindex/role próprio (decisão
        // do integrador), ficam como estão; os demais ganham
        // tabindex="0" + role="button" (desfeito em destroy()) pra virar
        // focável, e o keydown logo abaixo trata Enter/Espaço. ----
        var isNativeInteractive =
          NATIVE_INTERACTIVE_TAGS.hasOwnProperty(el.tagName) || el.hasAttribute("tabindex") || el.hasAttribute("role");
        var addedTabIndex = false;
        var addedRole = false;
        if (!isNativeInteractive) {
          el.setAttribute("tabindex", "0");
          el.setAttribute("role", "button");
          addedTabIndex = true;
          addedRole = true;
        }
        return {
          triggerEl: el,
          wrapper: wrapperEl,
          originalCursor: originalCursor,
          addedTabIndex: addedTabIndex,
          addedRole: addedRole,
        };
      });
      function activeAnchor() {
        for (var i = 0; i < anchors.length; i++) {
          if (elVisible(anchors[i].triggerEl)) return anchors[i];
        }
        return anchors[0];
      }
      function isOwnElement(elC) {
        for (var i = 0; i < anchors.length; i++) {
          if (elC === anchors[i].triggerEl || anchors[i].wrapper.contains(elC)) return true;
        }
        return false;
      }

      var mascot = document.createElement("div");
      mascot.className = "pm-mascot pm-hidden pm-species-" + species;
      mascot.setAttribute("aria-hidden", "true");
      // ---- #acessibilidade: sem aria-live, um leitor de tela nunca
      // percebe as mudanças de aria-label que updateAria()/say() fazem
      // depois (o elemento não é focável, então nada o levaria a reler o
      // label sozinho). role="status" + aria-live="polite" fazem o
      // próprio navegador anunciar cada mudança, sem interromper o que o
      // usuário estiver fazendo (equivalente a "assertive" seria
      // agressivo demais pra um elemento puramente decorativo). ----
      mascot.setAttribute("role", "status");
      mascot.setAttribute("aria-live", "polite");
      mascot.style.setProperty("--pm-size", size + "px");
      // ---- #carnaval/#natal/#tesouro: acessórios extras além de
      // ".pm-costume" (hat genérico já existente) — a máscara de Carnaval
      // e o laço+sino de Natal são SVG inline em pixel art (não divs com
      // CSS gradient/clip-path como o chapéu, porque uma máscara com
      // buracos de olho e um sino com badalo pedem mais detalhe que um
      // clip-path simples dá de forma legível); ".pm-treasure" segue o
      // mesmo padrão div+pseudo-elemento do chapéu (ver CSS), só que como
      // acessório independente da fantasia sazonal. ----
      mascot.innerHTML =
        '<div class="pm-bubble"></div>' +
        '<div class="pm-costume"><i class="pm-costume-trim"></i></div>' +
        '<div class="pm-treasure"><i class="pm-treasure-trim"></i></div>' +
        '<svg class="pm-carnival-mask" viewBox="0 0 98 42">' +
        '<rect class="pm-mask-gold" x="14" y="0" width="14" height="14"/>' +
        '<rect class="pm-mask-gold" x="70" y="0" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="0" y="14" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="14" y="14" width="14" height="14"/>' +
        '<rect class="pm-mask-gold" x="42" y="14" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="70" y="14" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="84" y="14" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="14" y="28" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="28" y="28" width="14" height="14"/>' +
        '<rect class="pm-mask-gold" x="42" y="28" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="56" y="28" width="14" height="14"/>' +
        '<rect class="pm-mask-purple" x="70" y="28" width="14" height="14"/>' +
        "</svg>" +
        '<svg class="pm-christmas-bow" viewBox="0 0 40 30">' +
        '<rect class="pm-bow-red" x="15" y="0" width="10" height="5"/>' +
        '<rect class="pm-bow-red" x="10" y="5" width="20" height="5"/>' +
        '<rect class="pm-bow-red" x="5" y="10" width="10" height="5"/>' +
        '<rect class="pm-bow-red" x="25" y="10" width="10" height="5"/>' +
        '<rect class="pm-bow-red" x="5" y="15" width="10" height="5"/>' +
        '<rect class="pm-bow-red" x="25" y="15" width="10" height="5"/>' +
        '<rect class="pm-bow-red" x="10" y="20" width="20" height="5"/>' +
        '<rect class="pm-bow-red" x="15" y="25" width="10" height="5"/>' +
        '<rect class="pm-bow-knot" x="15" y="10" width="10" height="10"/>' +
        "</svg>" +
        '<svg class="pm-christmas-bell" viewBox="0 0 30 40">' +
        '<rect class="pm-bell-gold" x="10" y="0" width="10" height="5"/>' +
        '<rect class="pm-bell-gold" x="10" y="5" width="10" height="5"/>' +
        '<rect class="pm-bell-gold" x="5" y="10" width="20" height="5"/>' +
        '<rect class="pm-bell-gold" x="0" y="15" width="30" height="5"/>' +
        '<rect class="pm-bell-gold" x="0" y="20" width="30" height="5"/>' +
        '<rect class="pm-bell-gold" x="0" y="25" width="30" height="5"/>' +
        '<rect class="pm-bell-gold" x="5" y="30" width="20" height="5"/>' +
        '<rect class="pm-bell-clapper" x="12" y="35" width="6" height="5"/>' +
        "</svg>" +
        speciesDef.svg;
      mascot.style.setProperty("--pm-color", color);
      // Tom secundário (pernas/sapato), derivado da cor principal — só pra
      // não ficar tudo de uma cor lisa só. Se "color" não for um hex (ex.
      // nome de cor CSS, rgb()), shadeColor devolve a própria cor sem
      // quebrar nada, só sem o efeito.
      mascot.style.setProperty("--pm-color-2", shadeColor(color, -28));
      if (eyeColor) mascot.style.setProperty("--pm-eye-color", eyeColor);
      if (bubbleBg) mascot.style.setProperty("--pm-bubble-bg", bubbleBg);
      if (bubbleFg) mascot.style.setProperty("--pm-bubble-fg", bubbleFg);
      anchors[0].wrapper.appendChild(mascot);

      var bubbleEl = mascot.querySelector(".pm-bubble");
      var mascotSvg = mascot.querySelector(".pm-svg");
      // Toda espécie tem 1 só ".pm-eyes" (hoje nenhuma tem mais de 1
      // cabeça). setEyesTransform/setEyesTransition aplicam em todos de
      // uma vez — se alguma espécie futura tiver 2+ cabeças, cada uma com
      // seu próprio ".pm-eyes", olhar pro cursor/piscar/espiar/dançar já
      // continuariam idênticos entre elas sem nenhuma mudança aqui; só
      // idleLookStep() trata esse caso diferente, pra cada cabeça vagar
      // sozinha quando ninguém mexe o mouse (ver lá).
      var eyesGroups = mascot.querySelectorAll(".pm-eyes");
      function setEyesTransform(tr) {
        for (var i = 0; i < eyesGroups.length; i++) eyesGroups[i].style.transform = tr;
      }
      function setEyesTransition(tr) {
        for (var i = 0; i < eyesGroups.length; i++) eyesGroups[i].style.transition = tr;
      }
      var speciesTorso = mascot.querySelector(".pm-torso");
      var circleSpinEl = mascot.querySelector(".pm-circle-spin");
      // ---- #chapeu-acompanha-giro: chapéu/máscara de Carnaval/laço e
      // sino de Natal/coroa do tesouro são DIVs/SVGs FORA do ".pm-svg"
      // (ver comentário de ".pm-costume" no CSS) — giram em torno do
      // centro do CORPO, não do próprio, em svgSpinSet mais abaixo.
      var headAccessoryEls = mascot.querySelectorAll(
        ".pm-costume, .pm-carnival-mask, .pm-christmas-bow, .pm-christmas-bell, .pm-treasure"
      );
      var dinoTailEl = mascot.querySelector(".pm-tail");
      var slimeBodyEl = mascot.querySelector(".pm-slime-body");
      var cactoBodyEl = mascot.querySelector(".pm-cacto-body");

      // ---- #12: fantasia sazonal, aniversário, tema escuro/coruja
      // noturna: isolados em appearance.js ----
      var appearance = createAppearance({ mascot: mascot, opts: opts });
      var isBirthdayToday = appearance.isBirthdayToday;
      var applyAmbientAccessories = appearance.applyAmbientAccessories;

      var STATE = {
        HIDDEN: "hidden",
        PEEKING: "peeking",
        LAUNCHING: "launching",
        WALKING: "walking",
        JUMPING: "jumping",
        FALLING: "falling",
        DRAGGING: "dragging",
        RETURNING: "returning",
        THROWN: "thrown",
      };
      var state = STATE.HIDDEN;
      // Getter/setter só pra quem mora em outro módulo (ver input.js):
      // o resto do arquivo continua lendo/escrevendo "state" direto,
      // como sempre — mudar isso tudo pra função só pra manter uma
      // única convenção não trazia benefício nenhum, só risco.
      function getState() {
        return state;
      }
      function setState(v) {
        state = v;
      }
      var resting = false;
      // Getter/setter só pra quem mora em outro módulo (ver idle.js): o
      // resto do arquivo continua lendo/escrevendo "resting" direto.
      function isResting() {
        return resting;
      }
      function setResting(v) {
        resting = v;
      }
      var mirrorActive = false;
      function getMirrorActive() {
        return mirrorActive;
      }
      function setMirrorActive(v) {
        mirrorActive = v;
      }

      // Distância, na altura da própria caixa do bichinho, do topo até a
      // linha dos pés no desenho — usada pra alinhar os pés com a borda
      // que ele está "pisando". Escala com o tamanho configurado e com a
      // proporção de cada espécie (feetRatio — ver registro SPECIES).
      var FEET_OFFSET = speciesDef.feetRatio * size;
      function getFeetOffset() {
        return FEET_OFFSET;
      }
      // Quanto maior o bichinho, mais pesada a passada — sem isso, um
      // tamanho grande (opts.size) deslizava rápido demais pro próprio
      // peso visual do corpo.
      var SPEED = 105 / Math.max(1, Math.sqrt(size / 44));
      var JUMP_SPEED = 420; // px/s equivalente, pro pulo entre elementos

      var pos = { x: 0, y: 0 };
      var target = { x: 0, y: 0 };
      function getTarget() {
        return target;
      }
      function setTarget(v) {
        target = v;
      }
      var edge = { y: 0, minX: 0, maxX: 0 };
      function getEdge() {
        return edge;
      }
      function setEdge(v) {
        edge = v;
      }
      var patrolCount = 0;
      var patrolLimit = 2;
      var lastHiddenAt = 0;
      function getLastHiddenAt() {
        return lastHiddenAt;
      }
      function setLastHiddenAt(v) {
        lastHiddenAt = v;
      }
      var lastMouseMove = 0;
      function touchMouseActivity() {
        lastMouseMove = performance.now();
      }
      function getLastMouseMove() {
        return lastMouseMove;
      }
      // Lidas fora de idle.js também (fugir do cursor, modo "arisco",
      // mira do magnetic) — por isso ficam aqui, não dentro do módulo.
      var lastMouseX = 0;
      var lastMouseY = 0;
      function setMouseXY(x, y) {
        lastMouseX = x;
        lastMouseY = y;
      }
      function getMouseXY() {
        return { x: lastMouseX, y: lastMouseY };
      }
      // ---- #8: "lies" conta quantas mentirinhas inofensivas ele já
      // contou nesta instância (ver cheekyLieTimer mais abaixo) ----
      var stats = { pokes: 0, drags: 0, emerges: 0, throws: 0, wakes: 0, lies: 0 };

      // ---- vários setTimeout "cosméticos" de vida curta (ex.: tirar uma
      // classe de volta alguns ms/s depois) espalhados pelo arquivo não
      // tinham variável própria, fugindo do padrão do resto do arquivo
      // (toda a família "*Timer" é guardada e limpa em destroy()).
      // Inofensivo hoje (o nó já estaria fora do DOM), mas inconsistente
      // — cosmeticTimers/trackCosmetic() cobre todos eles com uma linha
      // só, em vez de dar variável própria a cada um. ----
      var cosmeticTimers = [];
      function trackCosmetic(id) {
        cosmeticTimers.push(id);
        return id;
      }
      var patrolTimer = null;
      function getPatrolTimer() {
        return patrolTimer;
      }
      function setPatrolTimer(v) {
        patrolTimer = v;
      }
      function stopPatrol() {
        clearTimeout(patrolTimer);
      }
      var footstepTimer = null;
      var danceTimer = null;
      // ---- #item3-áudio: depois de ~4min acordado/visível sem parar, a
      // trilha ganha uma leve variação rítmica ("craqueado"/relaxado de
      // tanto tempo acordado) — ver AWAKE_VARIATION_MS logo abaixo, e
      // audio.setLongSession() em audio.js. Reiniciado a cada emerge(),
      // zerado em finishReturn()/destroy() (mesmo padrão de limpeza dos
      // outros timers deste arquivo). ----
      var awakeVariationTimer = null;

      // ---- estado das novas reações de comportamento (lista de 50 ideias) ----
      var standingEl = null; // elemento em que ele está pisando agora, se algum
      function setStandingEl(v) {
        standingEl = v;
      }
      var lastLandingEl = null; // último elemento escolhido, pra não repetir
      var visitCounts = typeof WeakMap !== "undefined" ? new WeakMap() : null;
      var lastCelebrationAt = 0;
      function getLastCelebrationAt() {
        return lastCelebrationAt;
      }
      var pressStartPos = null;
      var footprintOnLeft = false;
      var lastPeriodBucket = null;
      function getLastPeriodBucket() {
        return lastPeriodBucket;
      }
      function setLastPeriodBucket(v) {
        lastPeriodBucket = v;
      }
      var contentObserver = null;
      var removalObserver = null;
      var focusFollowCooldownUntil = 0;
      var contentCuriosityCooldownUntil = 0;
      var publicApi = null;
      var destroyed = false;
      // Instâncias além desse número só ficam disponíveis (clicável,
      // espiada) mas não entram na deambulação "de enfeite" (aceno,
      // espelho, volta sozinha etc.) — sem isso, uma página com dezenas de
      // gatilhos acumularia timers demais.
      var dormant = REGISTRY.length >= maxInstances;

      // ---- #26-viewport: dois motivos independentes pra "zerar timers
      // por completo" — aba em segundo plano (document.hidden) e, agora,
      // o elemento-alvo ter saído da área visível da tela atual por
      // scroll (ver IntersectionObserver em page-events.js). Dois
      // booleans simples em vez de um estado só, porque os dois motivos
      // têm ciclos de vida independentes e só devem compor por "OU" pra
      // pausar e por "NEM um nem outro" pra retomar — ver
      // pauseAllActivity/resumeAllActivityIfNeeded/updatePauseState
      // logo abaixo. ----
      var tabHidden = document.hidden;
      var offViewport = false;

      var rafId = null;
      function getRafId() {
        return rafId;
      }
      function setRafId(v) {
        rafId = v;
      }
      var lastFrame = null;
      var jumpFrom = { x: 0, y: 0 };
      var jumpStart = 0;
      function getJumpStart() {
        return jumpStart;
      }
      function setJumpStart(v) {
        jumpStart = v;
      }
      var jumpDuration = 450;
      function getJumpDuration() {
        return jumpDuration;
      }
      function setJumpDuration(v) {
        jumpDuration = v;
      }
      var jumpArriveCallback = null;
      // ---- #square-squash-pouso: distância (hypot de dx/dy, igual o
      // resto do pulo) do último startJumpTo() — usada só pro square
      // decidir, no instante do pouso, se foi uma queda "alta" o
      // bastante (lacuna grande demais pra rolar, ver canRollAcross em
      // species-movement.js) pra merecer o squash de impacto, em vez de
      // um pouso normal/baixo. ----
      var lastJumpDist = 0;
      var SQUARE_SQUASH_DIST_RATIO = 3; // pulo com dist >= size*3 conta como "queda alta"
      // ---- #26-sem-prisão-fora-da-tela: pulo/queda/retorno/arremesso
      // são exatamente as animações que levam o mascote de volta pra
      // uma posição visível (ver handleScrollCheck em page-events.js,
      // que decide pular/cair quando o scroll deixa o mascote fora da
      // tela) — pausar o quadro em andamento no meio de uma dessas (aba
      // em segundo plano, ou o próprio mascote cruzando a borda da área
      // visível ENQUANTO ainda está voando pra algum lugar) o deixava
      // congelado a meio caminho, sem nenhum rAF rodando. Sem o
      // IntersectionObserver notar de novo uma mudança de interseção
      // bem naquele ponto exato (o que podia nunca acontecer, se o
      // usuário continuasse rolando pra longe dali), ele ficava preso
      // ali pra sempre. Por isso pauseAllActivity() abaixo NUNCA cancela
      // o quadro dessas quatro animações — elas sempre terminam de
      // verdade, não importa a visibilidade da aba/viewport nesse meio
      // tempo — e jumpFlightKeptAlive avisa resumeLoopIfNeeded() que não
      // há nada pra retomar nesse caso (o loop nunca parou).
      var jumpFlightKeptAlive = false;

      function randomFrom(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
      }
      function clampX(x) {
        return clamp(x, 10, window.innerWidth - 10 - size);
      }
      function isNearMascot(el, maxDist) {
        if (!el || !el.getBoundingClientRect) return false;
        var r = el.getBoundingClientRect();
        var mr = mascot.getBoundingClientRect();
        var d = Math.hypot(r.left + r.width / 2 - (mr.left + mr.width / 2), r.top + r.height / 2 - (mr.top + mr.height / 2));
        return d < maxDist;
      }
      // Classes que representam um estado independente da máquina de
      // estados principal (humor, fantasia) e por isso não podem ser
      // perdidas quando uma transição de estado (andar/pular/etc.) chama
      // setClasses() — do contrário, por exemplo, o "pm-annoyed" de um
      // cutucão desaparecia no mesmo instante em que o pulo de reação
      // começava, porque esse pulo também chama setClasses().
      var STICKY_CLASSES = [
        "pm-annoyed",
        "pm-mood-happy",
        "pm-mood-sad",
        "pm-mood-surprised",
        "pm-costume-party",
        "pm-costume-winter",
        "pm-costume-halloween",
        "pm-costume-valentine",
        "pm-costume-carnival",
        "pm-costume-christmas",
        // #tesouro: acessório temporário "achado" ao pousar num elemento
        // marcado com data-pm-treasure (ver checkTreasure()) — é estado
        // independente da máquina de estados principal, igual a
        // humor/fantasia acima, por isso precisa estar aqui também.
        "pm-treasure-found",
        "pm-dancing",
        "pm-theme-dark",
        "pm-night-owl",
        // #slime-splat: reação de "splat" ao ser cutucado (ver
        // slimeSplatImpact em species-movement.js). A cutucada sempre
        // encadeia um pulinho (startJumpTo) na mesma chamada, cujo
        // setClasses() reconstrói o className do zero — sem estar aqui,
        // a classe seria apagada antes de qualquer frame pintar o splat.
        "pm-splatting",
        // #bubble-squeeze: mesmo motivo do pm-splatting acima, só que
        // pro "quase estourar" do fish-in-bubble (ver bubbleSqueezeImpact
        // em species-movement.js).
        "pm-bubble-squeezing",
        // A classe da espécie é fixa pra vida toda da instância, mas
        // setClasses() reconstrói mascot.className do zero a cada
        // transição de estado — sem estar aqui, ela se perderia no
        // primeiro pulo/queda/etc. e o bichinho voltaria a ser o clássico
        // visualmente (perderia a arte e a cor secundária certas).
        "pm-species-" + species,
        // ---- #ideias-fora-da-caixa: estados ambientais/de longa duração
        // (não a máquina de estados principal) que também precisam
        // sobreviver a qualquer setClasses() no meio do caminho —
        // #9 (rancor por abuso), #14 (lanterna no escuro), #16
        // (câmuflagem), #18 (conexão lenta), #19 (bateria fraca), #25
        // (sujeira de negligência, 3 estágios) e #32 (letras grandes de
        // acessibilidade).
        "pm-sulking",
        "pm-lantern",
        "pm-camouflaged",
        "pm-laggy",
        "pm-low-battery",
        "pm-grimy-1",
        "pm-grimy-2",
        "pm-grimy-3",
        "pm-big-letters",
      ];
      function setClasses(extra) {
        var sticky = STICKY_CLASSES.filter(function (c) {
          return mascot.classList.contains(c);
        });
        mascot.className = "pm-mascot" + (extra ? " " + extra : "") + (sticky.length ? " " + sticky.join(" ") : "");
        updateAria();
      }

      // ---- #acessibilidade: aria-label dinâmico pro elemento raiz,
      // descrevendo pra leitores de tela o que ele está fazendo agora.
      // Chamada por setClasses() (acima) — o mesmo ponto único por onde
      // passa toda transição de estado visual já existente no arquivo —
      // em vez de um sistema de rastreamento de estado próprio e
      // paralelo. Escondido/espiando não tem o que anunciar (ele nem
      // está "disponível" de verdade pra quem usa leitor de tela), por
      // isso some da árvore de acessibilidade (aria-hidden) nesses dois
      // estados, igual já fazia desde a criação do elemento. ----
      function updateAria() {
        if (state === STATE.HIDDEN || state === STATE.PEEKING) {
          mascot.setAttribute("aria-hidden", "true");
          mascot.removeAttribute("aria-label");
          return;
        }
        mascot.removeAttribute("aria-hidden");
        var label;
        if (resting) label = t("ariaSleeping");
        else if (state === STATE.DRAGGING) label = t("ariaDragging");
        else if (state === STATE.LAUNCHING) label = t("ariaEmerging");
        else if (state === STATE.RETURNING) label = t("ariaReturning");
        else if (state === STATE.THROWN) label = t("ariaThrown");
        else label = t("ariaWalking"); // WALKING, JUMPING, FALLING
        mascot.setAttribute("aria-label", label);
      }

      // ---- #18: eventos customizados, pra quem quiser plugar analytics
      // ou reações próprias sem mexer no core ----
      function emit(name, detail) {
        var ev;
        try {
          ev = new CustomEvent("pagemascot:" + name, { detail: detail || {}, bubbles: true });
        } catch (e) {
          return;
        }
        activeAnchor().triggerEl.dispatchEvent(ev);
      }

      // ---- #28/#29: textos ----
      function t(key) {
        return dict[key];
      }

      // ---- #26: lembrar visitas anteriores (menos intrusivo com o tempo) ----
      var STORAGE_KEY = "page-mascot:seen:" + storageKeySuffix;
      var MUTE_KEY = "page-mascot:muted:" + storageKeySuffix;
      var hasSeenBefore = false;
      try {
        if (rememberSeen && window.localStorage) {
          hasSeenBefore = !!localStorage.getItem(STORAGE_KEY);
          localStorage.setItem(STORAGE_KEY, String(Date.now()));
        }
      } catch (e) {
        /* localStorage indisponível (modo privado etc.) — segue sem persistir */
      }
      var PEEK_INTERVAL = hasSeenBefore ? 12000 : 5000;

      // ---- #48: consciência de efemeridade — detecta se o localStorage
      // foi limpo (ex.: "Clear site data" do DevTools, ou o próprio
      // usuário apagando dados do site) ENQUANTO a aba continua aberta,
      // não só comparando com a PRÓXIMA visita (isso o hasSeenBefore
      // acima já cobre). sessionStorage sobrevive a um localStorage.
      // clear() (são APIs independentes) — guarda ali um "espero achar
      // isto comparando com este valor"; se o mesmo canário sumir ou
      // mudar no localStorage sem o sessionStorage ter sido mexido
      // junto, é sinal de que algo o apagou por baixo dele nesta mesma
      // sessão.
      var CANARY_KEY = "page-mascot:canary:" + storageKeySuffix;
      var canaryValue = null;
      var amnesiaCheckTimer = null;
      try {
        if (rememberSeen && window.localStorage && window.sessionStorage) {
          canaryValue = sessionStorage.getItem(CANARY_KEY);
          if (!canaryValue) {
            canaryValue = Date.now().toString(36) + Math.random().toString(36).slice(2);
            sessionStorage.setItem(CANARY_KEY, canaryValue);
          }
          localStorage.setItem(CANARY_KEY, canaryValue);
          amnesiaCheckTimer = setInterval(function () {
            if (state !== STATE.WALKING || resting || !canaryValue) return;
            var stillThere;
            try {
              stillThere = localStorage.getItem(CANARY_KEY);
            } catch (e) {
              return;
            }
            if (stillThere !== canaryValue) {
              setMouth("surprised");
              bubble.show(randomFrom(dict.amnesiaConfusion), 2200);
              try {
                localStorage.setItem(CANARY_KEY, canaryValue);
              } catch (e) {
                /* ignora */
              }
            }
          }, 5000);
        }
      } catch (e) {
        /* localStorage/sessionStorage indisponíveis — segue sem esse sinal */
      }

      // ---- #conquistas: contadores simples (pokes/drags/throws/wakes,
      // todos em "stats") persistidos em localStorage sob o MESMO
      // prefixo/convenção de STORAGE_KEY/MUTE_KEY acima, e sincronizados
      // entre abas da mesma origem via BroadcastChannel (ver tab-sync.js,
      // usado por dentro de achievements.js) — ver lista completa e
      // justificativa em achievements.js/README. Criado aqui, antes de
      // idle.js/input.js (que avisam checkAchievements() a cada
      // cutucada/soneca/arremesso), e destruído em destroy() mais abaixo. ----
      var achievements = createAchievements({
        mascot: mascot,
        stats: stats,
        lang: lang,
        storageKeySuffix: storageKeySuffix,
      });
      function checkAchievements() {
        achievements.checkAll();
      }

      // ---- #13: volume e mudo persistente ----
      var muted = opts.sound === false;
      if (!muted) {
        try {
          if (window.localStorage && localStorage.getItem(MUTE_KEY) === "1") muted = true;
        } catch (e) {
          /* ignora */
        }
      }
      var musicEnabled = opts.music !== false;
      var volume = typeof opts.volume === "number" ? clamp(opts.volume, 0, 1) : 1;

      // ---- #item3-áudio: quanto tempo (em ms) emergido/visível sem
      // parar até a trilha de fundo ganhar a variação rítmica sutil de
      // "craqueado de tanto tempo acordado" (ver awakeVariationTimer,
      // audio.setLongSession()). Escondê-lo e emergir de novo reinicia a
      // contagem. ----
      var AWAKE_VARIATION_MS = 4 * 60 * 1000;

      // ---- áudio: tudo sintetizado na hora (osciladores 8-bit), sem
      // nenhum arquivo de música/som de terceiros. Motor isolado em
      // audio.js; "isMuted" é injetado como função pra não duplicar o
      // estado "muted" (quem manda nele continua sendo só esta instância,
      // via a API pública setMuted/isMuted e a persistência abaixo). ----
      var audio = createAudioEngine({
        sound: SOUND,
        musicNotes: musicNotes,
        musicEnabled: musicEnabled,
        volume: volume,
        isMuted: function () {
          return muted;
        },
      });
      // ---- #15: passinhos, só enquanto andando de verdade ----
      function footstepTick() {
        if (mascot.classList.contains("pm-walking") && !resting) audio.sfxStep();
      }
      footstepTimer = setInterval(footstepTick, 300);

      function rectPage(el) {
        var r = el.getBoundingClientRect();
        return {
          left: r.left + window.scrollX,
          top: r.top + window.scrollY,
          right: r.right + window.scrollX,
          bottom: r.bottom + window.scrollY,
          width: r.width,
          height: r.height,
        };
      }

      // ---- #fixed-trigger: usa o rect do próprio triggerEl, não do
      // ".pm-anchor" que o envolve — pra um gatilho com position:fixed,
      // o wrapper (sem position própria) some do fluxo normal e fica
      // preso onde foi inserido no DOM, enquanto o triggerEl em si
      // continua refletindo a posição visual real na tela. Pro caso
      // comum (gatilho sem position especial) os dois rects são
      // idênticos, já que .pm-anchor não tem padding/borda própria. ----
      function homeSpot() {
        var r = rectPage(activeAnchor().triggerEl);
        return { x: r.left + r.width / 2 - size / 2, y: r.top - 8 };
      }

      function applyPos() {
        mascot.style.left = pos.x + "px";
        mascot.style.top = pos.y + "px";
      }
      // ---- #performance: centro do mascote em coordenadas de viewport,
      // sem nenhum mascot.getBoundingClientRect() (que force layout —
      // caro se chamado num setInterval fora de sincronia com o rAF que
      // escreve applyPos(), especialmente com várias instâncias andando
      // ao mesmo tempo). pos.x/pos.y já são coordenadas de página (ver
      // rectPage() acima, mesma convenção); size é o próprio lado do
      // elemento (sem borda/padding, ver --pm-size no CSS) — subtrair
      // scrollX/scrollY dá exatamente o que getBoundingClientRect()
      // devolveria, mas só é válido enquanto o mascote está direto sob
      // <body> com left/top em pixel (ver emerge()/hide()), que é
      // precisamente o único período em que proximity.js precisa disso. ----
      function getViewportCenter() {
        return { x: pos.x - window.scrollX + size / 2, y: pos.y - window.scrollY + size / 2 };
      }

      function faceTowards(dx) {
        if (dx < -1) mascot.classList.add("pm-facing-left");
        else if (dx > 1) mascot.classList.remove("pm-facing-left");
      }

      // ---- #giro-sem-perder-direção: queda de recuperação por scroll e
      // voo/pouso do arremesso giram o <svg> inteiro escrevendo só
      // "rotate(...)" nele — como um transform inline sempre vence a
      // classe .pm-facing-left (que só aplica scaleX(-1) via CSS), a
      // direção visual sumia enquanto o giro estivesse ativo. circle já
      // tem uma camada própria de giro (.pm-circle-spin, ver spinByDelta
      // em species-movement.js) que não briga com o flip por estar num
      // elemento FILHO de .pm-svg, não o próprio — pra ela o giro vai
      // sempre ali (e nunca mais no .pm-svg, evitando também o "salto"
      // de quando o giro acumulado do arremesso não resincronizava com
      // o círculo ao acordar); as demais espécies, sem essa camada
      // própria, incluem o flip na própria string do transform. ----
      // ---- #chapeu-acompanha-giro: enquanto o giro ficava só no
      // .pm-svg, chapéu/máscara/laço/coroa (fora dele, ver
      // headAccessoryEls acima) continuavam parados na posição de
      // "corpo em pé" — pareciam flutuar soltos num canto qualquer
      // assim que o corpo tombava de verdade (arremesso, queda de
      // recuperação por scroll). circle fica de fora (só o
      // circleSpinEl, textura FILHA do svg, gira — o contorno nunca
      // tomba, então o chapéu nem precisa acompanhar nada). A origem do
      // giro de cada acessório (o centro do CORPO, bem mais abaixo do
      // que o próprio centro dele) é medida uma única vez por giro, não
      // a cada quadro — senão força layout síncrono a cada chamada,
      // ~60x/s durante o voo. ----
      var spinAccessoryReady = false;
      function syncSpinAccessoryOrigins() {
        if (spinAccessoryReady || !headAccessoryEls.length) return;
        spinAccessoryReady = true;
        var mr = mascot.getBoundingClientRect();
        var mascotCenterY = mr.top + mr.height / 2;
        for (var i = 0; i < headAccessoryEls.length; i++) {
          var el = headAccessoryEls[i];
          var r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue; // display:none — não está em uso agora
          el.style.transformOrigin = "50% " + (mascotCenterY - r.top) + "px";
          el.setAttribute("data-pm-spinning", "1");
        }
      }
      function svgSpinSet(deg) {
        if (circleSpinEl) {
          circleSpinEl.style.transform = "rotate(" + deg + "deg)";
        } else {
          mascotSvg.style.transform =
            "scaleX(" + (mascot.classList.contains("pm-facing-left") ? -1 : 1) + ") rotate(" + deg + "deg)";
          syncSpinAccessoryOrigins();
          for (var i = 0; i < headAccessoryEls.length; i++) {
            var el = headAccessoryEls[i];
            if (el.getAttribute("data-pm-spinning") === "1") {
              el.style.transform = "translateX(-50%) scaleX(var(--pm-flip)) rotate(" + deg + "deg)";
            }
          }
        }
      }
      function svgSpinSetTransition(css) {
        (circleSpinEl || mascotSvg).style.transition = css;
        for (var i = 0; i < headAccessoryEls.length; i++) {
          if (headAccessoryEls[i].getAttribute("data-pm-spinning") === "1") headAccessoryEls[i].style.transition = css;
        }
      }
      function svgSpinClear() {
        mascotSvg.style.transition = "";
        mascotSvg.style.transform = "";
        if (circleSpinEl) {
          circleSpinEl.style.transition = "";
          circleSpinEl.style.transform = "";
        }
        spinAccessoryReady = false;
        for (var i = 0; i < headAccessoryEls.length; i++) {
          headAccessoryEls[i].style.transition = "";
          headAccessoryEls[i].style.transform = "";
          headAccessoryEls[i].style.transformOrigin = "";
          headAccessoryEls[i].removeAttribute("data-pm-spinning");
        }
      }

      // ---- balão de fala, com fila: isolado em bubble.js ----
      var bubble = createBubbleQueue({
        bubbleEl: bubbleEl,
        sfxBubble: audio.sfxBubble,
        // reducedFlash também cobre o pisca-pisca de título/favicon da
        // aba (ver requestAttention em features/attention.js): não é tão
        // "estroboscópico" quanto o glitch do robot (só acontece com a
        // aba em segundo plano), mas ainda é uma troca rápida e repetida
        // de ícone/título que pode incomodar ao voltar pra aba — por
        // isso a opção cirúrgica desliga os dois, sem precisar que quem
        // já desligou só attentionAlert (por outro motivo) mude nada.
        attentionAlert: attentionAlert && !reducedFlash,
        // ---- #acessibilidade: toda vez que ele tem algo a "dizer", o
        // aria-label do elemento raiz passa a anunciar o texto do balão
        // pra leitor de tela; ao esconder o balão (fim do autoHide ou
        // hide() explícito), volta a refletir o estado de movimento
        // atual (ver updateAria em mascot.js). ----
        onShow: function (text) {
          mascot.removeAttribute("aria-hidden");
          mascot.setAttribute("aria-label", t("ariaTalkingPrefix") + text);
        },
        onHide: function () {
          updateAria();
        },
      });

      // ---- #afeto: contador de afeto/amizade persistido em localStorage
      // (mesma convenção de chave de achievements.js), com patamares que
      // desbloqueiam frases exclusivas e, no mais alto, um mini-diálogo
      // sim/não no balão — ver affection.js pro critério de pontuação e
      // os patamares exatos. Criado logo depois do bubble (precisa dele
      // pra anunciar patamar/perguntar) e antes de input.js (que soma
      // pontos a cada cutucada/carinho/high-five). ----
      var affection = createAffection({
        lang: lang,
        dict: dict,
        storageKeySuffix: storageKeySuffix,
        bubble: bubble,
        randomFrom: randomFrom,
      });

      // ---- #11/#2: expressões (boca) e "saco cheio" de cutucada:
      // isolado em mood.js ----
      var mood = createMoodController({ mascot: mascot, audio: audio });
      var setMouth = mood.setMouth;
      var registerPoke = mood.registerPoke;

      // ---- efeitos de impacto sem estado próprio (partículas, confete,
      // tropeço, susto de clique fora dele): isolados em impact-effects.js ----
      function callWakeFromResting() {
        wakeFromResting();
      }
      var effects = createEffects({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        wakeFromResting: callWakeFromResting,
        setMouth: setMouth,
        emit: emit,
        audio: audio,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        isOwnElement: isOwnElement,
        touchMouseActivity: touchMouseActivity,
      });
      var spawnParticles = effects.spawnParticles;
      var spawnConfetti = effects.spawnConfetti;
      var playStumble = effects.playStumble;
      var startle = effects.startle;

      // ---- reações à proximidade do cursor fora do próprio corpo
      // (arisco #31, quase-caiu #3, esquiva de drag-and-drop #9):
      // isoladas em proximity.js ----
      var proximity = createProximityReactions({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        setMouth: setMouth,
        emit: emit,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        shy: shy,
        startJumpTo: startJumpTo,
        pickJumpTarget: pickJumpTarget,
        getMouseXY: getMouseXY,
        setMouseXY: setMouseXY,
        getEdge: getEdge,
        setEdge: setEdge,
        stopPatrol: stopPatrol,
        getViewportCenter: getViewportCenter,
      });

      // ---- #ideias-fora-da-caixa: reações passivas ao ambiente da
      // página/navegador (título da aba, console, Comic Sans, banner de
      // cookie, fuso horário, localhost, tela compartilhada, DevTools,
      // indecisão de aba, zoom de acessibilidade, rage click, sujeira de
      // negligência, sequestro do título, "lar" no domínio oficial):
      // isoladas em awareness.js. Depende de effects.startle (por isso
      // construída depois de "effects" acima). ----
      var awareness = createAwarenessReactions({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        setMouth: setMouth,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        startle: startle,
        getLastMouseMove: getLastMouseMove,
      });
      // ---- #ideias-fora-da-caixa: reações a sinais de hardware/ambiente
      // físico real (escuro, sacudida do celular, câmuflagem, conexão
      // lenta, bateria fraca): isoladas em sensors.js. Depende de
      // effects.playStumble (mesmo motivo de awareness acima). ----
      var sensors = createSensorReactions({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        playStumble: playStumble,
      });
      // ---- #22: reclama de ter clones demais — presença/heartbeat
      // entre abas da mesma origem, ver createTabPresence em
      // tab-sync.js. Checado periodicamente mais abaixo (ver
      // tooManyClonesTimer), não aqui na construção. ----
      var tabPresence = createTabPresence(storageKeySuffix);
      var tooManyClonesCooldownUntil = 0;
      var TOO_MANY_CLONES_THRESHOLD = 6;
      function tooManyClonesCheckTick() {
        if (state !== STATE.WALKING || resting || document.hidden) return;
        var now = performance.now();
        if (now < tooManyClonesCooldownUntil) return;
        var count = tabPresence.getCount();
        if (count >= TOO_MANY_CLONES_THRESHOLD) {
          tooManyClonesCooldownUntil = now + 90000;
          bubble.queue(dict.tooManyClones.replace("{count}", String(count)), 2400);
        }
      }
      var tooManyClonesTimer = setInterval(tooManyClonesCheckTick, 20000);

      // ---- sair da âncora: estouro + partículas, depois pulo pro 1º poleiro ----
      function emerge() {
        idle.cancelPeek();
        var anchor = activeAnchor();
        var r = rectPage(anchor.triggerEl);
        // Acima da borda de cima da âncora (não em cima dela, nem na
        // linha da borda) — senão o pulo de saída e as partículas acabam
        // acontecendo "dentro" dela em vez de por cima.
        var spot = { x: r.left + r.width / 2 - size / 2, y: r.top - size - 10 };
        // Enquanto dentro de .pm-anchor (position:relative), left/top
        // seriam relativos a ela, não à página — precisa sair pra ser
        // filho direto do body antes de usar coordenadas de página.
        document.body.appendChild(mascot);
        pos.x = spot.x;
        pos.y = spot.y;
        mascot.style.bottom = "auto";
        mascot.style.marginLeft = "0";
        applyPos();
        spawnParticles(r.left + r.width / 2, r.top - 4);
        // ---- #item2-áudio: fade in ANTES de qualquer som tocar — o
        // chime de emerge() e a trilha nascem já "dentro" da rampa, em
        // vez de ligar no volume cheio pra só depois suavizar. ----
        audio.fadeIn();
        audio.sfxEmerge();
        audio.startMusic();
        // ---- #item3-áudio: reinicia a contagem de "tempo acordado" a
        // cada emerge() — ver AWAKE_VARIATION_MS acima e setLongSession
        // em audio.js. ----
        clearTimeout(awakeVariationTimer);
        awakeVariationTimer = setTimeout(function () {
          audio.setLongSession(true);
          // ---- #afeto: "deixá-lo acordado por bastante tempo" — mesmo
          // limiar (AWAKE_VARIATION_MS) da variação rítmica acima, no
          // máximo uma vez por sessão (o timer é reiniciado a cada
          // emerge() e cancelado ao esconder, nunca dispara 2x seguidas
          // sem um novo emerge() no meio). ----
          affection.add(5);
        }, AWAKE_VARIATION_MS);
        stats.emerges++;
        setMouth("happy");
        var hourNow = new Date().getHours();
        lastPeriodBucket = hourNow < 12 ? "morning" : hourNow < 18 ? "afternoon" : "evening";
        // ---- #29/#45/#50: saudação contextual (aniversário > primeira
        // visita > hora do dia / "quanto tempo") ----
        if (isBirthdayToday()) {
          bubble.queue(t("birthdayGreeting"), 2200);
        } else if (!hasSeenBefore) {
          mascot.classList.add("pm-waving");
          bubble.queue(t("firstVisit"), 2400);
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-waving");
            }, 1000)
          );
        } else if (Math.random() < 0.5) {
          var msg;
          if (lastHiddenAt > 0 && performance.now() - lastHiddenAt > 120000) {
            msg = t("longAway");
          } else {
            msg = t(lastPeriodBucket);
          }
          bubble.queue(msg, 1600);
        }
        emit("emerge", {});
        state = STATE.LAUNCHING;
        setClasses("pm-out pm-launching");
        mascot.addEventListener("animationend", onLaunchEnd);
      }
      function onLaunchEnd() {
        mascot.removeEventListener("animationend", onLaunchEnd);
        if (state !== STATE.LAUNCHING) return;
        setMouth("neutral");
        patrolCount = 0;
        patrolLimit = 2 + Math.floor(Math.random() * 3);
        startJumpTo(pickJumpTarget());
        if (!dormant) {
          homesick.scheduleHomesickCheck();
          homesick.scheduleEdgePeek();
          homesick.scheduleCheekyLie();
          homesick.scheduleHiccup();
          ambientFx.scheduleArmWave();
          ambientFx.scheduleMirrorMoment();
          ambientFx.schedulePeriodCheck();
          ambientFx.scheduleLeaf();
          if (mascot.classList.contains("pm-costume-carnival")) ambientFx.scheduleCarnivalConfetti();
          // #magnetic-poeira: enfeite de ambulação normal — como
          // armWave/mirror/leaf acima, não roda pras instâncias "além do
          // limite" (dormant), pra não acumular timers demais.
          if (species === "magnetic") ambientFx.scheduleMagneticDust();
          if (species === "slime") ambientFx.scheduleSlimeDrip();
          if (species === "cacto") {
            ambientFx.scheduleCactoFlower();
            ambientFx.scheduleCactoSpine();
          }
          if (species === "ufo") {
            ambientFx.scheduleUfoBeam();
            ambientFx.scheduleUfoBeep();
          }
          if (species === "fish-in-bubble") {
            ambientFx.scheduleBubbleRise();
            ambientFx.scheduleBubbleGlug();
          }
        }
        ambientFx.scheduleBlink();
        if (species === "robot") {
          ambientFx.scheduleGlitch();
          // #robot-led-parado: diferente do glitch — ver ambient-fx.js.
          ambientFx.scheduleRobotLed();
        }
        if (species === "baby-dino") {
          ambientFx.scheduleDinoRoar();
          // #baby-dino-espirro: bem mais raro que o chilro — ver ambient-fx.js.
          ambientFx.scheduleDinoSneeze();
        }
      }

      // ---- #performance: candidates() já mede getBoundingClientRect()
      // de cada elemento só pra filtrar visibilidade; sem isso,
      // pickNearestTarget() mediria de novo (via rectPage()) pra cada
      // candidato, pra achar o mais próximo — dobrando o custo de layout
      // por ciclo de decisão de movimento. Guarda aqui a versão em
      // coordenadas de página (mesmo formato de rectPage()) de cada
      // elemento aceito, pra pickNearestTarget() reusar em vez de medir
      // nenhum de novo; resetado a cada chamada de candidates(). ----
      var candidateRects = new Map();
      // ---- escolher elementos e pontos nas bordas deles ----
      function candidates() {
        // landingSelectors é opção pública (options.landingSelectors) — um
        // seletor CSS malformado (erro de digitação do integrador) lançaria
        // aqui, e como candidates() roda dentro de setTimeout/rAF em todo
        // ciclo de movimento, a exceção nunca tratada congelaria a
        // instância pra sempre sem erro visível. Cai pra lista vazia em vez
        // de propagar.
        var all;
        try {
          all = document.querySelectorAll(landingSelectors);
        } catch (e) {
          return [];
        }
        var vw = window.innerWidth;
        var vh = window.innerHeight;
        var list = [];
        candidateRects.clear();
        for (var i = 0; i < all.length; i++) {
          var elC = all[i];
          if (isOwnElement(elC)) continue;
          var r = elC.getBoundingClientRect();
          if (r.width > 20 && r.top < vh && r.bottom > 0 && r.left < vw && r.right > 0) {
            list.push(elC);
            candidateRects.set(elC, {
              left: r.left + window.scrollX,
              top: r.top + window.scrollY,
              right: r.right + window.scrollX,
              bottom: r.bottom + window.scrollY,
              width: r.width,
              height: r.height,
            });
          }
        }
        return list;
      }
      // #29: evita cair bem em cima de outra instância que esteja parada
      // perto da mesma altura — tenta algumas vezes antes de desistir e
      // aceitar a sobreposição mesmo assim.
      function pickWaypointInEdge() {
        var span = Math.max(1, edge.maxX - edge.minX);
        var x = clampX(edge.minX + Math.random() * span);
        for (var attempt = 0; attempt < 3; attempt++) {
          var tooClose = false;
          for (var i = 0; i < REGISTRY.length; i++) {
            var other = REGISTRY[i];
            if (other === selfHandle) continue;
            var op = other.getPos();
            if (Math.abs(op.y - edge.y) < 20 && Math.abs(op.x - x) < size * 0.8) {
              tooClose = true;
              break;
            }
          }
          if (!tooClose) break;
          x = clampX(edge.minX + Math.random() * span);
        }
        return { x: x, y: edge.y };
      }
      // pos.x é a borda esquerda da caixa do bichinho (size px de largura,
      // sem centralização enquanto "out" — ver emerge()), então o limite
      // direito de onde ele pode andar precisa descontar esse size; senão
      // o corpo dele (pos.x + size) ultrapassa a borda real do elemento.
      // Se o elemento for mais estreito que o bichinho, centraliza nele
      // em vez de deixar transbordar pros dois lados.
      function edgeXBounds(r) {
        var minX = r.left + 4;
        var maxX = r.right - size - 4;
        if (maxX < minX) {
          var mid = r.left + r.width / 2 - size / 2;
          minX = maxX = mid;
        }
        return { minX: minX, maxX: maxX };
      }
      // #4/#7: evita repetir o último elemento visitado quando há outra
      // opção, e de vez em quando prefere o elemento mais visitado até
      // agora ("lugar favorito") em vez de um aleatório qualquer.
      function pickLandingElement() {
        var els = candidates();
        if (els.length > 1 && lastLandingEl) {
          var idx = els.indexOf(lastLandingEl);
          if (idx !== -1) els.splice(idx, 1);
        }
        if (!els.length) return null;
        if (visitCounts && Math.random() < 0.25) {
          var best = els[0];
          var bestCount = visitCounts.get(best) || 0;
          for (var i = 1; i < els.length; i++) {
            var c = visitCounts.get(els[i]) || 0;
            if (c > bestCount) {
              best = els[i];
              bestCount = c;
            }
          }
          if (bestCount > 0) return best;
        }
        return els[Math.floor(Math.random() * els.length)];
      }
      // Espécies que flutuam livre (ghost/ufo) ignoram elementos-alvo por
      // completo — flutuam pra qualquer ponto dentro do viewport visível
      // agora (sem depender de scroll). minX/maxX passam por clampX (que
      // já assume ausência de scroll horizontal, a mesma convenção usada
      // no resto do arquivo); minY/maxY usam scrollY diretamente, já que
      // rolagem vertical é o caso comum.
      function pickFreeFloatTarget() {
        standingEl = null;
        var margin = size * 0.6;
        var minX = clampX(margin);
        var maxX = clampX(window.innerWidth - size - margin);
        var minY = window.scrollY + margin;
        var maxY = window.scrollY + window.innerHeight - size - margin;
        if (maxY < minY) {
          var mid = (minY + maxY) / 2;
          minY = maxY = mid;
        }
        edge = { y: minY + Math.random() * (maxY - minY), minX: minX, maxX: maxX };
        return pickWaypointInEdge();
      }
      // #atração-magnética: em vez de um elemento-alvo qualquer, mira num
      // ponto perto de outra instância existente na página (de qualquer
      // espécie). Retorna null se não houver nenhuma outra, pra quem
      // chamou cair de volta no sorteio normal de elemento-alvo.
      function pickMagneticTarget() {
        var others = [];
        for (var i = 0; i < REGISTRY.length; i++) {
          if (REGISTRY[i] !== selfHandle) others.push(REGISTRY[i]);
        }
        if (!others.length) return null;
        var op = others[Math.floor(Math.random() * others.length)].getPos();
        standingEl = null;
        var span = 70;
        edge = { y: op.y, minX: clampX(op.x - span), maxX: clampX(op.x + span) };
        return pickWaypointInEdge();
      }
      // Baby-dino é "carente": de vez em quando mira perto de onde o
      // cursor está (em vez de um elemento qualquer), igual o magnetic
      // mira perto de outra instância. lastMouseX/Y são coordenadas de
      // viewport (clientX/clientY); somamos o scroll pra virar coordenada
      // de página, que é o que "edge"/"pos" usam no resto do arquivo.
      function pickBabyDinoTarget() {
        standingEl = null;
        var span = 70;
        var my = lastMouseY + window.scrollY;
        var mx = lastMouseX + window.scrollX;
        edge = { y: my, minX: clampX(mx - span), maxX: clampX(mx + span) };
        return pickWaypointInEdge();
      }
      function pickJumpTarget() {
        if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return pickFreeFloatTarget();
        if (species === "magnetic" && Math.random() < 0.6) {
          var magTarget = pickMagneticTarget();
          if (magTarget) return magTarget;
        }
        if (species === "baby-dino" && Math.random() < 0.55) return pickBabyDinoTarget();
        var chosen = pickLandingElement();
        var r = chosen ? rectPage(chosen) : null;
        if (!r) {
          standingEl = null;
          var vw = window.innerWidth;
          edge = { y: pos.y, minX: clampX(vw * 0.2), maxX: clampX(vw * 0.8 - size) };
        } else {
          standingEl = chosen;
          lastLandingEl = chosen;
          if (visitCounts) visitCounts.set(chosen, (visitCounts.get(chosen) || 0) + 1);
          var useBottom = Math.random() < 0.4;
          var y = useBottom ? r.bottom - FEET_OFFSET : r.top - FEET_OFFSET;
          var xb = edgeXBounds(r);
          edge = { y: y, minX: xb.minX, maxX: xb.maxX };
        }
        return pickWaypointInEdge();
      }
      // Igual pickJumpTarget, mas escolhe o elemento mais perto da posição
      // atual em vez de um aleatório — usado quando soltar o arrasto (ir
      // pro ponto mais próximo de onde foi largado) e na correção de
      // scroll (voltar pra área visível mais próxima, não qualquer uma).
      function pickNearestTarget() {
        if (species === "ghost" || species === "ufo" || species === "fish-in-bubble") return pickFreeFloatTarget();
        var els = candidates();
        if (!els.length) {
          standingEl = null;
          edge = { y: pos.y, minX: clampX(pos.x - 180), maxX: clampX(pos.x + 180 - size) };
          return pickWaypointInEdge();
        }
        var best = null;
        var bestEl = null;
        var bestDist = Infinity;
        for (var i = 0; i < els.length; i++) {
          // candidateRects sempre tem els[i]: foi populado pela mesmíssima
          // chamada de candidates() que gerou "els", duas linhas acima.
          var r = candidateRects.get(els[i]) || rectPage(els[i]);
          var cx = r.left + r.width / 2;
          var cy = r.top - FEET_OFFSET;
          var d = Math.hypot(cx - pos.x, cy - pos.y);
          if (d < bestDist) {
            bestDist = d;
            best = r;
            bestEl = els[i];
          }
        }
        standingEl = bestEl;
        lastLandingEl = bestEl;
        if (visitCounts && bestEl) visitCounts.set(bestEl, (visitCounts.get(bestEl) || 0) + 1);
        var xb = edgeXBounds(best);
        edge = { y: best.top - FEET_OFFSET, minX: xb.minX, maxX: xb.maxX };
        return pickWaypointInEdge();
      }

      // ---- #19: overlay de depuração (mostra a borda em uso e o estado) ----
      var debugEdgeEl = null;
      var debugLabelEl = null;
      if (debugEnabled) {
        debugEdgeEl = document.createElement("div");
        debugEdgeEl.style.cssText =
          "position:absolute;height:2px;background:#ff2d78;pointer-events:none;z-index:999997;";
        debugLabelEl = document.createElement("div");
        debugLabelEl.style.cssText =
          "position:absolute;font:11px monospace;background:#000;color:#0f8;padding:2px 4px;" +
          "pointer-events:none;z-index:999997;white-space:nowrap;";
        document.body.appendChild(debugEdgeEl);
        document.body.appendChild(debugLabelEl);
      }
      function updateDebug() {
        if (!debugEnabled) return;
        debugEdgeEl.style.left = edge.minX + "px";
        debugEdgeEl.style.top = edge.y + "px";
        debugEdgeEl.style.width = Math.max(0, edge.maxX - edge.minX) + "px";
        debugLabelEl.style.left = pos.x + "px";
        debugLabelEl.style.top = pos.y - 16 + "px";
        debugLabelEl.textContent = "state:" + state;
      }

      // ---- locomoção "própria" por espécie: isolada em
      // species-movement.js (só "como esta espécie anda", nunca o laço
      // principal, que fica em mascot.js por compartilhar state/edge/
      // rafId com drag, modo foto, volta pra casa etc.) ----
      var speciesMove = createSpeciesMovement({
        mascot: mascot,
        mascotSvg: mascotSvg,
        speciesTorso: speciesTorso,
        dinoTailEl: dinoTailEl,
        circleSpinEl: circleSpinEl,
        slimeBodyEl: slimeBodyEl,
        cactoBodyEl: cactoBodyEl,
        species: species,
        speciesDef: speciesDef,
        pos: pos,
        getSize: function () {
          return size;
        },
        getSpeed: function () {
          return SPEED;
        },
        getEdgeY: function () {
          return edge.y;
        },
        // #circle-marca-de-pneu: ver spawnTireMark em impact-effects.js.
        spawnTireMark: effects.spawnTireMark,
      });
      var advanceGroundMove = speciesMove.advance;
      var canRollAcross = speciesMove.canRollAcross;
      var squareBeginSegment = speciesMove.squareBeginSegment;
      var squareClearVisual = speciesMove.squareClearVisual;
      var squareSettleUpright = speciesMove.squareSettleUpright;
      var squareSquashImpact = speciesMove.squareSquashImpact;
      var circleSettleFlat = speciesMove.circleSettleFlat;
      var spinByDelta = speciesMove.spinByDelta;
      var robotBeginSegment = speciesMove.robotBeginSegment;
      var babyDinoClearTail = speciesMove.babyDinoClearTail;
      var slimeBeginSegment = speciesMove.slimeBeginSegment;
      var slimeClearVisual = speciesMove.slimeClearVisual;
      var slimeSplatImpact = speciesMove.slimeSplatImpact;
      var bubbleSqueezeImpact = speciesMove.bubbleSqueezeImpact;
      var cactoBeginSegment = speciesMove.cactoBeginSegment;
      var clearSpeciesVisual = speciesMove.clearSpeciesVisual;

      // ---- comportamento ambiente de mouse parado/ausente (espiada,
      // olhos seguindo o cursor, olhar à toa, soneca): isolado em
      // idle.js ----
      var idle = createIdleBehaviors({
        mascot: mascot,
        mascotSvg: mascotSvg,
        STATE: STATE,
        getState: getState,
        setState: setState,
        setClasses: setClasses,
        species: species,
        eyesGroups: eyesGroups,
        setEyesTransform: setEyesTransform,
        setEyesTransition: setEyesTransition,
        isResting: isResting,
        setResting: setResting,
        updateAria: updateAria,
        getMirrorActive: getMirrorActive,
        setMouseXY: setMouseXY,
        touchMouseActivity: touchMouseActivity,
        getLastMouseMove: getLastMouseMove,
        clamp: clamp,
        randomFrom: randomFrom,
        audio: audio,
        bubble: bubble,
        setMouth: setMouth,
        emit: emit,
        clearSpeciesVisual: clearSpeciesVisual,
        startPatrolSegment: startPatrolSegment,
        startLoop: startLoop,
        getRafId: getRafId,
        clearPatrolTimer: function () {
          clearTimeout(patrolTimer);
        },
        PEEK_INTERVAL: PEEK_INTERVAL,
        stats: stats,
        checkAchievements: checkAchievements,
      });
      var stopIdleLook = idle.stopIdleLook;
      var wakeFromResting = idle.wakeFromResting;

      // Começa um novo trecho de caminhada dentro da borda atual — ponto
      // único usado por todo lugar que retoma a patrulha (acordar, voltar
      // de uma pausa, pousar de um pulo, etc.), pra cada espécie poder
      // reagir ao início de um trecho nessa única passagem.
      function startPatrolSegment() {
        if (species === "square") squareBeginSegment();
        if (species === "robot") robotBeginSegment();
        if (species === "slime") slimeBeginSegment();
        if (species === "cacto") cactoBeginSegment();
        target = pickWaypointInEdge();
      }

      // ---- andar pela borda atual (linear, velocidade constante) ----
      function startLoop() {
        lastFrame = null;
        cancelFrame(rafId);
        rafId = scheduleFrame(walkStep);
      }
      // #20: "lendo" — olhos varrem de um lado a outro por um tempo, bem
      // mais longo que a pausa normal de patrulha.
      function startReadingPause() {
        mascot.classList.add("pm-reading");
        setEyesTransition("transform 0.4s ease-in-out");
        var step = 0;
        var readStep = function () {
          if (!mascot.classList.contains("pm-reading")) return;
          setEyesTransform("translateX(" + (step % 2 === 0 ? 22 : -22) + "px)");
          step++;
          if (step < 5) {
            trackCosmetic(setTimeout(readStep, 420));
          } else {
            mascot.classList.remove("pm-reading");
            setEyesTransform("");
            patrolTimer = setTimeout(function () {
              if (state !== STATE.WALKING || resting) return;
              startPatrolSegment();
              mascot.classList.add("pm-walking");
              startLoop();
            }, 300);
          }
        };
        readStep();
      }
      // #46: se o elemento onde pousou estiver desabilitado, um
      // tropeço/confusão — como se reconhecesse que ali não dá pra
      // interagir de verdade.
      function checkLandingReaction() {
        if (standingEl && (standingEl.disabled || standingEl.getAttribute("aria-disabled") === "true")) {
          playStumble(true);
        }
        checkTreasure();
      }
      // #tesouro: página marca um elemento com `data-pm-treasure` (ver
      // README) — se ele pousar exatamente ali durante a locomoção normal
      // (reaproveita a mesma `standingEl` que já guarda onde ele está
      // pisando agora, atualizada por pickJumpTarget/pickNearestTarget/
      // moveTo/etc.), "acha" um acessório visual temporário (coroa) por
      // TREASURE_DURATION ms, com uma fala comemorando. Pousar de novo no
      // mesmo elemento (ou em outro marcado) enquanto o acessório ainda
      // está ativo só estende o tempo, sem repetir a fala/reação.
      var treasureTimer = null;
      var TREASURE_DURATION = 13000; // 13s — dentro da janela de 10-15s pedida
      function checkTreasure() {
        if (!standingEl || typeof standingEl.hasAttribute !== "function" || !standingEl.hasAttribute("data-pm-treasure")) {
          return;
        }
        var wasActive = mascot.classList.contains("pm-treasure-found");
        mascot.classList.add("pm-treasure-found");
        clearTimeout(treasureTimer);
        treasureTimer = setTimeout(function () {
          mascot.classList.remove("pm-treasure-found");
        }, TREASURE_DURATION);
        if (!wasActive) {
          mascot.classList.add("pm-waving");
          setMouth("happy");
          bubble.queue(t("treasureFound"), 2000);
          emit("treasure", {});
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-waving");
              if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
            }, 900)
          );
        }
      }
      function walkStep(ts) {
        if (state !== STATE.WALKING || resting) return;
        if (lastFrame == null) lastFrame = ts;
        var dt = Math.min((ts - lastFrame) / 1000, 0.1);
        lastFrame = ts;

        var dx = target.x - pos.x;
        var dist = Math.abs(dx);

        if (dist < 3) {
          // Encaixa exatamente na posição final (em vez de deixar como
          // ficou no último frame de movimento) — algumas espécies
          // calculam pos.y em função do tempo decorrido, não da distância
          // restante (o pulinho do "bounce" do square, por exemplo), então
          // podiam parar no meio de um salto, uns pixels acima do chão
          // certo. ghost/ufo ficam de fora de propósito: continuam
          // boiando mesmo parado (ver floatAdvance).
          pos.x = target.x;
          if (species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble") pos.y = edge.y;
          applyPos();
          mascot.classList.remove("pm-walking");
          // Só limpa o esticão do "slide" aqui — a rotação do tombo
          // (squareRotationDeg) continua de onde parou, pra não dar aquele
          // pulo seco de volta pro upright a cada pausa entre passos.
          if (species === "square") {
            speciesTorso.style.transform = "";
            squareSettleUpright();
          }
          if (species === "circle") circleSettleFlat();
          if (species === "baby-dino") babyDinoClearTail();
          // Senão, chegar bem no meio de um "reach"/"pull" (ver
          // slimeAdvance) podia travar o corpo esticado indefinidamente —
          // a próxima locomoção só reseta a fase no início de um novo
          // segmento (slimeBeginSegment), não ao simplesmente parar.
          if (species === "slime") slimeClearVisual();
          // #20: se o lugar onde parou tem bastante texto, às vezes ele
          // para mais um pouco "lendo" em vez da pausa padrão.
          if (
            !resting &&
            standingEl &&
            standingEl.textContent &&
            standingEl.textContent.trim().length > 40 &&
            Math.random() < 0.25
          ) {
            startReadingPause();
            return;
          }
          // #2: tropeço aleatório, só charme — recupera sozinho. Não faz
          // sentido pra ghost/ufo, que flutuam livre e nunca tocam o chão.
          if (!resting && species !== "ghost" && species !== "ufo" && species !== "fish-in-bubble" && Math.random() < 0.08) playStumble(true);
          patrolTimer = setTimeout(function () {
            if (state !== STATE.WALKING || resting) return;
            patrolCount++;
            if (patrolCount >= patrolLimit) {
              patrolCount = 0;
              patrolLimit = 2 + Math.floor(Math.random() * 3);
              var fromX = pos.x;
              var fromY = pos.y;
              var dest = pickJumpTarget();
              if (canRollAcross(fromX, fromY, dest)) {
                target = dest;
                if (species === "square") squareBeginSegment();
                mascot.classList.add("pm-walking");
                startLoop();
              } else {
                startJumpTo(dest);
              }
            } else {
              startPatrolSegment();
              mascot.classList.add("pm-walking");
              startLoop();
            }
          }, 500 + Math.random() * 1400);
          return;
        }

        // Trava a direção durante o tombo do square: virar no meio de uma
        // rotação em andamento é um espelhamento que nenhuma rotação pura
        // consegue disfarçar (vira um pulo visual) — só reavalia pra onde
        // ele está olhando na pausa entre um tombo e outro.
        if (!speciesMove.isSquareTumbleFlip()) {
          faceTowards(dx);
        }
        advanceGroundMove(dx, dist, dt);
        applyPos();
        updateDebug();
        rafId = scheduleFrame(walkStep);
      }

      // ---- pular de uma borda pra outra (arco de verdade, não reta) ----
      // onArrive opcional: se passado, substitui o "retoma a patrulha"
      // padrão ao pousar (usado só pra ida voluntária até a âncora).
      // smooth opcional (#35): usado só na correção de scroll no modo
      // "float" — mesma viagem, arco bem mais baixo, sem o salto brusco.
      var jumpSmooth = false;
      function startJumpTo(dest, onArrive, smooth) {
        cancelFrame(rafId);
        clearTimeout(patrolTimer);
        // Se uma espécie com transform próprio (ex: square mid-tombo) for
        // interrompida bem no meio de um trecho, sem isso o pulo inteiro
        // herdaria esse transform torto/achatado até a próxima caminhada.
        clearSpeciesVisual();
        jumpFrom.x = pos.x;
        jumpFrom.y = pos.y;
        target = dest;
        jumpArriveCallback = onArrive || null;
        jumpSmooth = !!smooth;
        var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
        lastJumpDist = dist;
        jumpDuration = clamp(dist / JUMP_SPEED, 0.28, 0.9) * 1000 * (jumpSmooth ? 1.6 : 1);
        jumpStart = performance.now();
        faceTowards(target.x - jumpFrom.x);
        state = STATE.JUMPING;
        setClasses("pm-out pm-jumping");
        if (!jumpSmooth) audio.sfxJump();
        cancelFrame(rafId);
        rafId = scheduleFrame(jumpStep);
      }
      function jumpStep(ts) {
        if (state !== STATE.JUMPING) return;
        var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
        var arc = jumpArcHeight(tt, { jumpSmooth: jumpSmooth, species: species, speciesDef: speciesDef, size: size });
        var newX = lerp(jumpFrom.x, target.x, tt);
        if (species === "circle") spinByDelta(newX - pos.x);
        pos.x = newX;
        pos.y = lerp(jumpFrom.y, target.y, tt) - arc;
        applyPos();
        updateDebug();
        if (tt >= 1) {
          if (!jumpSmooth) audio.sfxLand();
          if (jumpArriveCallback) {
            var cb = jumpArriveCallback;
            jumpArriveCallback = null;
            state = STATE.WALKING;
            setClasses("pm-out");
            cb();
            return;
          }
          state = STATE.WALKING;
          setClasses("pm-out pm-walking");
          // #square-squash-pouso: só pousos de verdade de um pulo em
          // arco (nunca jumpSmooth, que é a correção suave de scroll) e
          // só quando a queda que originou esse pulo foi "alta" (lacuna
          // grande demais pra rolar) — um pouso baixo/normal (ex: trechos
          // curtos ou troca de nível pequena) não aciona o squash.
          if (species === "square" && !jumpSmooth && lastJumpDist >= size * SQUARE_SQUASH_DIST_RATIO) {
            squareSquashImpact();
          }
          if (species === "magnetic" && magneticPhysics.isNearOtherInstance(pos.x, pos.y, 90)) {
            magneticPhysics.startMagnetStick();
            return;
          }
          startPatrolSegment();
          startLoop();
          checkLandingReaction();
          return;
        }
        rafId = scheduleFrame(jumpStep);
      }
      // ---- #atração-magnética/#magnetic-desmontável: isoladas em
      // magnetic-physics.js (magneticPhysics, criado mais abaixo). ----

      // ---- cair girando até a área visível, quando o scroll o deixa acima ----
      // smooth opcional (#35): no modo "float", em vez de cair girando,
      // ele plana suavemente até a borda visível mais próxima.
      var fallSmooth = false;
      function startFallTo(dest, smooth) {
        cancelFrame(rafId);
        clearTimeout(patrolTimer);
        clearSpeciesVisual();
        jumpFrom.x = pos.x;
        jumpFrom.y = pos.y;
        target = dest;
        fallSmooth = !!smooth;
        var dist = Math.hypot(target.x - jumpFrom.x, target.y - jumpFrom.y);
        jumpDuration = clamp(dist / (fallSmooth ? 260 : 520), 0.3, 1) * 1000 * (fallSmooth ? 1.5 : 1);
        jumpStart = performance.now();
        state = STATE.FALLING;
        setClasses("pm-out pm-falling");
        rafId = scheduleFrame(fallStep);
      }
      function fallStep(ts) {
        if (state !== STATE.FALLING) return;
        var tt = clamp((ts - jumpStart) / jumpDuration, 0, 1);
        pos.x = lerp(jumpFrom.x, target.x, tt);
        pos.y = lerp(jumpFrom.y, target.y, fallSmooth ? tt : tt * tt);
        applyPos();
        if (!fallSmooth) svgSpinSet(tt * 720);
        if (tt >= 1) {
          svgSpinClear();
          if (!fallSmooth) audio.sfxLand();
          state = STATE.WALKING;
          setClasses("pm-out pm-walking");
          startPatrolSegment();
          startLoop();
          checkLandingReaction();
          return;
        }
        rafId = scheduleFrame(fallStep);
      }

      // ---- #física-de-arremesso: ao soltar o arrasto rápido demais, em
      // vez de só "cair no lugar mais próximo" ele é jogado na direção do
      // movimento — gravidade de verdade, ricocheteando nas paredes/teto
      // da tela (como uma bola), até perder embalo e então cair
      // (reaproveita startFallTo, com giro e tudo) no lugar mais próximo
      // de onde o arremesso terminou, reagindo de acordo com a força do
      // impacto. ----
      // ---- #peso-por-espécie: "peso" sutil do arremesso, por espécie
      // (speciesDef.throwWeight — ver robot/square/circle/baby-dino.js;
      // 1 quando a espécie não define nada, ex. classic/magnetic). O
      // ghost/ufo nunca usam THROW_GRAVITY (flutuam, sem gravidade — ver
      // throwStepFloat/THROW_FLOAT_DRAG), então não precisam (nem devem)
      // de um throwWeight: ficam de fora de propósito. Combina-se por
      // MULTIPLICAÇÃO com throwIntensity (opção pública, #4) — nunca a
      // substitui: um robô (mais pesado) sob throwIntensity:0.5 ainda
      // cai mais rápido que um square (mais leve) sob o mesmo
      // throwIntensity, só que ambos mais devagar que se fosse 1. ----
      var THROW_SPECIES_WEIGHT = speciesDef.throwWeight || 1;
      var THROW_GRAVITY = 2600 * throwIntensity * THROW_SPECIES_WEIGHT; // px/s² — mais forte que a gravidade real de propósito, pra caber num voo curto e cômico
      var THROW_MAX_SPEED = 2800; // px/s — teto pra um flick absurdo não virar um projétil insano
      // Espécie mais pesada perde mais energia a cada ricochete (quica
      // menos); mais leve perde menos (quica mais) — só o "peso", nunca
      // throwIntensity, mexe aqui (ver nota acima).
      var THROW_WALL_RESTITUTION = clamp(0.5 / THROW_SPECIES_WEIGHT, 0.2, 0.75); // energia mantida a cada ricochete (perde a metade, no peso padrão)
      var THROW_FAINT_IMPACT = 2300; // px/s de impacto (arremesso, ricochete ou a própria queda) a partir do qual desmaia — alto de propósito, só um baque bem forte desmaia

      // ---- #9/#43: abuso de arremesso — todo baque severo (impacto >=
      // THROW_FAINT_IMPACT, inclusive nas espécies que flutuam livre e
      // nunca desmaiam de verdade, ver playThrowImpactReaction) entra
      // numa janela rolante. 2-3 baques nessa janela deixam ele "arisco"
      // por um tempo que decai sozinho (#43); 4+ fazem ele ficar de
      // verdade bravo (#9): foge pro canto mais longe do cursor e ignora
      // cutucada/carinho normal (ver isSulking(), checado em input.js)
      // até ser perdoado por alguns carinhos de verdade seguidos — nunca
      // por cutucada rápida nem por simples movimento de mouse, mesmo
      // critério "carinho de verdade" de #25 acima (ver onPetted). ----
      var ABUSE_WARY_WINDOW_MS = 90000;
      var ABUSE_WARY_THRESHOLD = 2;
      var ABUSE_GRUDGE_THRESHOLD = 4;
      var ABUSE_WARY_DECAY_MS = 45000;
      var SULKING_FORGIVE_NEEDED = 3;
      var recentSevereThrows = [];
      var wary = false;
      var waryUntil = 0;
      var sulking = false;
      var sulkingForgiveCount = 0;
      // ---- pickJumpTarget() NÃO é pura: a cada chamada ela sobrescreve
      // standingEl/lastLandingEl/edge e incrementa visitCounts do
      // elemento sorteado. Sortear 4 candidatos só pra comparar distância
      // e devolver as coordenadas do vencedor deixava esses "efeitos
      // colaterais" apontando pra uma das 3 tentativas DESCARTADAS (a
      // última chamada do loop), nunca pro candidato realmente escolhido
      // — e ainda inflava visitCounts com 3 incrementos fantasmas. Aqui
      // guardamos o estado de cada tentativa e, ao trocar de vencedor (ou
      // descartar a atual), desfazemos o incremento de visitCounts dela,
      // restaurando no final só o estado da tentativa que de fato venceu. ----
      function pickSulkTarget() {
        var best = null;
        var bestDist = -1;
        var bestState = null;
        var mouse = getMouseXY();
        for (var i = 0; i < 4; i++) {
          var candidate = pickJumpTarget();
          var candState = { standingEl: standingEl, lastLandingEl: lastLandingEl, edge: edge };
          var d = Math.hypot(candidate.x - mouse.x, candidate.y - mouse.y);
          if (d > bestDist) {
            if (bestState && bestState.standingEl && visitCounts) {
              visitCounts.set(bestState.standingEl, Math.max(0, (visitCounts.get(bestState.standingEl) || 1) - 1));
            }
            bestDist = d;
            best = candidate;
            bestState = candState;
          } else if (candState.standingEl && visitCounts) {
            visitCounts.set(candState.standingEl, Math.max(0, (visitCounts.get(candState.standingEl) || 1) - 1));
          }
        }
        if (bestState) {
          standingEl = bestState.standingEl;
          lastLandingEl = bestState.lastLandingEl;
          edge = bestState.edge;
        }
        return best;
      }
      function registerSevereThrow() {
        var now = performance.now();
        recentSevereThrows.push(now);
        while (recentSevereThrows.length && now - recentSevereThrows[0] > ABUSE_WARY_WINDOW_MS) recentSevereThrows.shift();
        if (sulking) return;
        if (recentSevereThrows.length >= ABUSE_GRUDGE_THRESHOLD) {
          sulking = true;
          sulkingForgiveCount = 0;
          mascot.classList.add("pm-sulking");
          bubble.show(randomFrom(dict.sulkingReaction), 2000);
          if (state === STATE.WALKING && !resting) startJumpTo(pickSulkTarget());
        } else if (recentSevereThrows.length >= ABUSE_WARY_THRESHOLD) {
          wary = true;
          waryUntil = now + ABUSE_WARY_DECAY_MS;
        }
      }
      function isSulking() {
        return sulking;
      }
      function isWary() {
        return wary && performance.now() < waryUntil;
      }
      // Chamado de input.js (via onPetted, mesmo gatilho de #25) — só um
      // carinho DE VERDADE (segurar sem mover, ou o atalho do clique
      // direito) conta pro perdão, nunca cutucada rápida.
      function registerGentlePetForGrudge() {
        if (!sulking) return;
        sulkingForgiveCount++;
        if (sulkingForgiveCount >= SULKING_FORGIVE_NEEDED) {
          sulking = false;
          sulkingForgiveCount = 0;
          wary = false;
          recentSevereThrows.length = 0;
          mascot.classList.remove("pm-sulking");
          setMouth("happy");
          bubble.show(randomFrom(dict.forgivenReaction), 1800);
        }
      }

      var magneticPhysics = createMagneticPhysics({
        mascot: mascot,
        mascotSvg: mascotSvg,
        getPos: function () {
          return pos;
        },
        getSize: function () {
          return size;
        },
        applyPos: applyPos,
        clamp: clamp,
        emit: emit,
        audio: audio,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        setMouth: setMouth,
        isResting: isResting,
        STATE: STATE,
        getState: getState,
        setState: setState,
        startJumpTo: startJumpTo,
        pickNearestTarget: pickNearestTarget,
        startPatrolSegment: startPatrolSegment,
        startLoop: startLoop,
        getPatrolTimer: getPatrolTimer,
        setPatrolTimer: setPatrolTimer,
        getSelfHandle: function () {
          return selfHandle;
        },
        THROW_MAX_SPEED: THROW_MAX_SPEED,
      });

      // ---- física de arremesso (voo/ricochete/arrasto/tontura-desmaio),
      // isolada em throw-physics.js ----
      var throwPhysics = createThrowPhysics({
        mascot: mascot,
        getPos: function () {
          return pos;
        },
        getSize: function () {
          return size;
        },
        applyPos: applyPos,
        clamp: clamp,
        species: species,
        STATE: STATE,
        getState: getState,
        setState: setState,
        isResting: isResting,
        getRafId: getRafId,
        setRafId: setRafId,
        getPatrolTimer: getPatrolTimer,
        setPatrolTimer: setPatrolTimer,
        setStandingEl: setStandingEl,
        setClasses: setClasses,
        svgSpinSet: svgSpinSet,
        svgSpinSetTransition: svgSpinSetTransition,
        svgSpinClear: svgSpinClear,
        clearSpeciesVisual: clearSpeciesVisual,
        audio: audio,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        emit: emit,
        setMouth: setMouth,
        updateAria: updateAria,
        updateDebug: updateDebug,
        checkAchievements: checkAchievements,
        stats: stats,
        effects: effects,
        registerSevereThrow: registerSevereThrow,
        startJumpTo: startJumpTo,
        pickNearestTarget: pickNearestTarget,
        magneticPhysics: magneticPhysics,
        trackCosmetic: trackCosmetic,
        THROW_GRAVITY: THROW_GRAVITY,
        THROW_MAX_SPEED: THROW_MAX_SPEED,
        THROW_WALL_RESTITUTION: THROW_WALL_RESTITUTION,
        THROW_FAINT_IMPACT: THROW_FAINT_IMPACT,
      });
      // ---- #37: segue o foco do teclado (Tab) quando está andando por aí ----
      function onFocusIn(e) {
        if (state !== STATE.WALKING || resting || dormant) return;
        var el = e.target;
        if (!el || el === document.body || isOwnElement(el) || mascot.contains(el)) return;
        if (performance.now() < focusFollowCooldownUntil) return;
        if (typeof el.getBoundingClientRect !== "function" || !elVisible(el)) return;
        var rv = el.getBoundingClientRect();
        if (rv.width < 10) return;
        focusFollowCooldownUntil = performance.now() + 8000;
        var rp = rectPage(el);
        var xb = edgeXBounds(rp);
        standingEl = el;
        lastLandingEl = el;
        edge = { y: rp.top - FEET_OFFSET, minX: xb.minX, maxX: xb.maxX };
        clearTimeout(patrolTimer);
        startJumpTo(pickWaypointInEdge());
      }
      document.addEventListener("focusin", onFocusIn);

      // ---- reações a scroll/redimensionamento/formulário/erro de script:
      // isoladas em page-events.js ----
      var pageEvents = createPageEventReactions({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        clearPatrolTimer: function () {
          clearTimeout(patrolTimer);
        },
        scrollMode: scrollMode,
        startFallTo: startFallTo,
        startJumpTo: startJumpTo,
        pickNearestTarget: pickNearestTarget,
        bubble: bubble,
        t: t,
        isNearMascot: isNearMascot,
        setMouth: setMouth,
        debugEnabled: debugEnabled,
        onViewportVisibilityChange: onViewportVisibilityChange,
      });

      // ---- #tour: modo "tour guiado" sob demanda (ver startTour() na
      // API pública) — isolado em tour.js, mesmo padrão dos outros
      // módulos de comportamento. ----
      var tour = createTour({
        STATE: STATE,
        getState: getState,
        emerge: emerge,
        startJumpTo: startJumpTo,
        bubble: bubble,
        rectPage: rectPage,
        getSize: function () {
          return size;
        },
        steps: tourSteps,
      });

      // ---- efeitos "de enfeite" (aceno, espelho, piscar, glitch, chilro,
      // troca de período do dia, folha que cai): isolados em
      // ambient-fx.js ----
      var ambientFx = createAmbientFx({
        mascot: mascot,
        mascotSvg: mascotSvg,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        species: species,
        setMirrorActive: setMirrorActive,
        audio: audio,
        bubble: bubble,
        setMouth: setMouth,
        emit: emit,
        t: t,
        pos: pos,
        getSize: function () {
          return size;
        },
        reducedFlash: reducedFlash,
        applyAmbientAccessories: applyAmbientAccessories,
        getLastPeriodBucket: getLastPeriodBucket,
        setLastPeriodBucket: setLastPeriodBucket,
        spawnConfetti: spawnConfetti,
        // #baby-dino-espirro: ver spawnParticles em impact-effects.js.
        spawnParticles: spawnParticles,
      });

      var homesick = createHomesick({
        mascot: mascot,
        mascotSvg: mascotSvg,
        getPos: function () {
          return pos;
        },
        getSize: function () {
          return size;
        },
        applyPos: applyPos,
        clamp: clamp,
        lerp: lerp,
        STATE: STATE,
        getState: getState,
        setState: setState,
        isResting: isResting,
        setResting: setResting,
        species: species,
        getEdge: getEdge,
        getPatrolTimer: getPatrolTimer,
        setPatrolTimer: setPatrolTimer,
        getRafId: getRafId,
        setRafId: setRafId,
        getJumpStart: getJumpStart,
        setJumpStart: setJumpStart,
        getJumpDuration: getJumpDuration,
        setJumpDuration: setJumpDuration,
        jumpFrom: jumpFrom,
        getTarget: getTarget,
        setTarget: setTarget,
        getFeetOffset: getFeetOffset,
        getLastHiddenAt: getLastHiddenAt,
        setLastHiddenAt: setLastHiddenAt,
        activeAnchor: activeAnchor,
        rectPage: rectPage,
        homeSpot: homeSpot,
        bubble: bubble,
        dict: dict,
        randomFrom: randomFrom,
        emit: emit,
        setMouth: setMouth,
        setClasses: setClasses,
        setEyesTransition: setEyesTransition,
        setEyesTransform: setEyesTransform,
        trackCosmetic: trackCosmetic,
        startPatrolSegment: startPatrolSegment,
        startLoop: startLoop,
        startJumpTo: startJumpTo,
        audio: audio,
        ambientFx: ambientFx,
        setMirrorActive: setMirrorActive,
        clearAwakeVariationTimer: function () {
          clearTimeout(awakeVariationTimer);
        },
        stopIdleLook: stopIdleLook,
        schedulePeek: idle.schedulePeek,
        affection: affection,
        goodbyeMessage: goodbyeMessage,
        stats: stats,
        isSulking: isSulking,
        squareBeginSegment: squareBeginSegment,
        circleSettleFlat: circleSettleFlat,
        clearSpeciesVisual: clearSpeciesVisual,
        advanceGroundMove: advanceGroundMove,
        faceTowards: faceTowards,
        updateDebug: updateDebug,
        isSquareTumbleFlip: speciesMove.isSquareTumbleFlip,
        cancelThrow: throwPhysics.cancelThrow,
        removeDragListeners: function () {
          document.removeEventListener("mousemove", onDragMove);
          document.removeEventListener("mouseup", onDragEnd);
        },
      });

      // ---- clicar (pulo) ou arrastar o bichinho ----
      // ---- #17: "modo foto" — clicar de novo rápido (duplo clique)
      // congela a pose com um flash, em vez do pulinho de cutucada normal.
      // Detectado aqui, no mousedown, e não por um listener de "dblclick"
      // à parte: o segundo clique de um duplo clique já teria disparado o
      // ciclo normal de arrasto/cutucada antes do "dblclick" do navegador
      // sequer existir. ----
      // ---- entrada do usuário (clique/toque/arrasto/modo foto): isolada
      // em input.js ----
      var inputHandling = createInputHandling({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        setState: setState,
        isResting: function () {
          return resting;
        },
        wakeFromResting: wakeFromResting,
        getRafId: getRafId,
        clearPatrolTimer: function () {
          clearTimeout(patrolTimer);
        },
        species: species,
        clearSpeciesVisual: clearSpeciesVisual,
        slimeSplatImpact: slimeSplatImpact,
        bubbleSqueezeImpact: bubbleSqueezeImpact,
        setClasses: setClasses,
        audio: audio,
        bubble: bubble,
        setMouth: setMouth,
        registerPoke: registerPoke,
        emit: emit,
        // ---- #4-throwIntensity: escala também o limiar de velocidade
        // de soltura que ativa a física de arremesso de verdade (ver
        // THROW_MIN_SPEED logo no topo de input.js) — abaixo de 1 fica
        // mais fácil de ativar (threshold menor), acima fica preciso
        // mais deliberado (threshold maior). ----
        throwIntensity: throwIntensity,
        faceTowards: faceTowards,
        pos: pos,
        applyPos: applyPos,
        size: size,
        speciesTorso: speciesTorso,
        touchMouseActivity: function () {
          lastMouseMove = performance.now();
        },
        resetPatrolCount: function () {
          patrolCount = 0;
        },
        startJumpTo: startJumpTo,
        startThrow: throwPhysics.startThrow,
        cancelThrow: throwPhysics.cancelThrow,
        pickNearestTarget: pickNearestTarget,
        startPatrolSegment: startPatrolSegment,
        startLoop: startLoop,
        stats: stats,
        playful: playful,
        dict: dict,
        dragPhrases: dragPhrases,
        pokePhrases: pokePhrases,
        strongPokePhrase: strongPokePhrase,
        getLastCelebrationAt: getLastCelebrationAt,
        t: t,
        checkAchievements: checkAchievements,
        dragGuide: dragGuide,
        color: color,
        // ---- #afeto: soma pontos em interações positivas (cutucada sem
        // irritar, carinho, high-five) e às vezes troca a frase padrão
        // por uma exclusiva do patamar atual — ver affection.js. ----
        affectionAdd: affection.add,
        affectionPickPokePhrase: affection.pickPokePhrase,
        // ---- #25/#9: carinho de verdade "lava" a sujeira de
        // negligência acumulada E conta pro perdão do rancor por abuso
        // de arremesso, nessa ordem (ver notifyPetted em awareness.js e
        // registerGentlePetForGrudge acima) ----
        onPetted: function () {
          awareness.notifyPetted();
          registerGentlePetForGrudge();
        },
        isSulking: isSulking,
        isWary: isWary,
        // social só é criado mais abaixo (depois de selfHandle existir,
        // ver createSocialReactions) — essa função só roda de verdade no
        // release de um arrasto, bem depois da inicialização síncrona
        // terminar, então "social" (var no mesmo closure) já existe
        // nesse ponto mesmo sendo lida aqui antes de ser atribuída.
        onSoftRelease: function (x, y) {
          if (social) social.onSoftRelease(x, y);
        },
      });
      var onDragMove = inputHandling.onDragMove;
      var onDragEnd = inputHandling.onDragEnd;
      var onTouchMove = inputHandling.onTouchMove;
      var onTouchEnd = inputHandling.onTouchEnd;

      // ---- #22: pausa quando a aba sai de foco, retoma de onde parou ----
      function resumeLoopIfNeeded() {
        // Pulo/queda/retorno/arremesso em voo nunca foram realmente
        // cancelados (ver pauseAllActivity/jumpFlightKeptAlive) — o
        // próprio loop nunca parou, então não há nada pra reagendar
        // aqui; fazer isso mesmo assim criaria um SEGUNDO loop rodando
        // por cima do original (dobraria a velocidade do pulo/giro).
        if (jumpFlightKeptAlive) {
          jumpFlightKeptAlive = false;
          return;
        }
        if (state === STATE.WALKING && !resting) {
          lastFrame = null;
          rafId = scheduleFrame(walkStep);
        } else if (state === STATE.JUMPING) {
          jumpStart = performance.now();
          rafId = scheduleFrame(jumpStep);
        } else if (state === STATE.FALLING) {
          jumpStart = performance.now();
          rafId = scheduleFrame(fallStep);
        } else if (state === STATE.THROWN) {
          // Se já estiver só tonto/desmaiado esperando acordar, não há
          // voo pra retomar: é um setTimeout comum, que continua
          // contando sozinho mesmo em segundo plano (ver isRecovering()
          // dentro de throw-physics.js).
          throwPhysics.resumeThrowStep();
        } else if (state === STATE.RETURNING) {
          if (mascot.classList.contains("pm-pipe")) {
            homesick.resumePipeStep();
          } else {
            homesick.resumeReturnStep();
          }
        }
      }
      // ---- #26: com a aba em segundo plano, não só a animação em rAF
      // pausa (acima) — os timers de deambulação "de enfeite" também, pra
      // não gastar CPU/bateria numa aba esquecida aberta. Ao voltar, cada
      // um recomeça sua própria janela aleatória do zero. ----
      function pauseAmbientTimers() {
        ambientFx.stopArmWave();
        ambientFx.stopMirror();
        homesick.pause();
        ambientFx.stopPeriodCheck();
        ambientFx.stopLeaf();
        ambientFx.stopCarnivalConfetti();
        ambientFx.stopMagneticDust();
        ambientFx.stopSlimeDrip();
        ambientFx.stopCactoFlower();
        ambientFx.stopCactoSpine();
        ambientFx.stopUfoBeam();
        ambientFx.stopUfoBeep();
        ambientFx.stopBubbleRise();
        ambientFx.stopBubbleGlug();
      }
      function resumeAmbientTimersIfNeeded() {
        if (dormant || state !== STATE.WALKING) return;
        homesick.resume();
        ambientFx.scheduleArmWave();
        ambientFx.scheduleMirrorMoment();
        ambientFx.schedulePeriodCheck();
        ambientFx.scheduleLeaf();
        if (mascot.classList.contains("pm-costume-carnival")) ambientFx.scheduleCarnivalConfetti();
        if (species === "magnetic") ambientFx.scheduleMagneticDust();
        if (species === "slime") ambientFx.scheduleSlimeDrip();
        if (species === "cacto") {
          ambientFx.scheduleCactoFlower();
          ambientFx.scheduleCactoSpine();
        }
        if (species === "ufo") {
          ambientFx.scheduleUfoBeam();
          ambientFx.scheduleUfoBeep();
        }
        if (species === "fish-in-bubble") {
          ambientFx.scheduleBubbleRise();
          ambientFx.scheduleBubbleGlug();
        }
      }
      // ---- #26-viewport: pausa/retomada COMPLETA — vai além do
      // pauseAmbientTimers/resumeAmbientTimersIfNeeded acima (que só
      // cobre os timers "de enfeite"). Chama também o pause()/resume()
      // de cada módulo que ganhou o par nesta leva (idle/mood/proximity/
      // tour/bubble/audio) e os três setInterval que moram aqui mesmo em
      // mascot.js (footstep/greet/tag) — nenhum deles checava
      // visibilidade antes. ----
      function pauseAllActivity() {
        // ---- #26-sem-prisão-fora-da-tela: ver declaração de
        // jumpFlightKeptAlive acima — pulo/queda/retorno (pipe ou não)
        // e arremesso ainda em voo (não só tonto/desmaiado esperando
        // acordar) NUNCA são cancelados aqui, pra nunca travar o
        // mascote fora da área visível a meio caminho de voltar. Só
        // andar normal (walkStep) é cancelado de verdade — ele recomeça
        // limpo do zero ao retomar, sem risco nenhum, já que
        // handleScrollCheck (page-events.js) cuida de converter "parado
        // fora da tela andando" num pulo/queda assim que notar.
        var inFlight =
          state === STATE.JUMPING ||
          state === STATE.FALLING ||
          state === STATE.RETURNING ||
          (state === STATE.THROWN && !throwPhysics.isRecovering());
        jumpFlightKeptAlive = inFlight;
        if (!inFlight) cancelFrame(rafId);
        pauseAmbientTimers();
        idle.pause();
        mood.pause();
        proximity.pause();
        tour.pause();
        bubble.pause();
        audio.pause();
        sensors.pause();
        clearInterval(footstepTimer);
        footstepTimer = null;
        social.pause();
      }
      function resumeAllActivityIfNeeded() {
        // só retoma de verdade quando NENHUM dos dois motivos de pausa
        // ainda vale — ver tabHidden/offViewport acima.
        if (tabHidden || offViewport) return;
        resumeLoopIfNeeded();
        resumeAmbientTimersIfNeeded();
        idle.resume();
        mood.resume();
        proximity.resume();
        tour.resume();
        bubble.resume();
        audio.resume();
        sensors.resume();
        if (!footstepTimer) footstepTimer = setInterval(footstepTick, 300);
        social.resume();
      }
      // ---- um boolean virou true (pausa) ou os dois viraram false
      // (retoma) — chamada pelos dois gatilhos (onVisibilityChange logo
      // abaixo e onViewportVisibilityChange, vindo do IntersectionObserver
      // de page-events.js) depois de cada um atualizar sua própria
      // variável. Idempotente o bastante pra ser chamada mais de uma vez
      // seguida com o mesmo resultado (clearTimeout/clearInterval em algo
      // já nulo, ou audioCtx.suspend() já suspenso, não fazem nada). ----
      function updatePauseState() {
        if (tabHidden || offViewport) {
          pauseAllActivity();
        } else {
          resumeAllActivityIfNeeded();
        }
      }
      function onVisibilityChange() {
        tabHidden = document.hidden;
        updatePauseState();
      }
      function onViewportVisibilityChange(visible) {
        var next = !visible;
        if (next === offViewport) return;
        offViewport = next;
        updatePauseState();
      }
      document.addEventListener("visibilitychange", onVisibilityChange);

      // ---- #33: dança do easter egg (Konami Code) — só se estiver de
      // fato andando por aí; parado/escondido, ignora o convite ----
      function dance() {
        if (state !== STATE.WALKING || resting) return;
        cancelFrame(rafId);
        clearTimeout(patrolTimer);
        clearSpeciesVisual();
        mascot.classList.remove("pm-walking");
        mascot.classList.add("pm-dancing");
        setMouth("happy");
        bubble.show(t("dance"), 2200);
        spawnConfetti();
        lastCelebrationAt = performance.now();
        emit("dance", {});
        clearTimeout(danceTimer);
        danceTimer = setTimeout(function () {
          mascot.classList.remove("pm-dancing");
          setMouth("neutral");
          if (state === STATE.WALKING) {
            startPatrolSegment();
            mascot.classList.add("pm-walking");
            startLoop();
          }
        }, 2400);
      }

      // ---- #46: comando secreto "whoami" (ver features/trivia-
      // command.js) — recita uma curiosidade real sobre a própria
      // construção, sem interromper a locomoção (diferente de dance()
      // acima, que troca a caminhada por uma animação própria) ----
      var triviaMouthResetTimer = null;
      function reciteTrivia() {
        if (state !== STATE.WALKING || resting) return;
        setMouth("happy");
        bubble.show(randomFrom(dict.triviaFacts), 3400);
        clearTimeout(triviaMouthResetTimer);
        triviaMouthResetTimer = setTimeout(function () {
          if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
        }, 3400);
      }

      // ---- #6: bichinhos de outras instâncias se notam quando perto ----
      var selfHandle = {
        getPos: function () {
          return pos;
        },
        getState: function () {
          return state;
        },
        // ---- #pega-pega: diferente de getState() === WALKING (que
        // continua "ligado" nas pausas entre um trecho e outro da
        // patrulha, ver walkStep), isso reflete só o instante em que o
        // corpo está mesmo deslizando (classe ".pm-walking", a mesma que
        // a CSS anima as pernas) — é isso que decide se duas instâncias
        // estão de fato "andando" uma perto da outra, não só "disponíveis
        // pra andar". ----
        isMoving: function () {
          return mascot.classList.contains("pm-walking");
        },
        dance: dance,
        trivia: reciteTrivia,
      };
      REGISTRY.push(selfHandle);

      // ---- #36: observa o conteúdo do próprio gatilho — se mudar
      // enquanto ele está andando por aí, uma reaçãozinha de curiosidade ----
      if (window.MutationObserver) {
        contentObserver = new MutationObserver(function () {
          if (state === STATE.WALKING && !resting && performance.now() > contentCuriosityCooldownUntil) {
            contentCuriosityCooldownUntil = performance.now() + 20000;
            mascot.classList.add("pm-curious");
            trackCosmetic(
              setTimeout(function () {
                mascot.classList.remove("pm-curious");
              }, 900)
            );
          }
        });
        anchors.forEach(function (a) {
          contentObserver.observe(a.triggerEl, { childList: true, characterData: true, subtree: true });
        });
      }

      // ---- #16/#49: robustez contra mudanças no DOM feitas por fora ----
      // (a) o elemento onde ele está pisando some: espanto + escolhe outro;
      // (b) o próprio gatilho some de vez: ele não tem mais pra onde
      // voltar, então se desmonta sozinho em vez de ficar flutuando órfão.
      function anchorWasRemoved(node) {
        for (var i = 0; i < anchors.length; i++) {
          // O caso mais comum na prática não é o nosso próprio wrapper
          // sumir (quem removeria?), e sim o site (React/Vue etc.)
          // remover só o elemento original que ele envolveu — o wrapper
          // fica pra trás, vazio, sem disparar o caso abaixo sozinho.
          if (node === anchors[i].triggerEl || (node.contains && node.contains(anchors[i].triggerEl))) return true;
          if (node === anchors[i].wrapper || (node.contains && node.contains(anchors[i].wrapper))) return true;
        }
        return false;
      }
      if (window.MutationObserver) {
        // ---- #44: testemunha ocular — generaliza a reação de cima:
        // além do elemento em que ele está PISANDO (standingEl, reação
        // própria já existente acima), qualquer OUTRO elemento que suma
        // perto o bastante de onde ele está agora também vira uma
        // reação de espanto, com seu próprio cooldown e frase distinta
        // (witnessGoneComment, nunca elementGone). O nó removido já não
        // tem mais geometria própria (destacado da árvore no instante em
        // que o MutationObserver dispara) — por isso a distância é
        // medida a partir do PAI que perdeu o filho (mutations[i].target,
        // que continua no DOM), uma aproximação razoável de "onde" o
        // sumiço aconteceu.
        var witnessCooldownUntil = 0;
        removalObserver = new MutationObserver(function (mutations) {
          for (var i = 0; i < mutations.length; i++) {
            var removed = mutations[i].removedNodes;
            var witnessCheckedThisMutation = false;
            for (var j = 0; j < removed.length; j++) {
              var node = removed[j];
              if (node.nodeType !== 1) continue;
              if (standingEl && (node === standingEl || (node.contains && node.contains(standingEl)))) {
                standingEl = null;
                if (state === STATE.WALKING && !resting) {
                  setMouth("surprised");
                  bubble.queue(t("elementGone"), 1400);
                  clearTimeout(patrolTimer);
                  startJumpTo(pickJumpTarget());
                }
                continue;
              }
              if (anchorWasRemoved(node) && publicApi) {
                publicApi.destroy();
                return;
              }
              if (witnessCheckedThisMutation || mascot.contains(node) || state !== STATE.WALKING || resting) continue;
              witnessCheckedThisMutation = true;
              var now = performance.now();
              if (now < witnessCooldownUntil) continue;
              var parentEl = mutations[i].target;
              if (!parentEl || !parentEl.getBoundingClientRect) continue;
              var pr = parentEl.getBoundingClientRect();
              var pcx = pr.left + window.scrollX + pr.width / 2;
              var pcy = pr.top + window.scrollY + pr.height / 2;
              var dWitness = Math.hypot(pcx - (pos.x + size / 2), pcy - (pos.y + size / 2));
              if (dWitness < 260) {
                witnessCooldownUntil = now + 15000;
                setMouth("surprised");
                bubble.queue(randomFrom(dict.witnessGoneComment), 1800);
              }
            }
          }
        });
        removalObserver.observe(document.body, { childList: true, subtree: true });
      }

      // ---- #6/#32/#pega-pega/#20/#21: reações a OUTRAS instâncias na
      // mesma página (cumprimento, pega-pega, briga/abraço, totem ao
      // soltar em cima de outra) — isoladas em social.js. ----
      var social = createSocialReactions({
        mascot: mascot,
        STATE: STATE,
        getState: getState,
        isResting: isResting,
        dormant: dormant,
        getPos: function () {
          return pos;
        },
        getSize: function () {
          return size;
        },
        getSelfHandle: function () {
          return selfHandle;
        },
        setMouth: setMouth,
        bubble: bubble,
        dict: dict,
        t: t,
        randomFrom: randomFrom,
        emit: emit,
        startle: startle,
        startJumpTo: startJumpTo,
        stopPatrol: stopPatrol,
        trackCosmetic: trackCosmetic,
      });

      // ---- #seleção: reage ao ATO de selecionar um trecho relevante de
      // texto na página — NUNCA ao conteúdo (só o COMPRIMENTO da seleção
      // é lido, pra decidir se é "relevante" (>=18 caracteres, acima do
      // pedido na tarefa pra não disparar em cliques acidentais); o texto
      // em si nunca é guardado em nenhuma variável, nem aparece em
      // nenhuma fala/log/evento). Debounce: só reage quando a seleção
      // "se estabiliza" (nenhuma mudança nova por SELECTION_DEBOUNCE_MS),
      // não a cada pixel arrastado durante uma seleção longa. ----
      var SELECTION_DEBOUNCE_MS = 500;
      var SELECTION_MIN_LENGTH = 18;
      var SELECTION_COOLDOWN_MS = 8000;
      var selectionDebounceTimer = null;
      var selectionCooldownUntil = 0;
      function onSelectionChange() {
        clearTimeout(selectionDebounceTimer);
        selectionDebounceTimer = setTimeout(function () {
          if (state !== STATE.WALKING || resting || dormant) return;
          if (performance.now() < selectionCooldownUntil) return;
          var sel = window.getSelection ? window.getSelection() : null;
          // Só o tamanho é lido agora — a string em si (toString()) nunca
          // é guardada numa variável que sobrevive além desta linha.
          var selectionLength = sel ? sel.toString().length : 0;
          if (selectionLength < SELECTION_MIN_LENGTH) return;
          selectionCooldownUntil = performance.now() + SELECTION_COOLDOWN_MS;
          bubble.queue(randomFrom(dict.selectionComment), 2000);
        }, SELECTION_DEBOUNCE_MS);
      }
      document.addEventListener("selectionchange", onSelectionChange);

      // ---- #copy: reage ao EVENTO "copy" em si, nunca ao conteúdo da
      // área de transferência (o handler não lê event.clipboardData nem
      // nada parecido) ----
      var copyCooldownUntil = 0;
      function onCopyEvent() {
        if (state !== STATE.WALKING || resting || dormant) return;
        if (performance.now() < copyCooldownUntil) return;
        copyCooldownUntil = performance.now() + 4000;
        // ---- #5: exceção PONTUAL e documentada à regra "nunca ao
        // conteúdo" de cima — só pra checar se o texto copiado menciona
        // o PRÓPRIO mascote (o nome configurado em options.name, a
        // própria espécie, ou a palavra "mascote"/"mascot"). O texto só
        // existe dentro desta função, só pra essa comparação em memória
        // — nunca é guardado numa variável de escopo maior, logado,
        // enviado a nenhum lugar ou incluído em nenhum evento público. ----
        var copiedText = "";
        try {
          var sel = window.getSelection ? window.getSelection() : null;
          copiedText = sel ? sel.toString() : "";
        } catch (e) {
          copiedText = "";
        }
        var lower = copiedText.toLowerCase();
        var mentionsHim =
          !!lower &&
          ((mascotName && lower.indexOf(mascotName.toLowerCase()) !== -1) ||
            lower.indexOf(species) !== -1 ||
            /mascote|mascot/.test(lower));
        copiedText = "";
        lower = "";
        bubble.queue(randomFrom(mentionsHim ? dict.clipboardMentionReaction : dict.copyComment), 1600);
      }
      document.addEventListener("copy", onCopyEvent);

      // ---- #easter-egg-nome: digitar options.name em qualquer lugar da
      // página faz ele acenar (reaproveita "pm-waving", a mesma animação
      // de aceno do armWave em ambient-fx.js) — ver
      // features/name-easter-egg.js. Sem opts.name, vira um no-op (ver
      // guarda no próprio módulo). ----
      var nameEasterEgg = createNameEasterEgg({
        name: mascotName,
        onMatch: function () {
          if (state === STATE.HIDDEN || state === STATE.PEEKING || resting) return;
          mascot.classList.add("pm-waving");
          trackCosmetic(
            setTimeout(function () {
              mascot.classList.remove("pm-waving");
            }, 950)
          );
        },
      });

      // ---- clicar no(s) elemento(s) marcado(s): solta ou chama de volta ----
      function onTriggerClick() {
        if (state === STATE.HIDDEN || state === STATE.PEEKING) emerge();
        else if (state === STATE.WALKING || state === STATE.JUMPING || state === STATE.DRAGGING) homesick.startReturn();
      }
      // ---- #acessibilidade: Enter/Espaço fazem o mesmo que o clique —
      // sem isso, o tabindex="0" adicionado acima deixaria o elemento
      // focável à toa, sem nenhuma forma de ativá-lo pelo teclado.
      // preventDefault no Espaço evita rolar a página (comportamento
      // nativo de Espaço em elementos focáveis genéricos). ----
      function onTriggerKeydown(e) {
        if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
        e.preventDefault();
        onTriggerClick();
      }
      anchors.forEach(function (a) {
        a.triggerEl.addEventListener("click", onTriggerClick);
        a.triggerEl.addEventListener("keydown", onTriggerKeydown);
      });

      setClasses("pm-hidden");
      idle.schedulePeek();

      // ---- API pública desta instância ----
      publicApi = {
        emerge: function () {
          if (state === STATE.HIDDEN || state === STATE.PEEKING) emerge();
        },
        hide: function () {
          if (state !== STATE.HIDDEN && state !== STATE.PEEKING) homesick.startReturn();
        },
        getStats: function () {
          return {
            pokes: stats.pokes,
            drags: stats.drags,
            emerges: stats.emerges,
            throws: stats.throws,
            wakes: stats.wakes,
            lies: stats.lies,
          };
        },
        // ---- #afeto: pontuação e patamar atual (0 = sem patamar ainda,
        // 1/2/3 = conhecidos/amigos/melhores amigos — ver affection.js) ----
        getAffection: function () {
          return { score: affection.getScore(), tier: affection.getTier() };
        },
        // #tour: inicia o tour guiado configurado em options.tour, do
        // primeiro passo em diante (não dá pra retomar um tour parado no
        // meio — cada chamada começa do passo 0). Sem nenhum passo
        // configurado, não faz nada.
        startTour: function () {
          tour.start();
        },
        setMuted: function (v) {
          muted = typeof v === "boolean" ? v : !muted;
          try {
            if (window.localStorage) localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
          } catch (e) {
            /* ignora */
          }
          if (muted) audio.stopMusic();
          else if (state !== STATE.HIDDEN && state !== STATE.PEEKING) audio.startMusic();
          return muted;
        },
        isMuted: function () {
          return muted;
        },
        // #item1-áudio: ajusta o volume (0-1) em tempo real — tanto da
        // trilha de fundo que já estiver tocando quanto de qualquer som
        // futuro — sem precisar recriar a instância. Valores inválidos
        // são ignorados; valores fora de [0,1] são limitados (clamp).
        setVolume: function (v) {
          if (typeof v !== "number" || isNaN(v)) return volume;
          volume = clamp(v, 0, 1);
          audio.setVolume(volume);
          return volume;
        },
        getVolume: function () {
          return volume;
        },
        // #21: fala algo específico, sob demanda.
        say: function (text, ms) {
          if (typeof text !== "string" || !text) return;
          if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
          bubble.queue(text, ms || 1800);
        },
        // #22: aciona uma reação a partir de um evento externo (de
        // negócio, por exemplo), sem precisar esperar ele decidir sozinho.
        react: function (emotion) {
          if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
          if (emotion === "happy") {
            if (isResting()) wakeFromResting();
            lastCelebrationAt = performance.now();
            setMouth("happy");
            mascot.classList.add("pm-waving");
            spawnConfetti();
            trackCosmetic(
              setTimeout(function () {
                mascot.classList.remove("pm-waving");
                if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
              }, 1200)
            );
          } else if (emotion === "sad") {
            if (isResting()) wakeFromResting();
            setMouth("sad");
            trackCosmetic(
              setTimeout(function () {
                if (!mascot.classList.contains("pm-annoyed")) setMouth("neutral");
              }, 1400)
            );
          } else if (emotion === "surprised") {
            startle();
          }
          emit("react", { emotion: emotion });
        },
        // #23: o que ele está fazendo agora.
        getMood: function () {
          return state;
        },
        // #42: redimensiona com uma transição suave (crescer/encolher em
        // vez de trocar de tamanho na marra).
        setSize: function (px) {
          if (typeof px !== "number" || px <= 0) return;
          size = px;
          FEET_OFFSET = speciesDef.feetRatio * size;
          SPEED = 105 / Math.max(1, Math.sqrt(size / 44));
          mascot.style.transition = "width 0.3s ease, height 0.3s ease";
          mascot.style.setProperty("--pm-size", size + "px");
          trackCosmetic(
            setTimeout(function () {
              mascot.style.transition = "";
            }, 320)
          );
        },
        // #getPosition: posição ATUAL em coordenadas de página — o mesmo
        // sistema que pos.x/pos.y já usa internamente (ver applyPos()).
        // Lê a variável ao vivo, nunca uma posição congelada do create().
        getPosition: function () {
          return { x: pos.x, y: pos.y };
        },
        // #moveTo: teletransporte direto (sem animação) pra coordenadas
        // de página. Reaproveita applyPos() — a mesma função interna que
        // todo o resto do código usa pra refletir pos.x/y na tela — em
        // vez de duplicar a lógica de posicionamento.
        moveTo: function (x, y) {
          if (destroyed || typeof x !== "number" || typeof y !== "number" || isNaN(x) || isNaN(y)) return;
          // Chamado em pleno pulo/arremesso/retorno (ou o magnetic se
          // espalhando): cancela tudo que estiver rodando primeiro, no
          // mesmo padrão que cancelThrow()/startReturn() já usam antes
          // de uma mudança de estado abrupta — senão o rAF em andamento
          // continuaria escrevendo por cima da posição nova no quadro
          // seguinte, e o mascote "voltaria" sozinho pra trajetória antiga.
          throwPhysics.cancelThrow();
          cancelFrame(rafId);
          clearTimeout(patrolTimer);
          clearSpeciesVisual();
          mascotSvg.style.transition = "";
          mascotSvg.style.transform = "";
          pos.x = x;
          pos.y = y;
          applyPos();
          standingEl = null;
          // Escondido/espiando: só guarda a posição pra quando emergir
          // de novo decidir sozinho (emerge() recalcula pos a partir da
          // âncora) — não há nada visível pra retomar agora.
          if (state === STATE.HIDDEN || state === STATE.PEEKING) return;
          state = STATE.WALKING;
          setClasses("pm-out pm-walking");
          startJumpTo(pickNearestTarget());
        },
        destroy: function () {
          if (destroyed) return;
          destroyed = true;
          if (onBeforeDestroy) {
            try {
              onBeforeDestroy();
            } catch (e) {
              /* erro de quem integra não pode travar a limpeza */
            }
          }
          clearTimeout(patrolTimer);
          clearTimeout(treasureTimer);
          cosmeticTimers.forEach(clearTimeout);
          cosmeticTimers.length = 0;
          bubble.destroy();
          homesick.destroy();
          clearTimeout(awakeVariationTimer);
          mood.destroy();
          audio.destroy();
          ambientFx.destroy();
          inputHandling.destroy();
          idle.destroy();
          clearInterval(footstepTimer);
          social.destroy();
          proximity.destroy();
          clearTimeout(danceTimer);
          clearTimeout(triviaMouthResetTimer);
          // Se a instância for destruída bem no meio do magnetic se
          // espalhando (voo, queda, tremor ou remontagem), esse loop
          // tem seu próprio rAF/timer (magnetScatterRafId/
          // magnetTrembleTimer), separados de rafId — sem isso, ele
          // continuaria rodando sobre um elemento já desanexado.
          magneticPhysics.resetMagnetPieces();
          speciesMove.destroy();
          cancelFrame(rafId);
          document.removeEventListener("mousemove", onDragMove);
          document.removeEventListener("mouseup", onDragEnd);
          document.removeEventListener("touchmove", onTouchMove);
          document.removeEventListener("touchend", onTouchEnd);
          effects.destroy();
          awareness.destroy();
          sensors.destroy();
          tabPresence.destroy();
          clearInterval(tooManyClonesTimer);
          document.removeEventListener("visibilitychange", onVisibilityChange);
          document.removeEventListener("focusin", onFocusIn);
          pageEvents.destroy();
          tour.destroy();
          achievements.destroy();
          affection.destroy();
          nameEasterEgg.destroy();
          document.removeEventListener("selectionchange", onSelectionChange);
          clearTimeout(selectionDebounceTimer);
          document.removeEventListener("copy", onCopyEvent);
          clearInterval(amnesiaCheckTimer);
          appearance.destroy();
          if (contentObserver) contentObserver.disconnect();
          if (removalObserver) removalObserver.disconnect();
          var idx = REGISTRY.indexOf(selfHandle);
          if (idx >= 0) REGISTRY.splice(idx, 1);
          if (debugEdgeEl) debugEdgeEl.remove();
          if (debugLabelEl) debugLabelEl.remove();
          anchors.forEach(function (a) {
            a.triggerEl.removeEventListener("click", onTriggerClick);
            a.triggerEl.removeEventListener("keydown", onTriggerKeydown);
            if (a.addedTabIndex) a.triggerEl.removeAttribute("tabindex");
            if (a.addedRole) a.triggerEl.removeAttribute("role");
            a.triggerEl.style.cursor = a.originalCursor;
            // Quando é a própria remoção do gatilho/wrapper que disparou
            // este destroy() (ver anchorWasRemoved acima), o wrapper já
            // está desconectado do documento — não tem mais pra onde
            // desembrulhar o elemento original, então só o solta do
            // wrapper em memória, sem reconectar nada à árvore.
            if (a.wrapper.parentNode) a.wrapper.parentNode.insertBefore(a.triggerEl, a.wrapper);
            a.wrapper.remove();
          });
          mascot.remove();
          if (reducedMotionMql) reducedMotionMql.removeEventListener("change", onReducedMotionChange);
        },
      };
      if (reducedMotionMql) reducedMotionMql.addEventListener("change", onReducedMotionChange);
      return publicApi;

      function onReducedMotionChange(e) {
        if (e.matches) publicApi.destroy();
      }
    }



  // ---- #33: easter egg — Konami Code faz toda instância na tela dançar.
  // Registrado uma única vez por página, não por instância. ----
  var KONAMI_SEQUENCE = [
    "ArrowUp",
    "ArrowUp",
    "ArrowDown",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "b",
    "a",
  ];
  if (!window.__pageMascotKonamiBound) {
    window.__pageMascotKonamiBound = true;
    var konamiProgress = 0;
    document.addEventListener("keydown", function (e) {
      var key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === KONAMI_SEQUENCE[konamiProgress]) {
        konamiProgress++;
        if (konamiProgress === KONAMI_SEQUENCE.length) {
          konamiProgress = 0;
          // #31: um deles "chama" primeiro (já anuncia a dança com o
          // próprio balão de fala); os outros entram logo depois, como
          // se tivessem sido convidados, não começado tudo junto do nada.
          if (REGISTRY.length) {
            if (REGISTRY[0].dance) REGISTRY[0].dance();
            for (var i = 1; i < REGISTRY.length; i++) {
              (function (handle) {
                setTimeout(function () {
                  if (handle.dance) handle.dance();
                }, 250 + Math.random() * 200);
              })(REGISTRY[i]);
            }
          }
        }
      } else {
        konamiProgress = key === KONAMI_SEQUENCE[0] ? 1 : 0;
      }
    });
  }



  // ---- #46: comando secreto "whoami" — ele recita uma curiosidade real
  // sobre a própria construção (ver dict.triviaFacts), quebrando a
  // quarta parede de um jeito educativo. Registrado uma única vez por
  // página, não por instância (mesmo padrão de konami.js); ignora
  // digitação dentro de campos de formulário, pra não disparar por
  // acidente enquanto alguém digita "whoami" de verdade num input. ----
  var TRIVIA_SEQUENCE = ["w", "h", "o", "a", "m", "i"];
  if (!window.__pageMascotTriviaBound) {
    window.__pageMascotTriviaBound = true;
    var triviaProgress = 0;
    document.addEventListener("keydown", function (e) {
      var target = e.target;
      var tag = target && target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (target && target.isContentEditable)) return;
      var key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === TRIVIA_SEQUENCE[triviaProgress]) {
        triviaProgress++;
        if (triviaProgress === TRIVIA_SEQUENCE.length) {
          triviaProgress = 0;
          if (REGISTRY.length && REGISTRY[0].trivia) REGISTRY[0].trivia();
        }
      } else {
        triviaProgress = key === TRIVIA_SEQUENCE[0] ? 1 : 0;
      }
    });
  }



  var PageMascot = {
    /**
     * Cria uma instância do bichinho ancorada num elemento da página (ou
     * em vários, se options.trigger for uma lista — útil quando a mesma
     * logo aparece no header e no footer, por exemplo).
     * options.trigger (obrigatório): seletor CSS, Element, ou array dos
     * dois — o(s) objeto(s) que o usuário clica pra trazer/voltar o
     * bichinho.
     * Veja o README.md para a lista completa de opções.
     * Retorna { emerge, hide, destroy, getStats, setMuted, isMuted } ou
     * null se nenhum trigger foi encontrado.
     */
    init: function (options) {
      options = options || {};
      var raw = options.trigger;
      var els;
      if (Array.isArray(raw)) {
        els = raw.map(resolveEl).filter(Boolean);
      } else {
        var one = resolveEl(raw);
        els = one ? [one] : [];
      }
      if (!els.length) {
        if (window.console) console.error("[page-mascot] trigger não encontrado:", raw);
        return null;
      }
      return createMascot(els, options);
    },
  };

  window.PageMascot = PageMascot;

  // Auto-init declarativo: qualquer elemento com o atributo
  // data-page-mascot vira um trigger sozinho, sem precisar chamar
  // PageMascot.init() manualmente. O valor do atributo pode ser um
  // JSON com opções, por exemplo:
  //   <img src="..." data-page-mascot='{"color":"#4287f5"}'>
  function autoInit() {
    var nodes = document.querySelectorAll("[data-page-mascot]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      // ---- um elemento marcado com data-page-mascot E com uma classe
      // mascot-* ao mesmo tempo seria pego pelos dois auto-inits abaixo,
      // criando duas instâncias sobrepostas (dois conjuntos de timers/
      // listeners/DOM no mesmo gatilho) — o marcador evita isso.
      if (el.__pageMascotInited) continue;
      var options = { trigger: el };
      var raw = el.getAttribute("data-page-mascot");
      if (raw) {
        try {
          var parsed = JSON.parse(raw);
          for (var k in parsed) {
            // "__proto__" pode ser chave própria e enumerável de um objeto
            // vindo de JSON.parse (hasOwnProperty não pega isso) — copiá-la
            // aciona o setter herdado e troca o protótipo de "options" pelo
            // valor do JSON. hasOwnProperty ainda filtra qualquer outra
            // chave herdada; "__proto__" precisa do bloqueio explícito.
            if (k === "__proto__") continue;
            if (Object.prototype.hasOwnProperty.call(parsed, k)) options[k] = parsed[k];
          }
        } catch (e) {
          /* atributo sem JSON válido: ignora, usa só os padrões */
        }
      }
      el.__pageMascotInited = true;
      PageMascot.init(options);
    }
  }
  // Auto-init declarativo (2): uma única classe, sem atributo nem JSON,
  // no formato mascot-<espécie>[-<corHex6>][-<tamanho>] — por exemplo
  // "mascot-ghost-fff000-96" (espécie "ghost", cor #fff000, 96px). Cada
  // parte depois da espécie é opcional e independente (dá pra usar só
  // "mascot-ghost", ou "mascot-ghost-fff000", ou "mascot-ghost-96").
  // A cor precisa ter sempre 6 dígitos hex (nunca a forma curta de 3) —
  // é assim que o regex diferencia "é cor" de "é tamanho" nessa posição,
  // já que tamanho só tem dígitos.
  var CLASS_SPECIES_RE = (function () {
    // Nomes mais longos primeiro: evita que, por exemplo, uma espécie
    // "ufo" escondesse um prefixo igual de outro nome mais específico
    // (não é o caso hoje, mas não custa blindar).
    var names = Object.keys(SPECIES).sort(function (a, b) {
      return b.length - a.length;
    });
    return new RegExp("^mascot-(" + names.join("|") + ")(?:-([0-9a-fA-F]{6}))?(?:-(\\d{1,4}))?$");
  })();
  function autoInitClassNames() {
    var nodes = document.querySelectorAll('[class*="mascot-"]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.__pageMascotInited) continue;
      var classes = el.classList;
      for (var j = 0; j < classes.length; j++) {
        var m = classes[j].match(CLASS_SPECIES_RE);
        if (!m) continue;
        var options = { trigger: el, species: m[1] };
        if (m[2]) options.color = "#" + m[2];
        if (m[3]) options.size = parseInt(m[3], 10);
        el.__pageMascotInited = true;
        PageMascot.init(options);
        break;
      }
    }
  }

  function autoInitAll() {
    autoInit();
    autoInitClassNames();
  }
  if (document.readyState !== "loading") autoInitAll();
  else document.addEventListener("DOMContentLoaded", autoInitAll);

})(window);
