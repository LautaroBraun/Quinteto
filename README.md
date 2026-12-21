# 🏀 Quinteto — Planilla de básquet profesional

La planilla digital que reemplaza al papel: registrás el partido completo de
los dos equipos **con una mano**, en una **cancha entera que entiende las
reglas del juego** (lados, aros, dobles y triples), y salís con estadísticas
y reportes listos para compartir.

## Cómo usarla

**App publicada:** https://lautarobraun.github.io/Quinteto/

Se abre en el navegador del celular y se instala con *Agregar a inicio*
(iPhone: botón compartir; Android: menú ⋮): queda con ícono propio, a
pantalla completa y **funciona sin señal**.

> La dirección depende del usuario de GitHub que publica el sitio: es
> `https://<usuario>.github.io/Quinteto/` en minúsculas. Si se renombra la
> cuenta, GitHub redirige el repositorio pero **no** el subdominio del
> sitio, así que la URL vieja pasa a dar 404 y hay que repartir la nueva.

Para desarrollo local (no hace falta build ni dependencias):

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

Todo se guarda automáticamente en el dispositivo (localStorage), con
export/import de backup en JSON desde la pantalla de inicio. Los datos
son por navegador y por dominio: cada persona tiene los suyos, y al
cambiar de dirección conviene exportar el backup e importarlo en la nueva.

## Funcionalidades

### 1. Configuración del partido
- Alta de los dos equipos: nombre, color identificatorio y plantel completo
  (número + nombre). Agregar, editar y borrar jugadores **en cualquier
  momento**, incluso con el partido empezado (menú `⋯ → Editar planteles`).
- **Planteles guardados**: tu equipo queda guardado para el próximo partido;
  el rival se importa de un partido anterior contra el mismo club.
- **Lado de ataque**: tocás el aro al que ataca tu equipo en el primer
  tiempo; el rival queda definido en el aro opuesto.
- Quinteto inicial de cada equipo antes del salto.

### 2. Partido en vivo
- Marcador doble real calculado desde las acciones, parciales por cuarto
  (Q1–Q4 + prórrogas + total) y detección de corridas ("Corrida 8-0 · Nosotros 🔥").
- Reloj por cuarto: cada acción queda sellada con cuarto y tiempo de juego.
- **Cambio de lado automático** al terminar el 2° cuarto, con aviso de
  entretiempo; indicadores y detección de tiros se actualizan solos.
- Indicador visual de dirección: flechas por equipo y cada aro pintado del
  color del equipo que lo ataca en ese momento.

### 3. Cancha completa y registro de tiros
- Cancha entera FIBA a escala (28×15 m): dos aros, pinturas y arcos de triple.
- **Flujo de 2 toques**: jugador → lugar del tiro → ✓ anotado / ✗ fallado.
- **Detección automática de doble o triple** midiendo la distancia al aro que
  ese equipo ataca en ese cuarto (incluye las rectas de esquina a 0,90 m).
  Corrección manual `↔` para el pie en la línea.
- Shot chart de los dos equipos: verde/rojo con borde del color de cada
  equipo, resaltado por jugador, filtros por cuarto y **mapa de calor** con
  % por zona (pintura, media distancia, esquinas, triple frontal).

### 4. Registro de acciones y correcciones
- Acciones rápidas: asistencia, robo, pérdida, tapa, rebote of/def, falta y
  tiro libre con su propio ✓/✗.
- **Preguntas encadenadas** (se pueden apagar en Preferencias): después de
  cada tiro la app pregunta lo que viene con los jugadores que están en
  cancha — *asistencia* si entró, *rebote* (ofensivo o defensivo, de
  cualquier equipo) si falló. En las faltas pregunta el **tipo**
  (personal · ofensiva · antideportiva · técnica), **a quién** se la hizo
  (suma falta recibida) y dispara la **serie de 1, 2 o 3 libres**; si el
  último libre falla, vuelve a preguntar el rebote.
- **Tipos de falta y exclusiones**: avisa 5ª falta, 2 técnicas, 2
  antideportivas o técnica + antideportiva (descalificación FIBA).
- **Cambios en dos toques**: tocás quién entra desde la banca → tocás quién
  sale. Para los dos equipos.
