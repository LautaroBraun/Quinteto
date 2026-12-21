/* ========== estado y persistencia ========== */
"use strict";

const DB_KEY = "quinteto.db.v1";

const App = {
  db: null,
  matchId: null,       // partido abierto
  tab: "game",         // pestaña activa en partido
  ui: {}               // estado efímero de la UI
};

function defaultDB() {
  return { savedTeams: [], matches: [], trainings: [], myTeamId: null, settings: defaultSettings() };
}

/* preferencias de uso (todas con un valor por defecto sensato) */
function defaultSettings() {
  return {
    chains: true,        // preguntar rebote/asistencia/libres encadenados
    autoBackup: true,    // bajar el backup solo al terminar un partido
    keepAwake: true      // mantener la pantalla encendida en vivo
  };
}

function settings() {
  if (!App.db.settings) App.db.settings = defaultSettings();
  return App.db.settings;
}

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    App.db = raw ? JSON.parse(raw) : defaultDB();
  } catch (e) {
    console.error("Error al leer datos guardados", e);
    App.db = defaultDB();
  }
  if (!App.db.savedTeams) App.db.savedTeams = [];
  if (!App.db.matches) App.db.matches = [];
  if (!App.db.trainings) App.db.trainings = [];
  App.db.settings = Object.assign(defaultSettings(), App.db.settings || {});
}

function saveDB() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(App.db));
  } catch (e) {
    console.error("No se pudo guardar", e);
    toast("⚠️ No se pudo guardar (almacenamiento lleno)");
  }
}

function curMatch() {
  return App.db.matches.find(m => m.id === App.matchId) || null;
}

/* ---- equipos guardados ---- */
function upsertSavedTeam(team) {
  const i = App.db.savedTeams.findIndex(t => t.id === team.id);
  if (i >= 0) App.db.savedTeams[i] = team; else App.db.savedTeams.push(team);
  saveDB();
}

/* ---- partidos ---- */
/* temporada por defecto: la última usada, o el año en curso */
function defaultSeason() {
  const last = [...App.db.matches].reverse().find(m => m.season);
  return last ? last.season : String(new Date().getFullYear());
}

const COMPETITIONS = ["Liga", "Torneo", "Amistoso", "Final", "Otro"];

function newMatch() {
  const m = {
    id: uid(),
    date: Date.now(),
    status: "setup",            // setup | live | finished
    season: defaultSeason(),    // agrupa el historial (ej: "2026")
    comp: "Liga",               // competencia
    videoStart: null,           // ms reales del inicio de la grabación
    quarterLengthMin: 10,
    otLengthMin: 5,
    attackRight: true,          // A ataca a la derecha en Q1/Q2
    teams: {
      A: { name: "", color: "#e8622c", emoji: "", savedTeamId: null, players: [] },
      B: { name: "", color: "#3b82f6", emoji: "", savedTeamId: null, players: [] }
    },
    starters: { A: [], B: [] },
    quarter: 1,
    clockSec: 10 * 60,
    running: false,
    events: [],
    seq: 0
  };
  App.db.matches.push(m);
  App.matchId = m.id;
  saveDB();
  return m;
}

function deleteMatch(id) {
  App.db.matches = App.db.matches.filter(m => m.id !== id);
  if (App.matchId === id) App.matchId = null;
  saveDB();
}

/* jugador: {id, number, name, pos, year, photo} */
function makePlayer(number, name) {
  return {
    id: uid(), number: String(number).trim(), name: String(name).trim(),
    pos: "", year: "", photo: null
  };
}

/* posiciones para la ficha del jugador */
const POSITIONS = [
  ["1", "Base"], ["2", "Escolta"], ["3", "Alero"], ["4", "Ala-pívot"], ["5", "Pívot"]
];
function posName(code) {
  const p = POSITIONS.find(x => x[0] === code);
  return p ? p[1] : "";
}

/* clave estable de un jugador entre partidos (sobrevive a cambios de plantel) */
function playerKey(p) {
  return String(p.number) + "·" + String(p.name || "").trim().toLowerCase();
}

function playerById(match, team, pid) {
  return match.teams[team].players.find(p => p.id === pid) || null;
}

function playerLabel(match, team, pid) {
  const p = playerById(match, team, pid);
  return p ? "#" + p.number + " " + p.name : "¿?";
}

/* ---- tiempo de juego ---- */
function quarterLenSec(match, q) {
  return (q <= 4 ? match.quarterLengthMin : match.otLengthMin) * 60;
}

