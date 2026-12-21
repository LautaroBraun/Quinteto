#!/usr/bin/env bash
# Pruebas de Quinteto.
#
#   ./test/run.sh            las dos
#   ./test/run.sh engine     solo la matemática (rápida, sin navegador)
#   ./test/run.sh smoke      solo el recorrido por la app
#
# engine.mjs: minutos, +/-, parciales, quintetos, faltas y geometría.
# smoke.mjs:  abre la app en Chromium y juega un partido de punta a punta.
#             Necesita Playwright (si está instalado global, NODE_PATH lo encuentra).
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -d /opt/node22/lib/node_modules ]; then
  export NODE_PATH="${NODE_PATH:-}:/opt/node22/lib/node_modules"
fi

which=${1:-all}

if [ "$which" = "all" ] || [ "$which" = "engine" ]; then
  echo "══ Motor de cálculo ══"
  node test/engine.mjs
fi

if [ "$which" = "all" ] || [ "$which" = "smoke" ]; then
  echo "══ Recorrido por la app ══"
  node test/smoke.mjs
fi
