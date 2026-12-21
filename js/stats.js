/* ========== motor de estadísticas ==========
   Todo se recalcula desde los eventos (event sourcing): borrar o
   corregir cualquier acción deja las estadísticas consistentes.     */
"use strict";

function blankLine() {
  return {
    pts: 0,
    p2m: 0, p2a: 0, p3m: 0, p3a: 0, ftm: 0, fta: 0,
    reb_o: 0, reb_d: 0, ast: 0, rob: 0, per: 0, tap: 0, foul: 0,
    recv: 0,                       // faltas recibidas (entran en la valoración)
    fT: 0, fU: 0, fO: 0,           // técnicas · antideportivas · ofensivas
    plusminus: 0, secs: 0
  };
}

/* tipos de falta (FIBA). El valor es lo que se guarda en ev.foulType. */
const FOUL_TYPES = [
  ["P", "Personal", "🟨"],
  ["O", "Ofensiva", "🔶"],
  ["U", "Antideportiva", "🟧"],
  ["T", "Técnica", "🟦"]
];
function foulTypeName(code) {
  const f = FOUL_TYPES.find(x => x[0] === (code || "P"));
  return f ? f[1] : "Personal";
}
function foulTypeIcon(code) {
  const f = FOUL_TYPES.find(x => x[0] === (code || "P"));
  return f ? f[2] : "🟨";
}

/* ¿el jugador queda excluido? 5 faltas, 2 técnicas, 2 antideportivas o 1+1 */
function foulStatus(l) {
  if (l.fU >= 2) return { out: true, reason: "2 antideportivas · descalificado" };
  if (l.fT >= 2) return { out: true, reason: "2 técnicas · descalificado" };
  if (l.fU >= 1 && l.fT >= 1) return { out: true, reason: "técnica + antideportiva · descalificado" };
  if (l.foul >= 5) return { out: true, reason: "5 faltas · debe salir" };
  return { out: false, reason: "" };
}

/* puntos que suma un evento */
function evPoints(ev) {
  if (ev.type === "shot" && ev.made) return ev.pts === 3 ? 3 : 2;
  if (ev.type === "ft" && ev.made) return 1;
  return 0;
}

/* Estadísticas completas del partido.
   Devuelve { players: {A:{pid:line}, B:{...}}, team: {A:line,B:line},
              score:{A,B}, partials:[{q, A, B}], run:{team,pts}|null } */
