/* ========== planilla oficial (formato FIBA) ==========
   Algunas ligas piden la hoja física. Esta pantalla arma la planilla con
   los datos ya cargados y sale por "Imprimir / PDF" en una hoja A4.  */
"use strict";

function showOfficialSheet(m) {
  App.screen = "sheet";
  $("#tabbar").classList.add("hidden");
  $("#topbar-info").textContent = "Planilla oficial";
  const root = $("#screen");
  root.innerHTML = "";

  root.append(el("div", { class: "row wrap no-print", style: { marginBottom: "10px" } },
    el("button", { class: "btn primary grow", onclick: () => window.print() }, "🖨️ Imprimir / PDF"),
    el("button", { class: "btn ghost grow", onclick: () => { App.matchId = m.id; showGame(); } }, "Volver")
  ));
  root.append(el("p", { class: "sub no-print" },
    "Se imprime en una hoja A4. Las casillas de faltas usan la notación FIBA: P personal, O ofensiva, U antideportiva, T técnica."));

  root.append(officialSheetNode(m));
}

function officialSheetNode(m) {
  const s = computeStats(m);
  const sheet = el("div", { class: "official-sheet" });

  /* ---- cabecera ---- */
  const head = el("div", { class: "os-head" });
  head.append(
    el("div", { class: "os-title" }, "PLANILLA DE JUEGO"),
    el("div", { class: "os-meta" },
      el("div", null, el("span", null, "Competencia: "), el("b", null, m.comp || "—")),
      el("div", null, el("span", null, "Temporada: "), el("b", null, m.season || "—")),
      el("div", null, el("span", null, "Fecha: "), el("b", null, fmtDate(m.date))),
      el("div", null, el("span", null, "Cuartos de: "), el("b", null, m.quarterLengthMin + " min")))
  );
  sheet.append(head);

  /* ---- marcador y parciales ---- */
  const scoreTbl = el("table", { class: "os-table os-score" });
  const hr = el("tr", null, el("th", null, "Equipo"));
  for (const p of s.partials) hr.append(el("th", null, qLabel(p.q)));
  hr.append(el("th", null, "FINAL"));
  scoreTbl.append(hr);
  for (const t of ["A", "B"]) {
    const tr = el("tr", null, el("td", { class: "os-team" }, m.teams[t].name + teamTag(m.teams[t])));
    for (const p of s.partials) tr.append(el("td", null, String(p[t])));
    tr.append(el("td", null, el("b", null, String(s.score[t]))));
    scoreTbl.append(tr);
  }
  sheet.append(scoreTbl);

  /* ---- equipos ---- */
  for (const t of ["A", "B"]) sheet.append(teamSheetBlock(m, t, s));

  /* ---- anotación corrida ---- */
  sheet.append(el("div", { class: "os-section" }, "ANOTACIÓN CORRIDA"));
  sheet.append(runningScoreTable(m));

  /* ---- firmas ---- */
  const sign = el("div", { class: "os-signs" });
  for (const who of ["Anotador", "Árbitro principal", "Capitán " + m.teams.A.name, "Capitán " + m.teams.B.name]) {
    sign.append(el("div", { class: "os-sign" }, el("div", { class: "os-line" }), el("div", null, who)));
  }
  sheet.append(sign);
  sheet.append(el("div", { class: "os-foot" }, "Generada con Quinteto · no reemplaza la planilla oficial de la liga si esta exige su propio formato."));
  return sheet;
}

function teamTag(team) {
  const bits = [team.category, GENDER_SHORT[team.gender]].filter(Boolean);
  return bits.length ? " (" + bits.join(" ") + ")" : "";
}

