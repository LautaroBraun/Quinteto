/* ========== cadenas de acciones ==========
   En un partido real no da el tiempo para cargar jugador + acción una por
   una. Después de cada tiro la app pregunta lo que viene (rebote o
   asistencia) con los jugadores que están en cancha, y después de una
   falta pregunta el tipo, a quién fue y los tiros libres.
   Se puede apagar desde Inicio → Datos → Preferencias.                */
"use strict";

function chainsOn() { return !!settings().chains; }

/* ---- selector de jugador por grupos (chips grandes, un toque) ----
   groups: [{label, team, pids, color}]  ·  extras: [{label, kind, onPick}] */
function playerPickModal(opts) {
  const body = el("div");
  if (opts.hint) body.append(el("p", { class: "sub" }, opts.hint));

  const close = () => closeModal();
  for (const g of opts.groups) {
    if (!g.pids.length) continue;
    body.append(el("label", { class: "fld", style: { marginTop: "6px" } }, g.label));
    const row = el("div", { class: "starter-grid", style: { marginBottom: "6px" } });
    for (const pid of g.pids) {
      const p = g.players ? g.players.find(x => x.id === pid) : null;
      if (!p) continue;
      row.append(playerChip(p, g.color, {
        onCourt: true,
        onclick: () => { close(); opts.onPick(g.team, pid); }
      }));
    }
    body.append(row);
  }

  const btns = [];
  for (const e of opts.extras || []) {
    btns.push({ label: e.label, kind: e.kind || "ghost", onclick: e.onPick });
  }
  openModal(opts.title, body, btns);
}

/* jugadores en cancha de un equipo (ids) */
function onCourtIds(m, team) {
  return [...lineupsAt(m, Infinity)[team]];
}

/* ---- después de un tiro ---- */
function chainAfterShot(m, ev) {
  if (!chainsOn() || m.status !== "live") { renderGameScreen(); return; }
  if (ev.made) chainAssist(m, ev);
  else chainRebound(m, ev.team, "tiro errado");
}

/* ¿quién dio la asistencia? (compañeros en cancha) */
function chainAssist(m, ev) {
  const mates = onCourtIds(m, ev.team).filter(pid => pid !== ev.playerId);
  if (!mates.length) { renderGameScreen(); return; }
  playerPickModal({
    title: "¿Asistencia?",
    hint: "Convirtió " + playerLabel(m, ev.team, ev.playerId) + ". Si nadie se la dio, tocá \"Sin asistencia\".",
    groups: [{
      label: "Pasó el balón", team: ev.team, pids: mates,
      players: m.teams[ev.team].players, color: m.teams[ev.team].color
    }],
    extras: [{
      label: "Sin asistencia", kind: "ghost",
      onPick: () => { renderGameScreen(); }
    }],
    onPick: (team, pid) => {
      addEvent(m, { type: "ast", team, playerId: pid });
      toast("🅰️ Asistencia · " + playerLabel(m, team, pid));
      renderGameScreen();
    }
  });
}

/* ¿quién tomó el rebote? (ofensivo del que tiró, defensivo del rival) */
function chainRebound(m, shootingTeam, why) {
  const opp = shootingTeam === "A" ? "B" : "A";
  playerPickModal({
    title: "¿Quién tomó el rebote?",
    hint: (why ? why.charAt(0).toUpperCase() + why.slice(1) + ". " : "") +
      "Arriba rebote ofensivo, abajo defensivo. Si salió afuera, tocá \"Sin rebote\".",
    groups: [
      {
        label: "⬆️ Rebote ofensivo · " + m.teams[shootingTeam].name,
        team: shootingTeam, pids: onCourtIds(m, shootingTeam),
        players: m.teams[shootingTeam].players, color: m.teams[shootingTeam].color
      },
      {
        label: "⬇️ Rebote defensivo · " + m.teams[opp].name,
        team: opp, pids: onCourtIds(m, opp),
        players: m.teams[opp].players, color: m.teams[opp].color
      }
    ],
    extras: [{ label: "Sin rebote", kind: "ghost", onPick: () => { renderGameScreen(); } }],
    onPick: (team, pid) => {
      const type = team === shootingTeam ? "reb_o" : "reb_d";
      addEvent(m, { type, team, playerId: pid });
      toast((type === "reb_o" ? "⬆️ Rebote ofensivo · " : "⬇️ Rebote defensivo · ") + playerLabel(m, team, pid));
      renderGameScreen();
    }
  });
}