function computeStats(match) {
  const players = { A: {}, B: {} };
  for (const t of ["A", "B"]) {
    for (const p of match.teams[t].players) players[t][p.id] = blankLine();
  }
  const line = (t, pid) => {
    if (!players[t][pid]) players[t][pid] = blankLine(); // jugador borrado: no rompe
    return players[t][pid];
  };

  const score = { A: 0, B: 0 };
  const partials = {};
  const addPts = (team, q, pts) => {
    score[team] += pts;
    if (!partials[q]) partials[q] = { A: 0, B: 0 };
    partials[q][team] += pts;
  };

  /* quintetos y minutos */
  const on = { A: new Set(match.starters.A), B: new Set(match.starters.B) };
  const lastIn = {};   // pid -> tiempo de juego en el que entró
  for (const t of ["A", "B"]) for (const pid of on[t]) lastIn[pid] = 0;

  const events = match.events;   // ya están en orden de seq
  let lastScorer = null, runPts = 0;

  /* faltas de equipo por cuarto y minutos pedidos por mitad */
  const teamFoulsQ = {};
  const timeouts = { A: { 1: 0, 2: 0 }, B: { 1: 0, 2: 0 } };
  const halfOf = q => q <= 2 ? 1 : 2;

  for (const ev of events) {
    const t = ev.team, opp = t === "A" ? "B" : "A";
    const gt = gameElapsedAt(match, ev.quarter, ev.clock);

    if (ev.type === "sub") {
      if (on[t].has(ev.outId)) {
        const l = line(t, ev.outId);
        l.secs += Math.max(0, gt - (lastIn[ev.outId] ?? 0));
        on[t].delete(ev.outId);
      }
      on[t].add(ev.inId);
      lastIn[ev.inId] = gt;
      continue;
    }

    if (ev.type === "timeout") {
      timeouts[t][halfOf(ev.quarter)]++;
      continue;
    }

    const l = ev.playerId ? line(t, ev.playerId) : null;
    let pts = 0;

    switch (ev.type) {
      case "shot":
        if (ev.pts === 3) { l.p3a++; if (ev.made) { l.p3m++; pts = 3; } }
        else { l.p2a++; if (ev.made) { l.p2m++; pts = 2; } }
        break;
      case "ft":
        l.fta++; if (ev.made) { l.ftm++; pts = 1; }
        break;
      case "ast": l.ast++; break;
      case "rob": l.rob++; break;
      case "per": l.per++; break;
      case "tap": l.tap++; break;
      case "reb_o": l.reb_o++; break;
      case "reb_d": l.reb_d++; break;
      case "foul": {
        l.foul++;
        const ft = ev.foulType || "P";
        if (ft === "T") l.fT++;
        else if (ft === "U") l.fU++;
        else if (ft === "O") l.fO++;
        if (!teamFoulsQ[ev.quarter]) teamFoulsQ[ev.quarter] = { A: 0, B: 0 };
        teamFoulsQ[ev.quarter][t]++;
        /* falta recibida: se le acredita al jugador del otro equipo */
        if (ev.drawnId) line(opp, ev.drawnId).recv++;
        break;
      }
    }

    if (pts > 0) {
      l.pts += pts;
      addPts(t, ev.quarter, pts);
      for (const pid of on[t]) line(t, pid).plusminus += pts;
      for (const pid of on[opp]) line(opp, pid).plusminus -= pts;
      /* corridas */
      if (lastScorer === t) runPts += pts;
      else { lastScorer = t; runPts = pts; }
    }
  }

  /* cerrar minutos al tiempo actual (o al final si terminó) */
  const endT = match.status === "finished"
    ? gameElapsedAt(match, match.quarter, 0)
    : gameElapsedNow(match);
  for (const t of ["A", "B"]) {
    for (const pid of on[t]) {
      line(t, pid).secs += Math.max(0, endT - (lastIn[pid] ?? 0));
    }
  }

  /* totales de equipo */
  const team = { A: blankLine(), B: blankLine() };
  for (const t of ["A", "B"]) {
    for (const l of Object.values(players[t])) {
      for (const k of Object.keys(team[t])) team[t][k] += l[k];
    }
  }

  /* lista de parciales ordenada Q1..Q4, PR... */
  const qMax = Math.max(4, ...Object.keys(partials).map(Number), match.quarter);
  const partialList = [];
  for (let q = 1; q <= qMax; q++) {
    partialList.push({ q, A: partials[q]?.A ?? 0, B: partials[q]?.B ?? 0 });
  }

  const run = (runPts >= 6 && match.status !== "finished")
    ? { team: lastScorer, pts: runPts } : null;

  return { players, team, score, partials: partialList, run, teamFoulsQ, timeouts };
}

/* límite de minutos por mitad (FIBA: 2 en la primera, 3 en la segunda) */
function timeoutLimit(half) { return half === 1 ? 2 : 3; }

/* estadísticas avanzadas de un equipo a partir de su línea total */
function advancedTeam(tot, elapsedSec) {
  const fga = tot.p2a + tot.p3a;
  const fgm = tot.p2m + tot.p3m;
  const efg = fga ? (fgm + 0.5 * tot.p3m) / fga : 0;
  const poss = fga - tot.reb_o + tot.per + 0.44 * tot.fta;
  const ppp = poss > 0 ? tot.pts / poss : 0;
  const pace = elapsedSec > 0 ? poss * (40 * 60) / elapsedSec : 0;
  return { efg, poss, ppp, pace };
}

/* valoración PIR (FIBA): suma las faltas recibidas y resta las cometidas.
   No incluye "tapas recibidas" porque no se registran. */
function pir(l) {
  return l.pts + l.reb_o + l.reb_d + l.ast + l.rob + l.tap + (l.recv || 0)
    - ((l.p2a - l.p2m) + (l.p3a - l.p3m) + (l.fta - l.ftm) + l.per + l.foul);
}

