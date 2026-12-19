/* ========== ficha del jugador y boletín individual ==========
   La ficha junta todo lo que el jugador hizo en la temporada; el boletín
   es una imagen de un partido para mandarle a él o a la familia.     */
"use strict";

/* ---- datos de la ficha: todos los partidos terminados del equipo activo ---- */
function playerSeason(key) {
  const out = {
    g: 0, secs: 0, pts: 0, reb_o: 0, reb_d: 0, ast: 0, rob: 0, per: 0, tap: 0,
    foul: 0, recv: 0, p2m: 0, p2a: 0, p3m: 0, p3a: 0, ftm: 0, fta: 0,
    pirSum: 0, plusminus: 0, games: [], byWeek: {}
  };
  for (const m of myMatchesInSeason()) {
    if (m.status !== "finished") continue;
    const p = m.teams.A.players.find(x => playerKey(x) === key);
    if (!p) continue;
    const l = computeStats(m).players.A[p.id];
    if (!l) continue;
    if (!l.secs && !l.pts && !fgLine(l).a) continue;
    out.g++;
    for (const k of ["secs", "pts", "reb_o", "reb_d", "ast", "rob", "per", "tap", "foul", "recv",
      "p2m", "p2a", "p3m", "p3a", "ftm", "fta", "plusminus"]) out[k] += l[k] || 0;
    out.pirSum += pir(l);
    out.games.push(l.pts);
    const wk = weekKey(m.date);
    if (!out.byWeek[wk]) out.byWeek[wk] = { secs: 0, games: 0 };
    out.byWeek[wk].secs += l.secs;
    out.byWeek[wk].games++;
  }
  return out;
}