/* ---- falta: tipo + a quién + tiros libres ---- */
function chainFoul(m, team, pid) {
  if (!chainsOn()) {
    addEvent(m, { type: "foul", team, playerId: pid, foulType: "P" });
    foulAlerts(m, team, pid);
    renderGameScreen();
    return;
  }
  const opp = team === "A" ? "B" : "A";
  let foulType = "P";
  let drawnId = null;

  const body = el("div");
  body.append(el("p", { class: "sub" }, "Falta de " + playerLabel(m, team, pid) + "."));

  /* tipo de falta */
  const typeRow = el("div", { class: "filters", style: { paddingBottom: "4px" } });
  const renderTypes = () => {
    typeRow.innerHTML = "";
    for (const [code, name, icon] of FOUL_TYPES) {
      typeRow.append(el("button", {
        class: "btn small" + (foulType === code ? " active" : ""),
        onclick: () => { foulType = code; renderTypes(); }
      }, icon + " " + name));
    }
  };
  renderTypes();
  body.append(el("label", { class: "fld" }, "Tipo de falta"), typeRow);

  /* a quién se la hizo (falta recibida del rival) */
  const oppIds = onCourtIds(m, opp);
  const drawnRow = el("div", { class: "starter-grid" });
  const renderDrawn = () => {
    drawnRow.innerHTML = "";
    for (const id of oppIds) {
      const p = m.teams[opp].players.find(x => x.id === id);
      if (!p) continue;
      drawnRow.append(playerChip(p, m.teams[opp].color, {
        onCourt: true, selected: drawnId === id,
        onclick: () => { drawnId = drawnId === id ? null : id; renderDrawn(); }
      }));
    }
  };
  renderDrawn();
  body.append(el("label", { class: "fld", style: { marginTop: "10px" } },
    "¿A quién? (opcional — suma falta recibida y valoración)"), drawnRow);

  const save = (fts) => {
    addEvent(m, { type: "foul", team, playerId: pid, foulType, drawnId: drawnId || null });
    foulAlerts(m, team, pid);
    closeModal();
    if (fts > 0) {
      const shooter = drawnId || oppIds[0];
      if (shooter) { chainFreeThrows(m, opp, shooter, fts); return; }
    }
    renderGameScreen();
  };

  /* tiros libres en la misma pasada */
  const ftRow = el("div", { class: "row wrap", style: { marginTop: "12px" } });
  for (const n of [1, 2, 3]) {
    ftRow.append(el("button", {
      class: "btn grow", onclick: () => save(n)
    }, "＋" + n + " TL"));
  }
  body.append(el("label", { class: "fld", style: { marginTop: "12px" } },
    "¿Fue en acción de tiro o en bonificación?"), ftRow);

  openModal("Falta", body, [
    { label: "Guardar sin libres", kind: "primary", onclick: () => { save(0); return false; } }
  ]);
}

/* ---- serie de tiros libres ---- */
function chainFreeThrows(m, team, pid, total, idx) {
  idx = idx || 1;
  if (idx > total) {
    renderGameScreen();
    return;
  }
  const body = el("div");
  body.append(el("p", { class: "sub" },
    "Tira " + playerLabel(m, team, pid) + " · libre " + idx + " de " + total));

  const shoot = made => {
    addEvent(m, { type: "ft", team, playerId: pid, made });
    closeModal();
    if (idx < total) { chainFreeThrows(m, team, pid, total, idx + 1); return; }
    /* el último errado deja rebote en juego */
    if (!made && chainsOn()) { chainRebound(m, team, "último libre errado"); return; }
    renderGameScreen();
  };

  const row = el("div", { class: "row", style: { marginTop: "6px" } });
  row.append(
    el("button", { class: "btn ok big grow", onclick: () => shoot(true) }, "✓ Anotó"),
    el("button", { class: "btn bad big grow", onclick: () => shoot(false) }, "✗ Erró")
  );
  body.append(row);

  openModal("Tiros libres (" + idx + "/" + total + ")", body, [
    { label: "Cancelar serie", kind: "ghost", onclick: () => { renderGameScreen(); } }
  ]);
}

/* ---- entrenamiento: misma idea, sin rival ---- */
function chainAfterTrainingShot(s, ev) {
  if (!chainsOn() || s.status !== "live") { renderTrainingCourt(); return; }
  const others = s.team.players.filter(p => p.id !== ev.playerId).map(p => p.id);
  if (!others.length) { renderTrainingCourt(); return; }

  if (ev.made) {
    playerPickModal({
      title: "¿Asistencia?",
      hint: "Si el tiro vino de un pase, tocá quién lo dio.",
      groups: [{ label: "Pasó el balón", team: null, pids: others, players: s.team.players, color: s.team.color }],
      extras: [{ label: "Sin asistencia", kind: "ghost", onPick: () => renderTrainingCourt() }],
      onPick: (_t, pid) => {
        addTEvent(s, { type: "ast", playerId: pid });
        toast("🅰️ Asistencia · " + trPlayerLabel(s, pid));
        renderTrainingCourt();
      }
    });
    return;
  }
  playerPickModal({
    title: "¿Quién tomó el rebote?",
    hint: "Tiro errado. En entrenamiento el rebote siempre es del plantel.",
    groups: [{ label: "Rebote", team: null, pids: s.team.players.map(p => p.id), players: s.team.players, color: s.team.color }],
    extras: [{ label: "Sin rebote", kind: "ghost", onPick: () => renderTrainingCourt() }],
    onPick: (_t, pid) => {
      addTEvent(s, { type: "reb_o", playerId: pid });
      toast("⬆️ Rebote · " + trPlayerLabel(s, pid));
      renderTrainingCourt();
    }
  });
}

function trPlayerLabel(s, pid) {
  const p = s.team.players.find(x => x.id === pid);
  return p ? "#" + p.number + " " + p.name : "¿?";
}
