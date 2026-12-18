# Sutura

Motor de integración sanitaria **HL7 v2 → estado canónico → HL7 v2 / FHIR R4**, diseñado para
que sus garantías se puedan **verificar**. No alcanza con afirmar que "no pierde ni duplica
mensajes": cualquiera puede ejecutar escenarios, provocar fallos (duplicados, reordenamientos,
caídas del proceso, sistemas externos caídos) y comprobar las invariantes.

> **Estado: M0 — base del proyecto.** Están listos el repositorio, los límites entre módulos
> verificados, las reglas de determinismo y la infraestructura local. El flujo clínico de punta
> a punta llega en M1. Ver el [plan v3.2](docs/plan-v3.2.md).

Todos los datos del proyecto son **sintéticos**. Nunca se usan datos reales de pacientes.

## Qué va a demostrar

| Hito | Capacidad |
|---|---|
| M1 | Integración de punta a punta: clínica → motor → laboratorio → motor → clínica + FHIR |
| M2 | Semántica HL7 (estados OBR-25/OBX-11, correcciones, correlación) y transformación a FHIR |
| M3 | Integridad ante duplicados y concurrencia (idempotencia en dos planos, FIFO por agregado) |
| M4 | Recuperación ante caídas reales (SIGKILL, red, mensajes veneno) sin pérdidas ni duplicados |
| M5 | Verificación reproducible para quien revisa el proyecto |
| M6 | Operación y diagnóstico (trazabilidad, cuarentena, reproceso) |

## Requisitos

- Node.js **26.15.1** (fijado en `.nvmrc`; `npm` rechaza otras versiones). Con nvm: `nvm install && nvm use`.
- Docker con Compose v2.

## Primeros pasos

```bash
nvm use
npm ci
npm run check        # tipos, lint, límites entre módulos y pruebas
npm run infra:smoke  # levanta PostgreSQL, HAPI FHIR y Toxiproxy y verifica que respondan
```

`make demo-m0` ejecuta las dos cosas.

## Infraestructura local

Todo corre en el proyecto Compose `sutura`, con puertos publicados solo en `127.0.0.1`:

| Servicio | Puerto | Para qué |
|---|---|---|
| PostgreSQL 18 | 55432 | almacén canónico y cola (entrada/salida) |
| HAPI FHIR 9 (R4) | 58080 | sistema externo FHIR y validador (`$validate`) |
| Toxiproxy | 58474 | fallas de red reales (a partir de M4) |

Las credenciales son de desarrollo local y no son secretas. Para cambiar un puerto ocupado,
copiá `.env.example` a `.env`.

- **Bajar los servicios:** `npm run infra:down`.
- **Borrar también los datos de Sutura:** `docker compose down -v`. Desde esta carpeta, solo
  afecta al proyecto `sutura`.

## Estructura

```
src/hl7v2      parser/serializador HL7 v2 (puro; también corre en el navegador)
src/mllp       codec MLLP sobre bytes (puro)
src/core       dominio y casos de uso (sin E/S; tiempo, IDs y aleatoriedad por puertos)
src/adapters   PostgreSQL, TCP/MLLP, cliente FHIR, reloj real
src/sim        actores simulados, fallas, escenarios y oráculo (prueba el motor como caja negra)
src/evidence   paquete de evidencia para el Showcase
src/cli        CLI `sutura`
showcase/      sitio estático que explica y demuestra el trabajo (a partir de M1)
```

Los límites entre módulos se verifican en CI: `npm run boundaries` usa dependency-cruiser y
ESLint aplica las reglas de determinismo. Hay pruebas que comprueban que esas reglas **fallan**
ante una violación (`test/guards/`).

## Documentación

- [Plan v3.2](docs/plan-v3.2.md): alcance, arquitectura, semántica y roadmap.
- [Decisiones de arquitectura (ADR)](docs/adr/).
- [Especificaciones](docs/spec/): garantías, estados, claves naturales, invariantes y compatibilidad HL7.
- [Uso de IA en el desarrollo](docs/ai-usage.md).
- [Fuentes HL7 y FHIR verificadas](docs/references/fuentes-hl7-fhir.md).

## Licencia

[MIT](LICENSE).
