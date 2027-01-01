// Composable fino pra usar o page-mascot em um componente Vue 3.
//
// Requer que page-mascot.css esteja carregado na página e que
// window.PageMascot exista — ou importando "page-mascot/page-mascot.esm.js"
// em algum ponto do bundle, ou carregando page-mascot.js via <script>.
//
// Uso:
//   <script setup>
//   import { ref } from "vue";
//   import { usePageMascot } from "page-mascot/integrations/vue.js";
//   const triggerRef = ref(null);
//   usePageMascot(triggerRef, { color: "#4287f5" });
//   </script>
//   <template><img ref="triggerRef" src="/avatar.png" /></template>
import { onMounted, onBeforeUnmount, ref, watch, toValue } from "vue";

export function usePageMascot(triggerRef, options) {
  var instance = ref(null);

  function createInstance() {
    if (instance.value) {
      instance.value.destroy();
      instance.value = null;
    }
    if (!triggerRef.value || !window.PageMascot) return;
    instance.value = window.PageMascot.init(Object.assign({ trigger: triggerRef.value }, toValue(options)));
  }

  onMounted(createInstance);

  // toValue(): "options" pode continuar um objeto comum, como sempre
  // (setup() roda uma vez só por componente, então um literal passado
  // direto nunca muda — watch abaixo nunca refaz nada, comportamento
  // 100% igual ao de antes); ou, opcionalmente, um ref/computed/getter
  // reativo (ex. () => ({ color: props.color })) — nesse caso, qualquer
  // mudança de verdade recria a instância (destroy+init) em vez de ficar
  // presa pra sempre nas options do primeiro mount, como acontecia antes
  // mesmo com algo reativo passado aqui.
  watch(
    function () {
      return JSON.stringify(toValue(options) || {});
    },
    createInstance
  );

  onBeforeUnmount(function () {
    if (instance.value) {
      instance.value.destroy();
      instance.value = null;
    }
  });

  return instance;
}