/* segundos de juego transcurridos desde el inicio hasta (quarter, clockSec restante) */
function gameElapsedAt(match, quarter, clockSec) {
  let t = 0;
  for (let q = 1; q < quarter; q++) t += quarterLenSec(match, q);
  return t + (quarterLenSec(match, quarter) - clockSec);
}

function gameElapsedNow(match) {
  return gameElapsedAt(match, match.quarter, match.clockSec);
}

/* ---- eventos ----
   Tipos: shot (x,y,pts,made) · ft (made) · ast · rob · per · tap ·
          reb_o · reb_d · foul (foulType, drawnId) · timeout · sub (inId,outId)
   ev.ts = hora real del registro: sirve para encontrar la jugada en el video. */
function addEvent(match, ev) {
  ev.id = uid();
  ev.seq = ++match.seq;
  ev.quarter = ev.quarter ?? match.quarter;
  ev.clock = ev.clock ?? match.clockSec;
  ev.ts = ev.ts ?? Date.now();
  match.events.push(ev);
  saveDB();
  buzz();
  return ev;
}

/* feedback táctil al registrar (donde el navegador lo soporte) */
function buzz() {
  if (navigator.vibrate) { try { navigator.vibrate(25); } catch (e) { } }
}

function removeEvent(match, evId) {
  match.events = match.events.filter(e => e.id !== evId);
  saveDB();
}

function eventById(match, evId) {
  return match.events.find(e => e.id === evId) || null;
}

/* quinteto en cancha de cada equipo justo despues de aplicar los eventos
   hasta 'uptoSeq' (Infinity = estado actual). Derivado de titulares + cambios. */
function lineupsAt(match, uptoSeq) {
  const on = { A: new Set(match.starters.A), B: new Set(match.starters.B) };
  for (const ev of match.events) {
    if (ev.seq > uptoSeq) break;
    if (ev.type === "sub") {
      on[ev.team].delete(ev.outId);
      on[ev.team].add(ev.inId);
    }
  }
  return on;
}

/* ---- export / import ---- */
function backupName() {
  const my = myTeam();
  const who = my && my.name ? my.name.replace(/[^\w\-]+/g, "-").toLowerCase() + "-" : "";
  return "quinteto-" + who + new Date().toISOString().slice(0, 10) + ".json";
}

function exportAll() {
  App.db.backupMark = finishedCount();
  App.db.backupAt = Date.now();
  downloadFile(backupName(), JSON.stringify(App.db, null, 2), "application/json");
  saveDB();
  toast("Backup exportado 📦");
}

/* Copia de seguridad automática al cerrar un partido o entrenamiento.
   Intenta el menú de compartir del celular (así podés mandarla a tu propio
   WhatsApp o guardarla en Drive); si no está, baja el archivo. */
async function autoBackup(reason) {
  if (!settings().autoBackup) return false;
  const json = JSON.stringify(App.db);
  const name = backupName();
  App.db.backupMark = finishedCount();
  App.db.backupAt = Date.now();
  saveDB();

  try {
    const file = new File([json], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Backup de Quinteto" });
      toast("📦 Copia de seguridad guardada");
      return true;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return false;   // el usuario canceló
  }
  downloadFile(name, json, "application/json");
  toast("📦 Copia de seguridad descargada" + (reason ? " · " + reason : ""));
  return true;
}

/* días desde el último backup (null si nunca) */
function daysSinceBackup() {
  if (!App.db.backupAt) return null;
  return Math.floor((Date.now() - App.db.backupAt) / 86400000);
}

/* partidos + entrenamientos terminados (para el recordatorio de backup) */
function finishedCount() {
  return App.db.matches.filter(m => m.status === "finished").length +
    App.db.trainings.filter(t => t.status === "finished").length;
}

function pendingBackup() {
  return finishedCount() - (App.db.backupMark || 0);
}

function importAll(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || !Array.isArray(data.matches)) throw new Error("formato inválido");
      App.db = data;
      if (!App.db.savedTeams) App.db.savedTeams = [];
      if (!App.db.trainings) App.db.trainings = [];
      App.db.settings = Object.assign(defaultSettings(), App.db.settings || {});
      saveDB();
      App.matchId = null;
      showHome();
      toast("Datos importados ✔");
    } catch (e) {
      toast("⚠️ Archivo inválido");
    }
  };
  reader.readAsText(file);
}
