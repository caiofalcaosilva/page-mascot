// Registro global de instâncias ativas, usado pra feature #6 (bichinhos
// de páginas/âncoras diferentes se "notarem" quando perto) e pro easter
// egg do Konami Code (ver features/konami.js).
export var REGISTRY = (window.__pageMascotRegistry = window.__pageMascotRegistry || []);