/* clave de semana (lunes) para la carga de minutos */
function weekKey(ts) {
  const d = new Date(ts);
  const day = (d.getDay() + 6) % 7;            // lunes = 0
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function weekLabel(ts) {
  const d = new Date(+ts);
  const end = new Date(+ts + 6 * 86400000);
  return d.getDate() + "/" + (d.getMonth() + 1) + " al " + end.getDate() + "/" + (end.getMonth() + 1);
}

/* entrenamientos en los que el jugador registró alguna acción */
function playerTrainingWeeks(key) {
  const out = {};
  for (const s of trainingsOfActiveTeam()) {
    const p = s.team.players.find(x => playerKey(x) === key);
    if (!p) continue;
    if (!s.events.some(e => e.playerId === p.id)) continue;
    const wk = weekKey(s.date);
    out[wk] = (out[wk] || 0) + 1;
  }
  return out;
}

/* ========== pantalla de ficha ========== */
function showPlayerProfile(key) {
  App.screen = "player";
  App.matchId = null;
  App.trainingId = null;
  $("#tabbar").classList.add("hidden");

  const my = myTeam();
  const p = my ? my.players.find(x => playerKey(x) === key) : null;
  const root = $("#screen");
  root.innerHTML = "";
  $("#topbar-info").textContent = "Ficha";

  const st = playerSeason(key);
  const name = p ? p.name : key.split("·")[1] || "Jugador";
  const number = p ? p.number : key.split("·")[0];

  /* cabecera */
  const head = el("div", { class: "card row" });
  head.append(
    p && p.photo
      ? el("img", { class: "player-photo", src: p.photo, alt: "" })
      : el("div", { class: "player-photo ph", style: { borderColor: my ? my.color : "var(--line)" } }, "#" + number),
    el("div", { class: "grow" },
      el("b", { style: { fontSize: "1.1rem" } }, "#" + number + " " + name),
      el("div", { class: "sub", style: { margin: 0 } },
        [p && p.pos ? posName(p.pos) : null,
        p && p.year ? p.year + (new Date().getFullYear() - +p.year > 0 ? " (" + (new Date().getFullYear() - +p.year) + " años)" : "") : null,
        my ? teamFullName(my) : null].filter(Boolean).join(" · ")))
  );
  if (p) head.append(el("button", { class: "btn small", onclick: () => editPlayerModal(my, p, () => showPlayerProfile(key)) }, "✎"));
  root.append(head);

  if (!st.g) {
    root.append(el("div", { class: "card sub" }, "Todavía no jugó partidos terminados en esta temporada."));
    root.append(el("button", { class: "btn ghost big", onclick: showHome }, "Volver"));
    return;
  }

  /* promedios */
  const avg = (v) => (v / st.g).toFixed(1);
  root.append(el("h2", null, "Promedios · " + st.g + (st.g === 1 ? " partido" : " partidos")));
  const grid = el("div", { class: "stat-grid" });
  const cells = [
    ["PTS", avg(st.pts)], ["REB", avg(st.reb_o + st.reb_d)], ["AST", avg(st.ast)],
    ["MIN", fmtClock(st.secs / st.g)], ["PIR", avg(st.pirSum)],
    ["+/-", (st.plusminus / st.g > 0 ? "+" : "") + (st.plusminus / st.g).toFixed(1)]
  ];
  for (const [k, v] of cells) {
    grid.append(el("div", { class: "zone-box" },
      el("div", { class: "z-pct" }, v),
      el("div", { class: "z-name" }, k)));
  }
  root.append(grid);

  /* tiro */
  root.append(el("h2", null, "Tiro"));
  const fg = { m: st.p2m + st.p3m, a: st.p2a + st.p3a };
  const shootCard = el("div", { class: "card" });
  for (const [label, made, att] of [
    ["Tiros de campo", fg.m, fg.a], ["Dobles", st.p2m, st.p2a],
    ["Triples", st.p3m, st.p3a], ["Libres", st.ftm, st.fta]
  ]) {
    shootCard.append(el("div", { class: "list-item" },
      el("div", { class: "grow" }, el("b", null, label),
        el("div", { class: "sub", style: { margin: 0 } }, made + "/" + att)),
      el("b", { style: { color: att ? heatColor(made / att) : "var(--muted)" } }, fmtPct(made, att))));
  }
  root.append(shootCard);

  /* evolución de puntos (con un solo partido no hay curva que mostrar) */
  if (st.games.length >= 2) {
    root.append(el("h2", null, "Puntos partido a partido"));
    root.append(el("div", { class: "card", style: { textAlign: "center" } }, sparkline(st.games)));
  }

  /* mapa de tiros del jugador en la temporada */
  const matches = myMatchesInSeason().filter(x => x.status === "finished");
  const shots = shotsAcross(matches, "A").filter(s => s.key === key);
  if (shots.length) {
    root.append(el("h2", null, "Dónde tira"));
    root.append(halfCourtBlock(shots, my ? my.color : "#e8622c"));
  }

  /* carga de minutos por semana */
  root.append(el("h2", null, "Carga de minutos por semana"));
  const trW = playerTrainingWeeks(key);
  const weeks = [...new Set([...Object.keys(st.byWeek), ...Object.keys(trW)])].sort((a, b) => b - a).slice(0, 8);
  const loadCard = el("div", { class: "card" });
  for (const wk of weeks) {
    const w = st.byWeek[wk] || { secs: 0, games: 0 };
    const mins = Math.round(w.secs / 60);
    const heavy = mins >= 80;
    loadCard.append(el("div", { class: "list-item" },
      el("div", { class: "grow" }, el("b", null, weekLabel(wk)),
        el("div", { class: "sub", style: { margin: 0 } },
          w.games + (w.games === 1 ? " partido" : " partidos") +
          (trW[wk] ? " · " + trW[wk] + " entrenamiento" + (trW[wk] > 1 ? "s" : "") : ""))),
      el("b", { style: { color: heavy ? "var(--accent)" : "var(--text)" } }, mins + " min")
    ));
  }
  if (!weeks.length) loadCard.append(el("span", { class: "sub" }, "Sin datos de carga todavía."));
  root.append(loadCard);
  root.append(el("p", { class: "sub" },
    "En formativas conviene mirar esta columna: muchas semanas seguidas de carga alta son la antesala de una lesión."));

  root.append(el("button", { class: "btn ghost big", style: { marginTop: "6px" }, onclick: showHome }, "Volver"));
}

/* ---- editar la ficha (posición, año, foto) ---- */
function editPlayerModal(team, p, after) {
  const body = el("div");
  const numIn = el("input", { type: "text", inputmode: "numeric", value: p.number });
  const nameIn = el("input", { type: "text", value: p.name });
  body.append(el("div", { class: "row" },
    el("div", { style: { width: "80px" } }, el("label", { class: "fld" }, "N°"), numIn),
    el("div", { class: "grow" }, el("label", { class: "fld" }, "Nombre"), nameIn)));

  /* posición */
  let pos = p.pos || "";
  const posRow = el("div", { class: "filters", style: { paddingBottom: "4px" } });
  const renderPos = () => {
    posRow.innerHTML = "";
    for (const [code, name] of POSITIONS) {
      posRow.append(el("button", {
        class: "btn small" + (pos === code ? " active" : ""),
        onclick: () => { pos = pos === code ? "" : code; renderPos(); }
      }, code + " " + name));
    }
  };
  renderPos();
  body.append(el("label", { class: "fld", style: { marginTop: "10px" } }, "Posición"), posRow);

  const yearIn = el("input", {
    type: "number", min: 1940, max: new Date().getFullYear(), value: p.year || "",
    placeholder: "Ej: 2011"
  });
  body.append(el("label", { class: "fld", style: { marginTop: "6px" } }, "Año de nacimiento"), yearIn);

  /* foto */
  let photo = p.photo || null;
  const photoRow = el("div", { class: "row", style: { marginTop: "10px" } });
  const fileIn = el("input", { type: "file", accept: "image/*", style: { display: "none" } });
  const renderPhoto = () => {
    photoRow.innerHTML = "";
    photoRow.append(fileIn);
    if (photo) {
      photoRow.append(
        el("img", { class: "player-photo", src: photo, style: { width: "52px", height: "52px" } }),
        el("button", { class: "btn small", onclick: () => fileIn.click() }, "📷 Cambiar"),
        el("button", { class: "btn small bad", onclick: () => { photo = null; renderPhoto(); } }, "✕"));
    } else {
      photoRow.append(el("button", { class: "btn small", onclick: () => fileIn.click() }, "📷 Subir foto"));
    }
  };
  fileIn.addEventListener("change", () => {
    const f = fileIn.files[0];
    if (!f) return;
    resizeImageFile(f, 128, url => {
      if (!url) { toast("⚠️ No pude leer esa imagen"); return; }
      photo = url; renderPhoto();
    });
    fileIn.value = "";
  });
  renderPhoto();
  body.append(el("label", { class: "fld", style: { marginTop: "6px" } }, "Foto"), photoRow);

  openModal("Ficha de " + (p.name || "jugador"), body, [
    { label: "Cancelar", kind: "ghost" },
    {
      label: "Guardar", kind: "primary", onclick: () => {
        p.number = numIn.value.trim() || p.number;
        p.name = nameIn.value.trim() || p.name;
        p.pos = pos;
        p.year = yearIn.value ? String(yearIn.value) : "";
        p.photo = photo;
        saveDB();
        toast("Ficha guardada ✔");
        if (after) after();
      }
    }
  ]);
}

/* ========== boletín individual (imagen para mandar) ========== */
async function downloadPlayerCard(m, team, pid) {
  const s = computeStats(m);
  const p = playerById(m, team, pid);
  if (!p) return;
  const l = s.players[team][pid] || blankLine();
  const color = m.teams[team].color;
  const W = 1080, H = 1350;
  const cv = el("canvas", { width: W, height: H });
  const ctx = cv.getContext("2d");
  /* la foto se guarda una sola vez, en "Mi equipo": se busca por N° + nombre */
  const saved = (myTeam() || { players: [] }).players.find(x => playerKey(x) === playerKey(p));
  const [logo, photo] = await Promise.all([
    loadImg(m.teams[team].logo), loadImg(p.photo || (saved && saved.photo) || null)]);

  ctx.fillStyle = "#12151c";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, 12);

  /* cabecera */
  ctx.textAlign = "left";
  ctx.fillStyle = "#8b94a7";
  ctx.font = "28px system-ui, sans-serif";
  ctx.fillText(fmtDate(m.date) + " · " + m.teams.A.name + " " + s.score.A + "-" + s.score.B + " " + m.teams.B.name, 48, 70);

  /* foto / número */
  const cx = 150, cy = 210;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.fillStyle = "#1a1f29";
  ctx.fill();
  ctx.clip();
  if (photo) ctx.drawImage(photo, cx - 86, cy - 86, 172, 172);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.stroke();
  if (!photo) {
    ctx.fillStyle = "#eef1f6";
    ctx.font = "bold 74px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("#" + p.number, cx, cy + 26);
    ctx.textAlign = "left";
  }

  /* nombre */
  ctx.fillStyle = "#eef1f6";
  ctx.font = "bold 58px system-ui, sans-serif";
  ctx.fillText(fitText(ctx, p.name, W - 320), 266, cy - 6);
  ctx.fillStyle = color;
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText("#" + p.number + (p.pos ? " · " + posName(p.pos) : "") + " · " + m.teams[team].name, 266, cy + 44);
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W - 96, 96, 44, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.clip();
    ctx.drawImage(logo, W - 140, 52, 88, 88);
    ctx.restore();
  }

  /* números grandes */
  const fg = fgLine(l);
  const big = [
    ["PTS", String(l.pts)], ["REB", String(l.reb_o + l.reb_d)], ["AST", String(l.ast)],
    ["MIN", fmtClock(l.secs)], ["PIR", String(pir(l))], ["+/-", (l.plusminus > 0 ? "+" : "") + l.plusminus]
  ];
  let bx = 48, by = 400;
  const bw = (W - 96) / 3;
  big.forEach(([k, v], i) => {
    const x = bx + (i % 3) * bw, y = by + Math.floor(i / 3) * 190;
    ctx.fillStyle = "#1a1f29";
    ctx.fillRect(x, y, bw - 16, 170);
    ctx.textAlign = "center";
    ctx.fillStyle = "#eef1f6";
    ctx.font = "bold 72px system-ui, sans-serif";
    ctx.fillText(v, x + (bw - 16) / 2, y + 100);
    ctx.fillStyle = "#8b94a7";
    ctx.font = "28px system-ui, sans-serif";
    ctx.fillText(k, x + (bw - 16) / 2, y + 142);
  });

  /* líneas de tiro */
  ctx.textAlign = "left";
  let y = by + 420;
  ctx.fillStyle = "#8b94a7";
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText("TIRO", 48, y);
  y += 48;
  ctx.font = "32px system-ui, sans-serif";
  for (const [label, made, att] of [
    ["Campo", fg.m, fg.a], ["Dobles", l.p2m, l.p2a], ["Triples", l.p3m, l.p3a], ["Libres", l.ftm, l.fta]
  ]) {
    ctx.fillStyle = "#eef1f6";
    ctx.fillText(label, 48, y);
    ctx.fillText(made + "/" + att, 320, y);
    ctx.fillStyle = att ? "#35c46a" : "#8b94a7";
    ctx.fillText(fmtPct(made, att), 520, y);
    y += 46;
  }

  /* otras acciones */
  y += 20;
  ctx.fillStyle = "#8b94a7";
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText("OTROS", 48, y);
  y += 46;
  ctx.font = "30px system-ui, sans-serif";
  ctx.fillStyle = "#eef1f6";
  ctx.fillText("Robos " + l.rob + "   ·   Tapas " + l.tap + "   ·   Pérdidas " + l.per +
    "   ·   Faltas " + l.foul + (l.recv ? "   ·   Recibidas " + l.recv : ""), 48, y);

  /* media cancha con sus tiros */
  const shots = allShots(m).filter(x => x.team === team && x.playerId === pid).map(mirrorToLeft);
  if (shots.length) {
    const k = (W - 96) / (COURT.W / 2);
    const oy = y + 40;
    drawHalfCourtCanvas(ctx, 48, oy, k, color);
    for (const sh of shots) {
      ctx.beginPath();
      ctx.arc(48 + sh.x * k, oy + sh.y * k, 10, 0, Math.PI * 2);
      ctx.fillStyle = sh.made ? "#35c46a" : "#e3453c";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }

  ctx.fillStyle = "#8b94a7";
  ctx.font = "26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Planilla hecha con Quinteto 🏀", W / 2, H - 34);

  cv.toBlob(blob => {
    downloadFile("quinteto-" + p.number + "-" + p.name.replace(/\s+/g, "-").toLowerCase() + ".png", blob, "image/png");
    toast("Boletín descargado 🖼️");
  }, "image/png");
}

