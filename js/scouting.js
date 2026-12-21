/* ========== mapa de tiros de la temporada e informe del rival ==========
   Un tiro suelto no dice nada; 300 tiros sí. Estas dos pantallas juntan
   los tiros de todos los partidos llevándolos al mismo aro.          */
"use strict";

/* tiros de un equipo (A = el mío, B = el rival) en varios partidos,
   todos espejados al aro izquierdo y con la clave del jugador. */
function shotsAcross(matches, side) {
  const out = [];
  for (const m of matches) {
    const byId = {};
    for (const p of m.teams[side].players) byId[p.id] = p;
    for (const sh of allShots(m)) {
      if (sh.team !== side) continue;
      const p = byId[sh.playerId];
      out.push({
        ...mirrorToLeft(sh),
        key: p ? playerKey(p) : "?",
        number: p ? p.number : "?",
        name: p ? p.name : "¿?",
        matchDate: m.date,
        rival: m.teams.B.name
      });
    }
  }
  return out;
}

/* lista de jugadores presentes en un conjunto de tiros */
function shooters(shots) {
  const by = {};
  for (const s of shots) {
    if (!by[s.key]) by[s.key] = { key: s.key, number: s.number, name: s.name, att: 0, made: 0 };
    by[s.key].att++;
    if (s.made) by[s.key].made++;
  }
  return Object.values(by).sort((a, b) => b.att - a.att);
}

/* ---- bloque reutilizable: media cancha + zonas ----
   El mapa de calor se enciende solo cuando hay tiros suficientes: con
   cuatro tiros pinta media cancha de verde y engaña más de lo que explica. */
const HEAT_MIN_SHOTS = 12;

function halfCourtBlock(shots, color, opts) {
  opts = opts || {};
  const box = el("div");
  let heat = opts.heat !== undefined ? opts.heat : shots.length >= HEAT_MIN_SHOTS;

  const wrap = el("div", { class: "court-wrap half" });
  const draw = () => {
    wrap.innerHTML = "";
    const svg = createHalfCourtSVG(color);
    if (heat) drawHeatZones(svg, null, shots);
    for (const s of shots) {
      addShotDot(svg.shotsLayer, s, color, {
        r: 0.26,
        title: (s.made ? "✔ " : "✗ ") + s.pts + "P · #" + s.number + " " + s.name +
          (s.matchDate ? " · " + fmtDate(s.matchDate) : "")
      });
    }
    wrap.append(svg);
  };
  draw();

  if (shots.length) {
    const bar = el("div", { class: "row", style: { justifyContent: "center", marginBottom: "6px" } },
      el("button", {
        class: "btn small" + (heat ? " primary" : ""),
        onclick: e => {
          heat = !heat;
          e.target.className = "btn small" + (heat ? " primary" : "");
          draw();
        }
      }, "🔥 Mapa de calor"),
      el("span", { class: "sub", style: { margin: 0 } },
        shots.filter(s => s.made).length + "/" + shots.length + " · " +
        fmtPct(shots.filter(s => s.made).length, shots.length)));
    box.append(bar);
  }
  box.append(wrap);

  const zs = zoneStats(shots);
  const grid = el("div", { class: "zone-grid" });
  for (const [key, name] of Object.entries(ZONE_NAMES)) {
    const z = zs[key];
    grid.append(el("div", { class: "zone-box" },
      el("div", { class: "z-pct", style: { color: z.att ? heatColor(z.made / z.att) : "var(--muted)" } }, fmtPct(z.made, z.att)),
      el("div", { class: "z-name" }, name + " · " + z.made + "/" + z.att)
    ));
  }
  box.append(grid);
  return box;
}

