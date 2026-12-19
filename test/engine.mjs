/* ========== prueba del motor de cálculo ==========
   Carga las funciones puras (geometría + estadísticas) en un sandbox de
   Node y verifica la matemática: minutos, +/-, parciales, quintetos,
   on/off, valoración y detección de triples. Es la red de seguridad de
   todo lo que se recalcula desde los eventos.

   Uso:  node test/engine.mjs                                           */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import vm from "node:vm";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/* ---- sandbox con lo mínimo del navegador ---- */
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  },
  navigator: {},
  toast: () => { },
  myTeam: () => null,
  Math, Date, JSON, Object, Array, Set, Number, String, Boolean, isNaN, parseInt, parseFloat
};
vm.createContext(sandbox);
for (const f of ["js/util.js", "js/geometry.js", "js/store.js", "js/stats.js"]) {
  vm.runInContext(readFileSync(join(ROOT, f), "utf8"), sandbox, { filename: f });
}
const S = sandbox;

/* ---- mini framework ---- */
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log("  ✔ " + name); }
  else { fail++; console.log("  ✘ " + name + (detail !== undefined ? "  → " + detail : "")); }
}
function eq(name, got, want) { check(name + " (" + got + ")", got === want, "esperado " + want); }
function step(name) { console.log("\n▸ " + name); }

/* ---- partido de laboratorio ---- */
function makeMatch() {
  const mk = (n) => ({ id: "p" + n, number: String(n), name: "J" + n, pos: "", year: "", photo: null });
  const A = [4, 5, 6, 7, 8, 9].map(mk);
  const B = [10, 11, 12, 13, 14].map(n => ({ ...mk(n), id: "q" + n }));
  return {
    id: "m1", date: Date.now(), status: "live", season: "2026", comp: "Liga",
    quarterLengthMin: 10, otLengthMin: 5, attackRight: true,
    teams: {
      A: { name: "Leones", color: "#e8622c", players: A },
      B: { name: "Tigres", color: "#3b82f6", players: B }
    },
    starters: { A: A.slice(0, 5).map(p => p.id), B: B.map(p => p.id) },
    quarter: 1, clockSec: 600, running: false, events: [], seq: 0
  };
}

/* agrega un evento con reloj explícito */
function ev(m, e) { return S.addEvent(m, e); }

step("Geometría de la cancha");
check("el centro del arco izquierdo está a 1.575 m", S.hoopPos("left").x === 1.575);
check("un tiro a 1 m del aro no es triple", !S.isThree(2.5, 7.5, "left"));
check("un tiro a 8 m del aro es triple", S.isThree(9.6, 7.5, "left"));
check("la esquina manda sobre el arco (0.9 m del lateral)", S.isThree(2.0, 0.5, "left"));
check("dentro de la recta de esquina no es triple", !S.isThree(2.0, 2.0, "left"));
eq("zona de pintura", S.shotZone(3, 7.5, "left"), "pintura");
eq("zona de media distancia", S.shotZone(5.5, 3.5, "left"), "media");
eq("zona de triple de esquina", S.shotZone(1.5, 0.4, "left"), "esquina");
eq("zona de triple frontal", S.shotZone(9.6, 7.5, "left"), "frontal3");
const mir = S.mirrorToLeft({ x: 26.425, y: 7.5, hoopSide: "right" });
check("el espejo lleva el aro derecho al izquierdo", Math.abs(mir.x - 1.575) < 0.001 && mir.hoopSide === "left", mir.x);

step("Reloj y minutos");
const m = makeMatch();
eq("al inicio del Q1 no transcurrió nada", S.gameElapsedAt(m, 1, 600), 0);
eq("mitad del Q1", S.gameElapsedAt(m, 1, 300), 300);
eq("arranque del Q3 = 20 minutos", S.gameElapsedAt(m, 3, 600), 1200);

step("Puntos, parciales y valoración");
ev(m, { type: "shot", team: "A", playerId: "p4", x: 19.5, y: 7.5, pts: 3, made: true, quarter: 1, clock: 540 });
ev(m, { type: "ast", team: "A", playerId: "p5", quarter: 1, clock: 540 });
ev(m, { type: "shot", team: "A", playerId: "p4", x: 24, y: 7.5, pts: 2, made: false, quarter: 1, clock: 500 });
ev(m, { type: "reb_d", team: "B", playerId: "q10", quarter: 1, clock: 498 });
ev(m, { type: "shot", team: "B", playerId: "q10", x: 4, y: 7.5, pts: 2, made: true, quarter: 1, clock: 480 });
let s = S.computeStats(m);
eq("puntos de A", s.score.A, 3);
eq("puntos de B", s.score.B, 2);
eq("parcial del Q1 de A", s.partials[0].A, 3);
eq("triples intentados de #4", s.players.A.p4.p3a, 1);
eq("dobles intentados de #4", s.players.A.p4.p2a, 1);
eq("asistencia de #5", s.players.A.p5.ast, 1);
eq("rebote defensivo de #10", s.players.B.q10.reb_d, 1);
eq("valoración de #4", S.pir(s.players.A.p4), 3 - 1);   // 3 pts, 1 tiro errado