/* media cancha simple en canvas (aro izquierdo) */
function drawHalfCourtCanvas(ctx, ox, oy, k, color) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(k, k);
  const cy = COURT.H / 2;
  const h = hoopPos("left");
  ctx.fillStyle = "#23180f";
  ctx.fillRect(0, 0, COURT.W / 2, COURT.H);
  ctx.strokeStyle = "#c9a273";
  ctx.lineWidth = 0.08;
  ctx.strokeRect(0, 0, COURT.W / 2, COURT.H);
  ctx.strokeRect(0, cy - COURT.PAINT_W / 2, COURT.PAINT_LEN, COURT.PAINT_W);
  ctx.beginPath(); ctx.arc(COURT.PAINT_LEN, cy, COURT.FT_R, 0, Math.PI * 2); ctx.stroke();
  const yT = COURT.CORNER_MARGIN, yB = COURT.H - COURT.CORNER_MARGIN;
  ctx.beginPath(); ctx.moveTo(0, yT); ctx.lineTo(COURT.CORNER_X, yT); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, yB); ctx.lineTo(COURT.CORNER_X, yB); ctx.stroke();
  const a = Math.asin((cy - yT) / COURT.R3);
  ctx.beginPath(); ctx.arc(h.x, h.y, COURT.R3, -a, a); ctx.stroke();
  ctx.beginPath(); ctx.arc(h.x, h.y, COURT.RIM_R, 0, Math.PI * 2);
  ctx.strokeStyle = color || "#e8622c";
  ctx.lineWidth = 0.16;
  ctx.stroke();
  ctx.restore();
}
