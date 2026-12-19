/* ========== prueba de humo de Quinteto ==========
   Abre la app en un Chromium de verdad y recorre el flujo completo:
   crear el equipo, jugar un partido, usar las preguntas encadenadas,
   mirar las estadísticas y los informes. No usa mocks: lo que falla acá
   falla en el celular.

   Uso:  node test/smoke.mjs          (ver test/run.sh)                  */

import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

/* require clásico: así Playwright se encuentra también cuando está
   instalado de forma global (NODE_PATH), que es el caso habitual acá. */
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT || 8099);
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml"
};

/* ---- servidor estático mínimo ---- */
function serve() {
  const server = createServer(async (req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/") p = "/index.html";
    const file = join(ROOT, normalize(p).replace(/^(\.\.[/\\])+/, ""));
    try {
      const data = await readFile(file);
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404");
    }
  });
  return new Promise(ok => server.listen(PORT, () => ok(server)));
}

/* ---- mini framework ---- */
let pass = 0, fail = 0;
const errors = [];
function check(name, cond, detail) {
  if (cond) { pass++; console.log("  ✔ " + name); }
  else { fail++; console.log("  ✘ " + name + (detail ? "  → " + detail : "")); }
}
function step(name) { console.log("\n▸ " + name); }

/* los títulos salen en mayúsculas por CSS (text-transform), así que las
   comparaciones de texto se hacen sin distinguir mayúsculas */
function has(haystack, needle) {
  return String(haystack).toLowerCase().includes(String(needle).toLowerCase());
}

/* ---- utilidades de UI ---- */
const byText = (page, text) => page.locator(`text="${text}"`).first();

async function clickText(page, text) {
  await byText(page, text).click();
  await page.waitForTimeout(90);
}

/* toca la cancha en coordenadas de metros (28 x 15) */
async function tapCourt(page, xm, ym, selector = ".court-wrap .court-svg") {
  const svg = page.locator(selector).first();
  const box = await svg.boundingBox();
  await svg.click({ position: { x: (xm / 28) * box.width, y: (ym / 15) * box.height } });
  await page.waitForTimeout(120);
}

