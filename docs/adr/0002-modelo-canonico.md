# ADR 0002 — Estado canónico relacional versionado; FHIR como proyección

- **Estado:** Propuesto (borrador asistido por IA; pendiente de revisión)
- **Fecha:** 2026-12-18

## Contexto
Las garantías de Sutura (deduplicación, secuenciación por agregado, bloqueos, invariantes)
necesitan claves naturales, restricciones y versionado. El pasaje de estados v2 a FHIR pierde
información, y guardar recursos FHIR en JSONB empujaría a construir un segundo servidor FHIR.

## Decisión
- El estado canónico vive en **tablas relacionales versionadas** (paciente, orden con su informe
  y sus observaciones), con semántica y conjuntos de valores alineados a FHIR R4.
- El JSON FHIR es una **proyección determinista** del estado canónico. Se publica en HAPI como un
  paquete `transaction` por versión canónica, con ids UUIDv5 derivados de la clave natural.
- El mensaje v2 original se guarda **inmutable** y se vincula a cada versión (procedencia).
- Sutura **no expone** una API FHIR propia en el MVP.

## Consecuencias
- Las invariantes se expresan como consultas SQL sobre claves naturales.
- HAPI es un sistema externo de verdad: puede caerse o rechazar recursos, y eso se prueba.
- Hay que mantener una tabla de mapeo v2 → FHIR (guía HL7 v2-to-FHIR 1.0.0) con referencias.

## Alternativas descartadas
- **Recursos FHIR en JSONB como estado canónico:** dificulta las restricciones y la
  secuenciación, y pierde semántica v2.
- **HAPI como almacén canónico:** rompe la separación entre el motor y los sistemas externos.