- **Línea de tiempo editable**: cualquier acción (no solo la última) se puede
  borrar o corregir y todas las estadísticas se recalculan al instante
  (todo el estado deriva de la lista de eventos).

### 5. Estadísticas completas
- Por jugador: PTS, 2P, 3P, TL con % e intentos, REB (of/def), AST, ROB, PÉR,
  TAP, FP, **FR (faltas recibidas)**, **+/- con los quintetos reales en
  cancha** y valoración (PIR, con las faltas recibidas como manda FIBA).
- **Minutos automáticos** a partir de los cambios y el reloj.
- **Rendimiento por quinteto**: minutos, puntos a favor y en contra, neto y
  neto cada 10 minutos de cada cinco que pisó la cancha — con qué quinteto
  juega mejor el equipo.
- **On / off por jugador**: el parcial del equipo con él en cancha y sin él,
  y la diferencia entre los dos.
- Por equipo: puntos, % de campo, rebotes, faltas — con pestañas para
  alternar y tabla comparativa.

### 6. Modo entrenamiento
- Sesiones de práctica con tu equipo, con **la misma cancha completa y el
  mismo sistema de estadísticas** que un partido, sin rival ni cuartos.
- Los tiros se clasifican contra el **aro más cercano** (en la práctica se
  usan los dos aros), con la misma detección automática de 2P/3P.
- **Ejercicios**: creá los ejercicios que quieras hacerles ("Tiro de 3",
  "Contraataque", "Libres"…); cada acción queda etiquetada con el ejercicio
  activo y podés filtrar estadísticas, shot chart y mapa de calor por
  ejercicio.
- Cronómetro de sesión, acciones rápidas, línea de tiempo editable, resumen
  con efectividad por ejercicio y por jugador, y resumen compartible.
- Historial de entrenamientos en el inicio con tiros y porcentaje de cada
  sesión.

### 7. App instalable (PWA) y reglamento
- **Instalable y offline**: manifest + service worker con caché; la app abre
  y funciona sin señal (ideal en clubes sin conexión). En el celular:
  "Agregar a inicio" y queda con ícono propio.
- **Alertas de reglamento**: aviso de 5ta falta personal (chip tachado),
  faltas de equipo por cuarto con indicador de **BONUS**, y minutos
  (timeouts) por equipo con límite por mitad (2+3) que pausan el reloj.
- **Layout apaisado**: en tablet/pantalla ancha la cancha va a la izquierda
  y las acciones a la derecha.
- Vibración al registrar acciones (donde el navegador lo soporta).

### 8. Análisis avanzado
- **eFG%, posesiones estimadas, puntos por posesión y ritmo** en la
  comparativa de equipos, más minutos pedidos.
- **Evolución de entrenamientos**: curvas de % de campo/triples/libres por
  jugador sesión a sesión, con filtro por ejercicio.
- **Head-to-head**: récord y promedio a favor/en contra contra cada rival.
- **Mover tiros**: la posición de cualquier tiro se corrige en una mini
  cancha desde la línea de tiempo (recalcula 2P/3P automáticamente).

### 9. Categorías, temporadas y datos
- **Varias categorías** (primera, juveniles…): cada equipo propio tiene su
  temporada, récord, partidos y entrenamientos separados.
- **Temporadas y competencias**: cada partido lleva su temporada (ej. `2026`)
  y su competencia (Liga, Torneo, Amistoso, Final); el inicio filtra el
  historial, el récord y los promedios por temporada.
- **Export CSV/Excel** del boxscore del partido y de la temporada
  (separador `;` con BOM: abre directo en Excel en español).
- **Copia de seguridad automática**: al terminar cada partido o entrenamiento
  la app genera el backup sola (menú de compartir del celular si está
  disponible, si no descarga el archivo) y el inicio muestra hace cuántos
  días fue la última. Se apaga desde Preferencias.

### 10. Post-partido y temporada
- **Reporte en un toque**: imagen PNG (marcador, parciales, shot chart y
  destacados) lista para el grupo de WhatsApp, PDF vía imprimir y resumen de
  texto para compartir.
- **Boletines individuales**: una imagen por jugador con sus números, sus
  porcentajes y sus tiros en media cancha, para mandarle a él o a la familia.
- **Planilla oficial** estilo FIBA lista para imprimir en A4: planteles,
  casilleros de faltas con su notación (P/O/U/T), minutos pedidos, faltas de
  equipo por cuarto, anotación corrida y firmas.
