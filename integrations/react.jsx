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
  }, [triggerRef.current]);

  return instanceRef;
}
