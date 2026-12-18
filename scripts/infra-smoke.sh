#!/usr/bin/env bash
# Levanta la infraestructura del proyecto `sutura` y verifica que cada servicio responda.
# No toca recursos de otros proyectos Compose. No baja los servicios al terminar.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -f .env ]]; then set -a; source .env; set +a; fi
PG_USER="${SUTURA_PG_USER:-sutura}"
PG_DB="${SUTURA_PG_DB:-sutura}"
HAPI_URL="http://127.0.0.1:${SUTURA_HAPI_PORT:-58080}/fhir"
TOXIPROXY_URL="http://127.0.0.1:${SUTURA_TOXIPROXY_PORT:-58474}"

wait_for() { # $1 descripción, $2 intentos (cada 2 s), resto: comando
  local what="$1" tries="$2"; shift 2
  for ((i = 1; i <= tries; i++)); do
    if "$@" >/dev/null 2>&1; then echo "✔ $what"; return 0; fi
    sleep 2
  done
  echo "✘ $what: no respondió a tiempo" >&2
  return 1
}

docker compose up -d

wait_for "PostgreSQL acepta conexiones" 30 \
  docker compose exec -T postgres pg_isready -U "$PG_USER" -d "$PG_DB"
docker compose exec -T postgres psql -U "$PG_USER" -d "$PG_DB" -tAc 'select version()' | sed 's/^/  /'

wait_for "HAPI FHIR responde /fhir/metadata" 120 curl -fsS "$HAPI_URL/metadata"
curl -fsS "$HAPI_URL/metadata" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const c=JSON.parse(s);console.log(`  ${c.software?.name} ${c.software?.version} · FHIR ${c.fhirVersion}`);if(c.fhirVersion!=="4.0.1"){console.error("✘ se esperaba FHIR R4 (4.0.1)");process.exit(1);}})'

wait_for "Toxiproxy responde /version" 30 curl -fsS "$TOXIPROXY_URL/version"
echo "  Toxiproxy $(curl -fsS "$TOXIPROXY_URL/version")"

echo "Infraestructura de Sutura lista."