- Historial de temporada: récord G/P, promedios por jugador y evolución
  partido a partido (sparkline).
- Persistencia automática + export/import de backup JSON.

### 11. Scouting, fichas y video
- **Mapa de tiros de la temporada**: todos los tiros de todos los partidos
  llevados al mismo aro, filtrables por jugador, con mapa de calor y ranking
  de tiradores. Un tiro suelto no dice nada; trescientos sí.
- **Informe del rival**: histórico contra ese club, a quién marcar (sus
  promedios jugador por jugador) y de dónde te lastiman (su mapa de calor y
  su mejor zona). Se abre desde "Contra cada rival" o desde la configuración
  del próximo partido.
- **Ficha del jugador**: posición, año de nacimiento y foto; promedios de la
  temporada, desglose de tiro, evolución de puntos, su mapa de tiros
  acumulado y la **carga de minutos por semana** (clave en formativas).
- **Sincronización con el video**: marcás cuándo arrancó la grabación y cada
  acción queda con su minuto de video; se exporta la lista de clips en CSV
  para encontrar cada jugada en segundos.

### 12. En la cancha
- **Pantalla siempre encendida** mientras hay un partido o entrenamiento en
  curso (Wake Lock): se terminó desbloquear el celular en cada jugada.
- **Bloqueo de pantalla** con 🔒: la planilla deja de registrar toques
  (bolsillo, mano de costado) y pide dos toques para salir.
- **Preferencias** para apagar las preguntas encadenadas, la copia
  automática o la pantalla encendida.

## Arquitectura

| Archivo | Rol |
|---|---|
| `js/geometry.js` | Geometría FIBA: aros, arco de 6,75 m, esquinas, zonas |
| `js/store.js` | Estado, persistencia (localStorage) y eventos |
| `js/stats.js` | Motor de estadísticas: todo se recalcula desde los eventos |
| `js/court.js` | Render SVG de la cancha completa y de media cancha |
| `js/device.js` | Pantalla encendida, bloqueo de pantalla y preferencias |
| `js/setup.js` | Configuración: equipos, planteles, lado, quintetos |
| `js/chains.js` | Preguntas encadenadas: rebote, asistencia, faltas, libres |
| `js/game.js` | Partido en vivo: reloj, marcador, tiros, cambios |
| `js/analysis.js` | Boxscore, shot chart, mapa de calor, línea de tiempo |
| `js/advanced.js` | Rendimiento por quinteto y on/off por jugador |
| `js/profiles.js` | Ficha del jugador y boletín individual en imagen |
| `js/scouting.js` | Mapa de tiros de la temporada e informe del rival |
| `js/sheet.js` | Planilla oficial estilo FIBA para imprimir |
| `js/report.js` | Reporte, imagen para compartir, PDF, lista de clips |
| `js/season.js` | Inicio, temporadas, historial y promedios |
| `js/training.js` | Modo entrenamiento: sesiones, ejercicios, evolución |
| `sw.js` + `manifest.webmanifest` | PWA: instalación y funcionamiento offline |
| `test/` | Pruebas: motor de cálculo + recorrido por la app |

El diseño es *event-sourced*: cada acción del partido es un evento inmutable
con equipo, jugador, cuarto y reloj; marcador, minutos, +/- y quintetos se
derivan replicando la lista. Por eso corregir o borrar cualquier acción deja
todo consistente al instante.

## Pruebas

```bash
./test/run.sh            # las dos
./test/run.sh engine     # solo la matemática (rápida, sin navegador)
./test/run.sh smoke      # recorrido por la app en Chromium
```

- `test/engine.mjs` verifica la matemática que se recalcula desde los eventos:
  minutos con cambios, +/-, parciales, quintetos, on/off, faltas y
  exclusiones, valoración y geometría de la cancha (triples de esquina
  incluidos). No necesita navegador.
- `test/smoke.mjs` abre la app en Chromium y juega un partido completo: crea
  el equipo, carga el rival, registra tiros con detección automática, usa las
  preguntas encadenadas, edita planteles en vivo, cierra el partido, revisa
  estadísticas, boletines, planilla oficial, mapa de temporada, ficha del
  jugador e informe del rival. Falla si aparece **cualquier** error de
  JavaScript en consola.
