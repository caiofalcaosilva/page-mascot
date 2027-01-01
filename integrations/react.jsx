// Hook fino pra usar o page-mascot em um componente React.
//
// Requer que page-mascot.css esteja carregado na página e que
// window.PageMascot exista — ou importando "page-mascot/page-mascot.esm.js"
// em algum ponto do bundle, ou carregando page-mascot.js via <script>.
//
// Uso:
//   import { useRef } from "react";
//   import { usePageMascot } from "page-mascot/integrations/react.jsx";
//
//   function Avatar() {
//     var triggerRef = useRef(null);
//     usePageMascot(triggerRef, { color: "#4287f5" });
//     return <img ref={triggerRef} src="/avatar.png" />;
//   }
import { useEffect, useRef } from "react";

export function usePageMascot(triggerRef, options) {
  var instanceRef = useRef(null);
  // JSON.stringify em vez de [triggerRef.current, options] direto: um
  // objeto literal inline (o uso comum, ver exemplo acima) tem uma
  // referência NOVA a cada render, então entrar com "options" puro no
  // array de dependências recriaria a instância (destroy+init, perdendo
  // afeição/estatísticas) a cada render do componente pai, independente
  // de algo ter mudado de verdade. A versão serializada só muda quando o
  // CONTEÚDO muda — é assim que a instância reage a "color"/"size"/etc.
  // mudando entre renders (antes, options era só lido uma vez, no
  // primeiro mount, e qualquer mudança depois era ignorada em silêncio).
  // Funções (ex. onBeforeDestroy) são descartadas pelo JSON.stringify —
  // aceitável: identidade de callback mudando a cada render não deveria
  // por si só recriar o bichinho.
  var optionsKey = JSON.stringify(options || {});

  useEffect(function () {
    if (!triggerRef.current || !window.PageMascot) return undefined;
    instanceRef.current = window.PageMascot.init(
      Object.assign({ trigger: triggerRef.current }, options)
    );
    return function () {
      if (instanceRef.current) instanceRef.current.destroy();
      instanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerRef.current, optionsKey]);

  return instanceRef;
}
