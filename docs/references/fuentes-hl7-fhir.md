# Fuentes HL7, FHIR y Node.js verificadas

Registro de las fuentes oficiales contra las que se verificaron las decisiones de diseño de Sutura.
Es una referencia, no una especificación: las reglas de Sutura viven en [`docs/spec/`](../spec/).

## Tablas HL7 v2 (HL7 Terminology)

| Tabla | Uso | Fuente |
|---|---|---|
| 0123 Result Status | OBR-25 | [JSON vigente](https://terminology.hl7.org/CodeSystem-v2-0123.json) · [HTML 6.0.2](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0123.html) |
| 0085 Observation Result Status | OBX-11 | [JSON vigente](https://terminology.hl7.org/CodeSystem-v2-0085.json) · [HTML 6.0.2](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0085.html) |
| 0038 Order Status | ORC-5 | [JSON vigente](https://terminology.hl7.org/CodeSystem-v2-0038.json) · [HTML 6.0.2](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0038.html) |
| 0119 Order Control | ORC-1 | [JSON vigente](https://terminology.hl7.org/CodeSystem-v2-0119.json) · [HTML 6.0.2](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0119.html) |

- **2026-12-18 (diseño inicial):** se leyeron las páginas HTML de la edición 6.0.2, porque las de la
  edición vigente solo mostraban un aviso de redirección.
- **2026-12-18 (revalidación de M0):** se leyeron los recursos JSON vigentes (CodeSystem versión
  3.0.0, fecha 2019-12-01). **No hay diferencias** de códigos ni de significados respecto de la
  6.0.2 en las cuatro tablas.
- **Limitación:** no se pudo confirmar el número de edición de HL7 Terminology, porque la página
  de historial no lista versiones. La tabla 0119 completa se leyó en parte; los códigos que usa
  el MVP están confirmados.

Puntos semánticos que sostienen el diseño:
- **X tiene significados distintos.** En 0123 es "sin resultados; orden cancelada". En 0085 es
  "no se pueden obtener resultados para esta observación".
- **F en 0123** "solo puede cambiarse con un resultado corregido".
- **C en 0085** "reemplaza un resultado final".

## FHIR R4 (4.0.1)

- [RequestStatus](https://hl7.org/fhir/R4/codesystem-request-status.html): códigos planos, sin `corrected`.
- [ObservationStatus](https://hl7.org/fhir/R4/codesystem-observation-status.html): `corrected` es un subtipo de `amended`.
- [DiagnosticReportStatus](https://hl7.org/fhir/R4/codesystem-diagnostic-report-status.html):
  `preliminary` es un subtipo de `partial`; `corrected` y `appended` son subtipos de `amended`.
- [Meta.source](https://hl7.org/fhir/R4/resource-definitions.html#Meta.source): URI del
  sistema de origen; para más detalle, un recurso Provenance.

## Guía HL7 v2-to-FHIR 1.0.0 (STU 1)

Los mapas de conceptos están marcados como experimentales.

- [0123 → DiagnosticReport.status](https://hl7.org/fhir/uv/v2mappings/ConceptMap-table-hl70123-queries-to-diagnostic-report-status.html)
- [0085 → Observation.status](https://hl7.org/fhir/uv/v2mappings/ConceptMap-table-hl70085-to-observation-status.html)
- [0119 → RequestStatus](https://hl7.org/fhir/uv/v2mappings/ConceptMap-table-hl70119-to-request-status.html):
  CA → `active` (es un pedido de cancelación, no su confirmación).
- Mapas de segmentos:
  - [ORC → ServiceRequest](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-orc-to-servicerequest.html):
    el estado sale de ORC-5, o de ORC-1 si ORC-5 no viene.
  - [OBR → ServiceRequest](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-obr-to-servicerequest.html):
    ningún campo alimenta `status`.
  - [OBR → DiagnosticReport](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-obr-to-diagnosticreport.html):
    OBR-22 → `issued`; si falta OBR-25, la guía lo considera un error.
  - [OBX → Observation](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-obx-to-observation.html).
- [Tabla 0038 sin mapa publicado](https://hl7.org/fhir/uv/v2mappings/unspecified_mapping.html).

## Node.js

- [Calendario oficial](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json) y
  [versiones](https://nodejs.org/en/about/previous-releases): v26 Active LTS desde 2026-10-28
  hasta su fin de vida el 2029-04-30; v24 en mantenimiento desde 2026-10-20.
- [TypeScript en Node 26](https://nodejs.org/docs/latest-v26.x/api/typescript.html): *type
  stripping* estable; se eliminó `--experimental-transform-types`.