step("Faltas: tipos, recibidas y exclusión");
ev(m, { type: "foul", team: "A", playerId: "p6", foulType: "U", drawnId: "q11", quarter: 1, clock: 460 });
ev(m, { type: "foul", team: "A", playerId: "p6", foulType: "P", drawnId: "q11", quarter: 1, clock: 440 });
s = S.computeStats(m);
eq("faltas de #6", s.players.A.p6.foul, 2);
eq("antideportivas de #6", s.players.A.p6.fU, 1);
eq("faltas recibidas de #11", s.players.B.q11.recv, 2);
eq("faltas de equipo de A en el Q1", s.teamFoulsQ[1].A, 2);
check("con 2 antideportivas queda descalificado",
  S.foulStatus({ ...S.blankLine(), foul: 2, fU: 2 }).out);
check("técnica + antideportiva también descalifica",
  S.foulStatus({ ...S.blankLine(), foul: 2, fT: 1, fU: 1 }).out);
check("con 4 faltas personales sigue jugando",
  !S.foulStatus({ ...S.blankLine(), foul: 4 }).out);
check("con 5 faltas personales debe salir",
  S.foulStatus({ ...S.blankLine(), foul: 5 }).out);
eq("la falta recibida suma en la valoración",
  S.pir({ ...S.blankLine(), pts: 10, recv: 3 }), 13);

step("Cambios: minutos y +/-");
/* #9 entra por #4 a los 5 minutos del Q1 y B anota 4 puntos después */
ev(m, { type: "sub", team: "A", inId: "p9", outId: "p4", quarter: 1, clock: 300 });
ev(m, { type: "shot", team: "B", playerId: "q12", x: 4, y: 7.5, pts: 2, made: true, quarter: 1, clock: 240 });
ev(m, { type: "shot", team: "B", playerId: "q12", x: 4, y: 7.5, pts: 2, made: true, quarter: 1, clock: 180 });
m.clockSec = 120;   // quedan 2 minutos del Q1
s = S.computeStats(m);
eq("#4 jugó 5 minutos", Math.round(s.players.A.p4.secs), 300);
eq("#9 lleva 3 minutos", Math.round(s.players.A.p9.secs), 180);
eq("#5 jugó todo (8 minutos)", Math.round(s.players.A.p5.secs), 480);
eq("+/- de #4 (no estaba en los 4 puntos de B)", s.players.A.p4.plusminus, 3 - 2);
eq("+/- de #9 (entró y recibió 4)", s.players.A.p9.plusminus, -4);
eq("+/- de #5 (jugó todo)", s.players.A.p5.plusminus, 3 - 6);

step("Quintetos y on/off");
const rows = S.lineupRows(m, "A");
eq("hay dos quintetos distintos de A", rows.length, 2);
const withP4 = rows.find(r => r.pids.includes("p4"));
const withP9 = rows.find(r => r.pids.includes("p9"));
eq("el quinteto inicial jugó 5 minutos", Math.round(withP4.secs), 300);
eq("neto del quinteto inicial", withP4.net, 3 - 2);
eq("neto del segundo quinteto", withP9.net, -4);
const oo = S.onOffRows(m, "A");
eq("con #9 en cancha el equipo está -4", oo.p9.on.net, -4);
eq("sin #9 el equipo estaba +1", oo.p9.off.net, 1);
check("el on/off de #9 es negativo", oo.p9.diff < 0, oo.p9.diff.toFixed(1));

step("Totales de equipo");
eq("puntos totales de A", s.team.A.pts, 3);
eq("puntos totales de B", s.team.B.pts, 6);
eq("faltas totales de A", s.team.A.foul, 2);
eq("faltas recibidas totales de B", s.team.B.recv, 2);
const fg = S.fgLine(s.team.A);
eq("tiros de campo de A", fg.m + "/" + fg.a, "1/2");

step("Avanzadas y corridas");
const adv = S.advancedTeam(s.team.B, 480);
check("B tiene posesiones estimadas", adv.poss > 0, adv.poss.toFixed(1));
check("B tiene puntos por posesión", adv.ppp > 0, adv.ppp.toFixed(2));
const run = S.computeStats(m).run;
check("detecta la corrida de B (6-0 seguidos)", run && run.team === "B" && run.pts >= 6,
  run ? run.team + " " + run.pts : "sin corrida");

step("Borrar un evento recalcula todo");
const last = m.events[m.events.length - 1];
S.removeEvent(m, last.id);
s = S.computeStats(m);
eq("B vuelve a 4 puntos", s.score.B, 4);
eq("el +/- de #9 se ajusta", s.players.A.p9.plusminus, -2);

console.log("\n" + (fail ? "✘" : "✔") + "  " + pass + " verificaciones OK, " + fail + " fallidas\n");
process.exit(fail ? 1 : 0);
