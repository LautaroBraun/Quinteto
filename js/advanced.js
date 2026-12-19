/* ========== análisis avanzado: quintetos y on/off ==========
   Responde las dos preguntas del entrenador: con qué cinco juega mejor
   el equipo y cuánto cambia el partido con cada jugador en cancha.   */
"use strict";

function lineupLabel(m, team, pids) {
  return pids.map(pid => {
    const p = playerById(m, team, pid);
    return p ? "#" + p.number : "?";
  }).join(" ");
}

/* tarjeta de rendimiento por quinteto */
function lineupsCard(m, team) {
  const rows = lineupRows(m, team).filter(r => r.secs >= 30);
  const card = el("div", { class: "card" });
  if (!rows.length) {
    card.append(el("p", { class: "sub", style: { margin: 0 } },
      "Todavía no hay quintetos con minutos suficientes (hacen falta 30 segundos jugados)."));
    return card;
  }

  const wrap = el("div", { class: "tbl-wrap" });
  const tbl = el("table", { class: "stats" });
  tbl.append(el("tr", null, ["Quinteto", "MIN", "A favor", "En contra", "Neto", "Neto/10'"].map(h => el("th", null, h))));
  for (const r of rows) {
    const col = r.net > 0 ? "var(--ok)" : r.net < 0 ? "var(--bad)" : "var(--muted)";
    tbl.append(el("tr", null,
      el("td", { title: r.pids.map(pid => playerLabel(m, team, pid)).join(" · ") }, lineupLabel(m, team, r.pids)),
      el("td", null, fmtClock(r.secs)),
      el("td", null, String(r.pf)),
      el("td", null, String(r.pa)),
      el("td", null, el("b", { style: { color: col } }, (r.net > 0 ? "+" : "") + r.net)),
      el("td", null, el("b", { style: { color: col } }, (r.per10 > 0 ? "+" : "") + r.per10.toFixed(1)))
    ));
  }
  wrap.append(tbl);
  card.append(wrap);

  const best = [...rows].sort((a, b) => b.per10 - a.per10)[0];
  if (best && rows.length > 1) {
    const txt = best.per10 > 0
      ? "Mejor quinteto: " + lineupLabel(m, team, best.pids) + " · +" + best.per10.toFixed(1) +
        " cada 10 minutos en " + fmtClock(best.secs) + "."
      : "Ningún quinteto está en positivo todavía. El que menos sufre: " +
        lineupLabel(m, team, best.pids) + " · " + best.per10.toFixed(1) +
        " cada 10 minutos en " + fmtClock(best.secs) + ".";
    card.append(el("p", { class: "sub", style: { marginTop: "8px", marginBottom: 0 } }, txt));
  }
  return card;
}

/* tarjeta on/off por jugador */
function onOffCard(m, team) {
  const rows = onOffRows(m, team);
  const players = m.teams[team].players
    .map(p => ({ p, r: rows[p.id] }))
    .filter(x => x.r && x.r.on.secs >= 30)
    .sort((a, b) => b.r.diff - a.r.diff);

  const card = el("div", { class: "card" });
  if (!players.length) {
    card.append(el("p", { class: "sub", style: { margin: 0 } }, "Sin minutos suficientes para comparar."));
    return card;
  }

  const wrap = el("div", { class: "tbl-wrap" });
  const tbl = el("table", { class: "stats" });
  tbl.append(el("tr", null, ["Jugador", "MIN", "Con él /10'", "Sin él /10'", "Diferencia"].map(h => el("th", null, h))));
  for (const { p, r } of players) {
    const col = r.diff > 0 ? "var(--ok)" : r.diff < 0 ? "var(--bad)" : "var(--muted)";
    tbl.append(el("tr", null,
      el("td", null, "#" + p.number + " " + p.name),
      el("td", null, fmtClock(r.on.secs)),
      el("td", null, (r.on.per10 > 0 ? "+" : "") + r.on.per10.toFixed(1)),
      el("td", null, r.off.secs > 0 ? (r.off.per10 > 0 ? "+" : "") + r.off.per10.toFixed(1) : "–"),
      el("td", null, el("b", { style: { color: col } }, (r.diff > 0 ? "+" : "") + r.diff.toFixed(1)))
    ));
  }
  wrap.append(tbl);
  card.append(wrap);
  card.append(el("p", { class: "sub", style: { marginTop: "8px", marginBottom: 0 } },
    "El parcial del equipo cada 10 minutos con el jugador en cancha y sin él. La diferencia dice cuánto pesa su presencia."));
  return card;
}