/* ========== mapa de tiros acumulado de mi equipo ========== */
function showSeasonShots() {
  App.screen = "seasonshots";
  App.matchId = null;
  App.trainingId = null;
  $("#tabbar").classList.add("hidden");
  $("#topbar-info").textContent = "Tiros de la temporada";

  const root = $("#screen");
  root.innerHTML = "";
  const my = myTeam();
  const f = App.ui.seasonShots = App.ui.seasonShots || { key: null };

  const matches = myMatchesInSeason().filter(m => m.status === "finished");
  root.append(el("h1", null, "Tiros de la temporada"));
  root.append(el("p", { class: "sub" },
    matches.length + (matches.length === 1 ? " partido" : " partidos") +
    " · todos los tiros llevados al mismo aro, para ver de dónde vive el equipo."));

  const all = shotsAcross(matches, "A");
  if (!all.length) {
    root.append(el("div", { class: "card sub" }, "Todavía no hay tiros registrados en partidos terminados."));
    root.append(el("button", { class: "btn ghost big", onclick: showHome }, "Volver"));
    return;
  }

  /* filtro por jugador */
  const list = shooters(all);
  const row = el("div", { class: "filters" });
  row.append(el("button", {
    class: "btn small" + (f.key ? "" : " active"),
    onclick: () => { f.key = null; showSeasonShots(); }
  }, "Equipo"));
  for (const sh of list) {
    row.append(el("button", {
      class: "btn small" + (f.key === sh.key ? " active" : ""),
      onclick: () => { f.key = f.key === sh.key ? null : sh.key; showSeasonShots(); }
    }, "#" + sh.number));
  }
  root.append(row);

  const shots = f.key ? all.filter(s => s.key === f.key) : all;
  const who = f.key ? list.find(x => x.key === f.key) : null;
  root.append(el("h2", null, who ? "#" + who.number + " " + who.name : (my ? my.name : "Equipo")));

  root.append(halfCourtBlock(shots, my ? my.color : "#e8622c"));

  /* ranking de tiradores */
  if (!f.key && list.length > 1) {
    root.append(el("h2", null, "Quién tira y con qué efectividad"));
    const card = el("div", { class: "card" });
    for (const sh of list) {
      card.append(el("div", { class: "list-item" },
        el("div", { class: "grow" }, el("b", null, "#" + sh.number + " " + sh.name),
          el("div", { class: "sub", style: { margin: 0 } }, sh.made + "/" + sh.att + " tiros de campo")),
        el("b", { style: { color: heatColor(sh.made / sh.att) } }, fmtPct(sh.made, sh.att))
      ));
    }
    root.append(card);
  }

  root.append(el("button", { class: "btn ghost big", style: { marginTop: "12px" }, onclick: showHome }, "Volver"));
}

/* ========== informe del rival ==========
   Todo lo que sabemos de un rival juntando los partidos jugados. */
