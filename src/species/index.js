import { classic } from "./classic.js";
import { square } from "./square.js";
import { circle } from "./circle.js";
import { ghost } from "./ghost.js";
import { magnetic } from "./magnetic.js";
import { robot } from "./robot.js";
import { babyDino } from "./baby-dino.js";
import { slime } from "./slime.js";
import { cacto } from "./cacto.js";
import { ufo } from "./ufo.js";
import { fishBubble } from "./fish-in-bubble.js";

// feetRatio: fração da altura da caixa (de cima pra baixo) onde fica a
// "linha dos pés" de cada espécie — usada no lugar do 38/44 fixo do
// bichinho clássico (cujas pernas terminam a ~86% da altura). O square
// e o circle ocupam a caixa quase inteira (sem pernas destacadas),
// então os "pés" ficam bem na base (100%), senão afundariam
// visualmente no elemento em que pisam.
export var SPECIES = {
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
