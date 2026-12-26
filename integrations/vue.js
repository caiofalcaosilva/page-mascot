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
import { onMounted, onBeforeUnmount, ref } from "vue";

export function usePageMascot(triggerRef, options) {
  var instance = ref(null);

  onMounted(function () {
    if (!triggerRef.value || !window.PageMascot) return;
    instance.value = window.PageMascot.init(
      Object.assign({ trigger: triggerRef.value }, options)
    );
  });

  onBeforeUnmount(function () {
    if (instance.value) instance.value.destroy();
  });

  return instance;
}