async function addPlayers(page, cardIndex, players) {
  /* la última .p-row de la tarjeta es la fila para agregar */
  for (const [num, name] of players) {
    const card = page.locator(".card").nth(cardIndex);
    const row = card.locator(".p-row").last();
    await row.locator("input").nth(0).fill(num);
    await row.locator("input").nth(1).fill(name);
    await row.locator("button").last().click();
    await page.waitForTimeout(60);
  }
}

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    acceptDownloads: true,
    viewport: { width: 420, height: 900 }
  });
  const page = await ctx.newPage();
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", e => errors.push(String(e)));

  const base = "http://127.0.0.1:" + PORT + "/";
  await page.goto(base);
  await page.waitForSelector("#screen h1");

  /* ---------------------------------------------------------------- */
  step("Alta de mi equipo");
  check("arranca pidiendo crear el equipo",
    await byText(page, "🏀 Crear mi equipo").isVisible());
  await clickText(page, "🏀 Crear mi equipo");

  await page.locator(".card input[type=text]").first().fill("Leones");
  await clickText(page, "U15");
  await clickText(page, "Masculino");
  await addPlayers(page, 0, [["4", "Ana"], ["5", "Bruno"], ["6", "Caro"], ["7", "Dante"], ["8", "Eli"], ["9", "Fede"]]);
  check("se cargaron 6 jugadores",
    (await page.locator(".card .p-row").count()) === 7);   // 6 + la fila de alta
  await clickText(page, "Guardar mi equipo ✔");
  await page.waitForTimeout(200);
  check("vuelve al inicio con el equipo guardado",
    has(await page.locator("#screen").innerText(), "U15"));

  /* ---------------------------------------------------------------- */
  step("Configuración del partido");
  await clickText(page, "＋ Nuevo partido vs...");
  await page.waitForSelector("text=Nuevo partido");

  /* tarjetas: 0 = tu equipo, 1 = rival */
  const rivalCard = page.locator(".card").nth(1);
  await rivalCard.locator("input[type=text]").first().fill("Tigres");
  await addPlayers(page, 1, [["10", "Gastón"], ["11", "Hugo"], ["12", "Iván"], ["13", "Juli"], ["14", "Kevin"]]);

  check("se puede elegir temporada y competencia",
    has(await page.locator("#screen").innerText(), "Temporada y competencia"));

  /* quintetos iniciales: los 5 primeros de cada equipo */
  const starterCards = page.locator(".starter-grid");
  for (const idx of [0, 1]) {
    const chips = starterCards.nth(idx).locator(".chip");
    for (let i = 0; i < 5; i++) { await chips.nth(i).click(); await page.waitForTimeout(40); }
  }
  await clickText(page, "Empezar partido ▶");
  await page.waitForSelector("#scoreboard");
  check("el partido arrancó 0-0",
    (await page.locator("#scoreboard .pts").first().innerText()) === "0");

  /* ---------------------------------------------------------------- */
  step("Tiro de 3 con detección automática y cadena de asistencia");
  await page.locator(".bench").first().locator(".chip").first().click();
  await page.waitForTimeout(80);
  /* el equipo A ataca a la derecha por defecto: triple frontal cerca del centro */
  await tapCourt(page, 19.5, 7.5);
  const popTxt = await page.locator(".shot-pop .val").innerText();
  check("detecta triple fuera del arco", /^3P/.test(popTxt) && popTxt.includes("afuera"), popTxt);
  await page.locator(".shot-pop .btn.ok").click();
  await page.waitForTimeout(150);

  check("pregunta por la asistencia",
    (await page.locator(".modal h3").innerText()).includes("Asistencia"));
  await page.locator(".modal .chip").first().click();
  await page.waitForTimeout(150);
  check("quedó 3-0",
    (await page.locator("#scoreboard .pts").first().innerText()) === "3");

  /* ---------------------------------------------------------------- */
  step("Tiro errado y cadena de rebote");
  await page.locator(".bench").first().locator(".chip").nth(1).click();
  await page.waitForTimeout(80);
  await tapCourt(page, 23.5, 7.5);
  check("detecta doble dentro del arco",
    /^2P/.test(await page.locator(".shot-pop .val").innerText()));
  await page.locator(".shot-pop .btn.bad").click();
  await page.waitForTimeout(150);
  check("pregunta quién tomó el rebote",
    (await page.locator(".modal h3").innerText()).includes("rebote"));
  /* el último grupo de chips es el rival: rebote defensivo */
  const groups = page.locator(".modal .starter-grid");
  await groups.last().locator(".chip").first().click();
  await page.waitForTimeout(150);

  /* ---------------------------------------------------------------- */
  step("Falta con tipo, falta recibida y serie de libres");
  await page.locator(".bench").first().locator(".chip").first().click();
  await page.waitForTimeout(80);
  await clickText(page, "🟨 Falta");
  check("abre el detalle de la falta",
    (await page.locator(".modal h3").innerText()) === "Falta");
  await page.locator(".modal .filters .btn").nth(2).click();      // antideportiva
  await page.locator(".modal .starter-grid .chip").first().click();  // a quién
  await page.waitForTimeout(60);
  await clickText(page, "＋2 TL");
  check("abre la serie de tiros libres",
    (await page.locator(".modal h3").innerText()).includes("Tiros libres"));
  await clickText(page, "✓ Anotó");
  await clickText(page, "✗ Erró");
  check("el libre errado abre el rebote",
    (await page.locator(".modal h3").innerText()).includes("rebote"));
  await clickText(page, "Sin rebote");
  await page.waitForTimeout(150);
  check("el rival anotó su libre",
    (await page.locator("#scoreboard .pts").nth(1).innerText()) === "1");

  /* ---------------------------------------------------------------- */
  step("Estadísticas: faltas, quintetos y on/off");
  await page.locator("#tabbar button[data-tab=stats]").click();
  await page.waitForTimeout(250);
  const statsTxt = await page.locator("#screen").innerText();
  check("el boxscore trae faltas recibidas (FR)", statsTxt.includes("FR"));
  check("muestra el desglose de faltas", has(statsTxt, "antideportiva"));
  check("muestra rendimiento por quinteto", has(statsTxt, "Rendimiento por quinteto"));
  check("muestra on/off por jugador", has(statsTxt, "On / off"));

  /* ---------------------------------------------------------------- */
  step("Línea de tiempo");
  await page.locator("#tabbar button[data-tab=timeline]").click();
  await page.waitForTimeout(200);
  const tl = await page.locator("#screen").innerText();
  check("la falta figura con su tipo", has(tl, "Falta antideportiva"));
  check("el rebote defensivo quedó registrado", has(tl, "Rebote defensivo"));
  check("la asistencia quedó registrada", has(tl, "Asistencia"));

  /* borrar una acción y verificar que recalcula */
  await page.locator(".tl-item").first().locator(".btn.bad").click();
  await page.waitForTimeout(120);
  await clickText(page, "Borrar");
  await page.waitForTimeout(200);
  check("borrar una acción no rompe nada", errors.length === 0, errors[0]);

  /* ---------------------------------------------------------------- */
  step("Editar planteles con el partido empezado");
  await page.locator("#tabbar button[data-tab=game]").click();
  await page.waitForTimeout(200);
  await clickText(page, "⋯");
  await clickText(page, "👥 Editar planteles");
  await page.waitForTimeout(200);
  check("lista a los jugadores del equipo",
    (await page.locator(".modal .p-row").count()) >= 6);
  const modalRow = page.locator(".modal .p-row").last();
  await modalRow.locator("input").nth(0).fill("15");
  await modalRow.locator("input").nth(1).fill("Tarde");
  await modalRow.locator("button").last().click();
  await page.waitForTimeout(150);
  check("se puede sumar un jugador que llegó tarde",
    (await page.locator(".modal .p-row").count()) >= 8);
  await clickText(page, "Listo");
  await page.waitForTimeout(250);
  check("el jugador nuevo aparece en la banca",
    has(await page.locator(".bench").first().innerText(), "Tarde"));

  /* ---------------------------------------------------------------- */
  step("Cierre del partido y copia de seguridad automática");
  await page.locator("#tabbar button[data-tab=game]").click();
  await page.waitForTimeout(200);
  const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await clickText(page, "⋯");
  await clickText(page, "🏁 Finalizar partido");
  await clickText(page, "Finalizar");
  await page.waitForTimeout(1500);
  const file = await dl;
  check("al terminar deja la copia de seguridad hecha", !!file, "no se generó el backup");
  if (file) {
    await file.saveAs(join(tmpdir(), "quinteto-backup-test.json"));
    check("el backup es un .json", /\.json$/.test(file.suggestedFilename()), file.suggestedFilename());
  }

  /* ---------------------------------------------------------------- */
  step("Reporte, boletines y planilla oficial");
  const rep = await page.locator("#screen").innerText();
  check("el reporte muestra el resultado final", has(rep, "Final"));
  check("hay boletines individuales", has(rep, "Boletines individuales"));

  const cardDl = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
  await page.locator("text=Boletines individuales").scrollIntoViewIfNeeded();
  await page.locator(".card.no-print .list-item .btn.primary").first().click();
  const img = await cardDl;
  check("el boletín se descarga como imagen", !!img && /\.png$/.test(img.suggestedFilename()),
    img ? img.suggestedFilename() : "sin descarga");

  await clickText(page, "🧾 Planilla oficial");
  await page.waitForTimeout(300);
  const sheet = await page.locator(".official-sheet").innerText();
  check("la planilla oficial se arma", has(sheet, "PLANILLA DE JUEGO"));
  check("incluye la anotación corrida", has(sheet, "ANOTACIÓN CORRIDA"));
  check("incluye las firmas", has(sheet, "Anotador"));

  /* ---------------------------------------------------------------- */
  step("Temporada: mapa acumulado y ficha del jugador");
  await page.locator("#brand-home").click();
  await page.waitForTimeout(300);
  await clickText(page, "🎯 Mapa de tiros de la temporada");
  await page.waitForTimeout(300);
  check("el mapa de la temporada dibuja los tiros",
    (await page.locator(".court-wrap.half .shot-dot").count()) > 0);
  await clickText(page, "Volver");
  await page.waitForTimeout(250);

  const link = page.locator("table.stats td[style*='cursor']").first();
  check("los promedios enlazan a la ficha", await link.isVisible());
  await link.click();
  await page.waitForTimeout(400);
  const prof = await page.locator("#screen").innerText();
  check("la ficha muestra promedios", has(prof, "Promedios"));
  check("la ficha muestra la carga de minutos", has(prof, "Carga de minutos"));

  /* ---------------------------------------------------------------- */
  step("Informe del rival");
  await clickText(page, "Volver");
  await page.waitForTimeout(250);
  await page.locator("text=Contra cada rival").scrollIntoViewIfNeeded();
  await page.locator(".list-item .btn", { hasText: "🔍" }).first().click();
  await page.waitForTimeout(350);
  const riv = await page.locator("#screen").innerText();
  check("el informe del rival se arma", has(riv, "A quién marcar") || has(riv, "partido jugado"));

  /* ---------------------------------------------------------------- */
  step("Sin errores de JavaScript");
  check("consola limpia", errors.length === 0, errors.slice(0, 3).join(" | "));

  await browser.close();
  server.close();

  console.log("\n" + (fail ? "✘" : "✔") + "  " + pass + " verificaciones OK, " + fail + " fallidas\n");
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