function showRivalReport(rivalName) {
  App.screen = "rival";
  App.matchId = null;
  App.trainingId = null;
  $("#tabbar").classList.add("hidden");
  $("#topbar-info").textContent = "Informe del rival";

  const root = $("#screen");
  root.innerHTML = "";
  const key = rivalName.trim().toLowerCase();
  const matches = App.db.matches
    .filter(m => m.status === "finished" && matchOfActiveTeam(m) && m.teams.B.name.trim().toLowerCase() === key)
    .sort((a, b) => a.date - b.date);

  root.append(el("h1", null, rivalName));
  if (!matches.length) {
    root.append(el("div", { class: "card sub" }, "No hay partidos terminados contra este rival."));
    root.append(el("button", { class: "btn ghost big", onclick: showHome }, "Volver"));
    return;
  }
  const color = matches[matches.length - 1].teams.B.color || "#3b82f6";

  /* resultados */
  let w = 0, l = 0, e = 0, pf = 0, pc = 0;
  for (const m of matches) {
    const s = computeStats(m);
    pf += s.score.A; pc += s.score.B;
    if (s.score.A > s.score.B) w++; else if (s.score.A < s.score.B) l++; else e++;
  }
  root.append(el("p", { class: "sub" },
    matches.length + (matches.length === 1 ? " partido jugado" : " partidos jugados") + " · " +
    w + "G-" + l + "P" + (e ? "-" + e + "E" : "") + " · promedio " +
    (pf / matches.length).toFixed(0) + "–" + (pc / matches.length).toFixed(0)));

  const hist = el("div", { class: "card" });
  for (const m of [...matches].reverse()) {
    const s = computeStats(m);
    const won = s.score.A > s.score.B;
    hist.append(el("div", { class: "list-item" },
      el("b", { style: { color: won ? "var(--ok)" : s.score.A === s.score.B ? "var(--muted)" : "var(--bad)" } },
        won ? "G" : s.score.A === s.score.B ? "E" : "P"),
      el("div", { class: "grow", style: { cursor: "pointer" }, onclick: () => { App.matchId = m.id; showGame(); } },
        el("b", null, s.score.A + " – " + s.score.B),
        el("div", { class: "sub", style: { margin: 0 } }, fmtDate(m.date) + (m.comp ? " · " + m.comp : ""))),
      el("span", { class: "sub", style: { margin: 0 } }, "ver ›")
    ));
  }
  root.append(hist);

  /* sus jugadores */
  const acc = {};
  for (const m of matches) {
    const s = computeStats(m);
    for (const p of m.teams.B.players) {
      const li = s.players.B[p.id];
      if (!li) continue;
      if (li.pts === 0 && !fgLine(li).a && !li.reb_o && !li.reb_d) continue;
      const k = playerKey(p);
      if (!acc[k]) acc[k] = { number: p.number, name: p.name, g: 0, pts: 0, reb: 0, ast: 0, p3m: 0, fgm: 0, fga: 0 };
      const a = acc[k];
      const fg = fgLine(li);
      a.g++; a.pts += li.pts; a.reb += li.reb_o + li.reb_d; a.ast += li.ast;
      a.p3m += li.p3m; a.fgm += fg.m; a.fga += fg.a;
    }
  }
  const danger = Object.values(acc).sort((a, b) => b.pts / b.g - a.pts / a.g);
  if (danger.length) {
    root.append(el("h2", null, "A quién marcar"));
    const card = el("div", { class: "card" });
    const wrap = el("div", { class: "tbl-wrap" });
    const tbl = el("table", { class: "stats" });
    tbl.append(el("tr", null, ["Jugador", "PJ", "PTS", "REB", "AST", "3P", "% campo"].map(h => el("th", null, h))));
    for (const a of danger) {
      tbl.append(el("tr", null,
        el("td", null, "#" + a.number + " " + a.name),
        el("td", null, String(a.g)),
        el("td", null, el("b", null, (a.pts / a.g).toFixed(1))),
        el("td", null, (a.reb / a.g).toFixed(1)),
        el("td", null, (a.ast / a.g).toFixed(1)),
        el("td", null, (a.p3m / a.g).toFixed(1)),
        el("td", null, fmtPct(a.fgm, a.fga))
      ));
    }
    wrap.append(tbl);
    card.append(wrap);
    root.append(card);
  }

  /* de dónde tiran */
  const shots = shotsAcross(matches, "B");
  if (shots.length) {
    root.append(el("h2", null, "De dónde te lastiman"));
    root.append(halfCourtBlock(shots, color));
    const zs = zoneStats(shots);
    const best = Object.entries(zs)
      .filter(([, z]) => z.att >= 3)
      .sort((a, b) => (b[1].made / b[1].att) - (a[1].made / a[1].att))[0];
    if (best) {
      root.append(el("div", { class: "card sub", style: { marginTop: "8px" } },
        "Su mejor zona: " + ZONE_NAMES[best[0]] + " (" + best[1].made + "/" + best[1].att + " · " +
        fmtPct(best[1].made, best[1].att) + "). Ahí conviene cerrarles el camino."));
    }
  }

  root.append(el("button", { class: "btn ghost big", style: { marginTop: "12px" }, onclick: showHome }, "Volver"));
}
