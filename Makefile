.PHONY: check infra-up infra-smoke infra-down demo-m0

# Verificación estática y pruebas (nivel 1 local).
check:
	npm run check

infra-up:
	docker compose up -d

# Levanta y verifica PostgreSQL, HAPI FHIR y Toxiproxy del proyecto `sutura`.
infra-smoke:
	bash scripts/infra-smoke.sh

# Baja solo los contenedores del proyecto `sutura` (conserva el volumen de datos).
infra-down:
	docker compose down

# Demostración de M0: base verificada + infraestructura levantada.
demo-m0: check infra-smoke