/* ---------- quintetos y on/off ----------
   Corta el partido en tramos donde ningún equipo cambió de quinteto y
   acumula el parcial de cada tramo. Es la base del rendimiento por
   quinteto y del on/off de cada jugador.                                */
function lineupSegments(match) {
  const on = { A: new Set(match.starters.A), B: new Set(match.starters.B) };
  const endT = match.status === "finished"
    ? gameElapsedAt(match, match.quarter, 0)
    : gameElapsedNow(match);

  const segs = [];
  let t0 = 0, ptsA = 0, ptsB = 0;
  const push = t1 => {
    const secs = Math.max(0, t1 - t0);
    if (secs > 0 || ptsA || ptsB) {
      segs.push({ A: [...on.A], B: [...on.B], secs, ptsA, ptsB });
    }
  };

  for (const ev of match.events) {
    const gt = gameElapsedAt(match, ev.quarter, ev.clock);
    if (ev.type === "sub") {
      push(gt);
      t0 = gt; ptsA = 0; ptsB = 0;
      on[ev.team].delete(ev.outId);
      on[ev.team].add(ev.inId);
      continue;
    }
    const pts = evPoints(ev);
    if (!pts) continue;
    if (ev.team === "A") ptsA += pts; else ptsB += pts;
  }
  push(endT);
  return segs;
}

/* rendimiento de cada quinteto de un equipo (ordenado por minutos) */
function lineupRows(match, team) {
  const segs = lineupSegments(match);
  const byKey = {};
  for (const s of segs) {
    const pids = [...s[team]].sort();
    if (pids.length !== 5) continue;                 // tramos incompletos: se ignoran
    const key = pids.join("|");
    if (!byKey[key]) byKey[key] = { pids, secs: 0, pf: 0, pa: 0 };
    const r = byKey[key];
    r.secs += s.secs;
    r.pf += team === "A" ? s.ptsA : s.ptsB;
    r.pa += team === "A" ? s.ptsB : s.ptsA;
  }
  return Object.values(byKey)
    .map(r => ({ ...r, net: r.pf - r.pa, per10: r.secs > 0 ? (r.pf - r.pa) * 600 / r.secs : 0 }))
    .sort((a, b) => b.secs - a.secs);
}

/* on/off: parcial del equipo con el jugador en cancha y sin él */
function onOffRows(match, team) {
  const segs = lineupSegments(match);
  const out = {};
  for (const p of match.teams[team].players) {
    out[p.id] = { on: { secs: 0, pf: 0, pa: 0 }, off: { secs: 0, pf: 0, pa: 0 } };
  }
  for (const s of segs) {
    const set = new Set(s[team]);
    const pf = team === "A" ? s.ptsA : s.ptsB;
    const pa = team === "A" ? s.ptsB : s.ptsA;
    for (const p of match.teams[team].players) {
      const slot = out[p.id][set.has(p.id) ? "on" : "off"];
      slot.secs += s.secs; slot.pf += pf; slot.pa += pa;
    }
  }
  /* neto cada 10 minutos para poder comparar con minutos distintos */
  for (const r of Object.values(out)) {
    for (const k of ["on", "off"]) {
      r[k].net = r[k].pf - r[k].pa;
      r[k].per10 = r[k].secs > 0 ? r[k].net * 600 / r[k].secs : 0;
    }
    r.diff = r.on.per10 - r.off.per10;
  }
  return out;
}

function fgLine(l) {
  const m = l.p2m + l.p3m, a = l.p2a + l.p3a;
  return { m, a };
}

/* eficiencia por zona para un conjunto de tiros */
function zoneStats(shots) {
  const z = {};
  for (const key of Object.keys(ZONE_NAMES)) z[key] = { made: 0, att: 0 };
  for (const s of shots) {
    const zone = shotZone(s.x, s.y, s.hoopSide);
    z[zone].att++;
    if (s.made) z[zone].made++;
  }
  return z;
}

/* tiros de campo del partido con el aro que correspondía en ese cuarto */
function allShots(match) {
  return match.events
    .filter(e => e.type === "shot")
    .map(e => ({ ...e, hoopSide: attackSide(match, e.team, e.quarter) }));
}
