/* ========== dispositivo: pantalla encendida, bloqueo y preferencias ========== */
"use strict";

/* ---- mantener la pantalla encendida durante un partido ----
   Sin esto el celular se apaga a los 30 segundos y hay que
   desbloquearlo en cada jugada. */
let wakeLockRef = null;

async function keepAwake(on) {
  if (!("wakeLock" in navigator)) return;
  try {
    if (on) {
      if (wakeLockRef) return;
      if (!settings().keepAwake) return;
      wakeLockRef = await navigator.wakeLock.request("screen");
      wakeLockRef.addEventListener("release", () => { wakeLockRef = null; });
    } else if (wakeLockRef) {
      const w = wakeLockRef;
      wakeLockRef = null;
      await w.release();
    }
  } catch (e) {
    wakeLockRef = null;   // el navegador puede negarlo (batería baja, etc.)
  }
}

/* al volver de segundo plano el bloqueo se pierde: se vuelve a pedir */
function reacquireWakeLock() {
  if (document.visibilityState !== "visible") return;
  const liveMatch = App.matchId && curMatch() && curMatch().status === "live";
  const liveTraining = App.trainingId && curTraining() && curTraining().status === "live";
  if (liveMatch || liveTraining) keepAwake(true);
}

/* ---- bloqueo de pantalla ----
   Evita que la planilla registre acciones con el celular en el bolsillo
   o al agarrarlo de costado. Pide dos toques para salir. */
function lockScreen() {
  if ($("#lock-overlay")) return;
  App.ui.locked = true;

  let armed = false;
  const hint = el("div", { class: "lock-hint" }, "Pantalla bloqueada · no se registra nada");
  const btn = el("button", { class: "btn big primary", style: { maxWidth: "260px" } }, "🔓 Desbloquear");
  btn.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      btn.textContent = "Tocá otra vez para desbloquear";
      setTimeout(() => { armed = false; btn.textContent = "🔓 Desbloquear"; }, 2500);
      return;
    }
    unlockScreen();
  });

  const ov = el("div", { id: "lock-overlay" }, el("div", { class: "lock-box" }, el("div", { class: "lock-ball" }, "🔒"), hint, btn));
  document.body.append(ov);
}

function unlockScreen() {
  App.ui.locked = false;
  const ov = $("#lock-overlay");
  if (ov) ov.remove();
  toast("Pantalla desbloqueada");
}

/* ---- preferencias ---- */
function preferencesModal() {
  const s = settings();
  const body = el("div");
  body.append(el("p", { class: "sub" }, "Se guardan en este dispositivo."));

  const toggle = (key, title, desc) => {
    const row = el("div", { class: "list-item" },
      el("div", { class: "grow" }, el("b", null, title),
        el("div", { class: "sub", style: { margin: 0 } }, desc)),
      el("button", { class: "btn small" + (s[key] ? " ok" : " ghost") }, s[key] ? "Sí" : "No"));
    const btn = row.lastChild;
    btn.addEventListener("click", () => {
      s[key] = !s[key];
      saveDB();
      btn.textContent = s[key] ? "Sí" : "No";
      btn.className = "btn small" + (s[key] ? " ok" : " ghost");
      if (key === "keepAwake") keepAwake(s[key]);
    });
    return row;
  };

  body.append(
    toggle("chains", "Preguntas encadenadas",
      "Después de cada tiro pregunta el rebote o la asistencia, y en las faltas el tipo y los libres."),
    toggle("autoBackup", "Copia de seguridad automática",
      "Al terminar un partido o entrenamiento guarda el backup sin que tengas que acordarte."),
    toggle("keepAwake", "Pantalla siempre encendida",
      "Mientras hay un partido en vivo la pantalla no se apaga sola.")
  );

  openModal("Preferencias", body, [{ label: "Listo", kind: "primary" }]);
}
