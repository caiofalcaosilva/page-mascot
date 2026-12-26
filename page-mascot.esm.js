// Ponte ES Module: page-mascot.js é escrito como script clássico
// (funciona direto num <script>), mas também é JS válido pra importar
// como efeito colateral dentro de um módulo — este arquivo só expõe o
// `window.PageMascot` resultante como um export nomeado/padrão.
import "./page-mascot.js";

var PageMascot = window.PageMascot;
export { PageMascot };
export default PageMascot;