/* bloque de un equipo: plantel, faltas casilla por casilla, minutos y puntos */
function teamSheetBlock(m, t, s) {
  const box = el("div");
  const half = qm => qm <= 2 ? 1 : 2;
  const tos = s.timeouts[t][1] + s.timeouts[t][2];
  box.append(el("div", { class: "os-section" },
    (t === "A" ? "EQUIPO A · " : "EQUIPO B · ") + m.teams[t].name + teamTag(m.teams[t]) +
    "  —  Minutos pedidos: " + tos + "  —  Faltas de equipo por cuarto: " +
    [1, 2, 3, 4].map(q => qLabel(q) + ": " + (s.teamFoulsQ[q]?.[t] || 0)).join("  ")));

  const tbl = el("table", { class: "os-table" });
  tbl.append(el("tr", null,
    el("th", null, "N°"), el("th", { class: "os-name" }, "Apellido y nombre"), el("th", null, "Pos"),
    el("th", { colspan: 5 }, "Faltas"),
    el("th", null, "Min"), el("th", null, "Pts"), el("th", null, "Obs.")));

  const byPlayer = {};
  for (const ev of m.events) {
    if (ev.type !== "foul" || ev.team !== t) continue;
    (byPlayer[ev.playerId] = byPlayer[ev.playerId] || []).push(ev.foulType || "P");
  }

  const players = [...m.teams[t].players].sort((a, b) => (+a.number || 0) - (+b.number || 0));
  for (const p of players) {
    const l = s.players[t][p.id] || blankLine();
    const fouls = byPlayer[p.id] || [];
    const starter = m.starters[t].includes(p.id);
    const tr = el("tr", null,
      el("td", null, p.number),
      el("td", { class: "os-name" }, p.name + (starter ? " *" : "")),
      el("td", null, p.pos || ""));
    for (let i = 0; i < 5; i++) {
      tr.append(el("td", { class: "os-foul" }, fouls[i] || ""));
    }
    const st = foulStatus(l);
    tr.append(
      el("td", null, l.secs ? fmtClock(l.secs) : ""),
      el("td", null, l.pts ? String(l.pts) : ""),
      el("td", { class: "os-obs" }, st.out ? "EX" : (fouls.length > 5 ? "+" + (fouls.length - 5) : "")));
    tbl.append(tr);
  }

  const tot = s.team[t];
  tbl.append(el("tr", { class: "os-tot" },
    el("td", { colspan: 3 }, "TOTALES"),
    el("td", { colspan: 5 }, tot.foul + (tot.foul === 1 ? " falta" : " faltas")),
    el("td", null, ""), el("td", null, el("b", null, String(tot.pts))), el("td", null, "")));
  box.append(tbl);
  box.append(el("div", { class: "os-note" }, "* quinteto inicial · EX = excluido"));
  return box;
}

/* anotación corrida: cada canasta con el número del anotador */
function runningScoreTable(m) {
  const rows = { A: [], B: [] };
  let a = 0, b = 0;
  for (const ev of m.events) {
    const pts = evPoints(ev);
    if (!pts) continue;
    if (ev.team === "A") a += pts; else b += pts;
    const p = playerById(m, ev.team, ev.playerId);
    rows[ev.team].push({
      score: ev.team === "A" ? a : b,
      num: p ? p.number : "?",
      q: ev.quarter,
      kind: ev.type === "ft" ? "TL" : pts + "P"
    });
  }
  const tbl = el("table", { class: "os-table os-run" });
  tbl.append(el("tr", null,
    el("th", { colspan: 3 }, m.teams.A.name),
    el("th", { colspan: 3 }, m.teams.B.name)));
  const n = Math.max(rows.A.length, rows.B.length);
  if (!n) {
    tbl.append(el("tr", null, el("td", { colspan: 6 }, "Sin anotaciones registradas.")));
    return tbl;
  }
  for (let i = 0; i < n; i++) {
    const ra = rows.A[i], rb = rows.B[i];
    tbl.append(el("tr", null,
      el("td", null, ra ? String(ra.score) : ""),
      el("td", null, ra ? "#" + ra.num : ""),
      el("td", null, ra ? ra.kind + " " + qLabel(ra.q) : ""),
      el("td", null, rb ? String(rb.score) : ""),
      el("td", null, rb ? "#" + rb.num : ""),
      el("td", null, rb ? rb.kind + " " + qLabel(rb.q) : "")));
  }
  return tbl;
}
