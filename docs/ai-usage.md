# Uso de IA en el desarrollo de Sutura

Sutura se desarrolla con ayuda de IA (Claude Code), sin ceder comprensión ni control técnico.
Este registro deja visible qué se delegó, qué se revisó y qué se rechazó, hito por hito.

## Reglas

1. **Las especificaciones se escriben a mano, antes del código.** Garantías de entrega, máquinas
   de estado, claves naturales, invariantes y compatibilidad HL7 (`docs/spec/`) las redacta el
   autor. La IA implementa contra esas especificaciones y sus pruebas, nunca al revés.
2. **Barrera objetiva.** Las pruebas tienen que detectar errores sin importar quién escribió el
   código: autopruebas de los límites y del determinismo desde M0, y mutation testing (Stryker)
   con umbral desde M5.
3. **No se delega sin especificación previa** la semántica de entrega ni las invariantes.
4. **Usos adecuados:** base técnica y configuración, borradores de ADR para revisar, borradores
   del corpus HL7 sintético, filas de mapeo contrastadas con la guía v2-to-FHIR, revisión de
   código y borradores de textos del Showcase revisados contra la evidencia.
5. **Transparencia:** los commits asistidos indican la coautoría.

## Registro

### M0 — Especificación y base

| Tema | Detalle |
|---|---|
| **Delegado** | Base técnica: `package.json` con Node 26 fijado, TypeScript estricto (`erasableSyntaxOnly`), ESLint con reglas de determinismo, dependency-cruiser con límites entre módulos, autopruebas de esas reglas, `compose.yaml` aislado, prueba de humo, CI de nivel 1, README |
| **Borradores para revisar** | ADR 0001 a 0005, en estado *Propuesto* |
| **No delegado** | Contenido de `docs/spec/`: la IA dejó solo la estructura con títulos |
| **Verificado con fuentes** | Tablas HL7 0123/0085/0038/0119, estados FHIR R4, mapas de la guía v2-to-FHIR y calendario de Node.js (ver `docs/references/fuentes-hl7-fhir.md`) |
| **Corregido por la verificación** | TypeScript 7 descartado: typescript-eslint 8.76 solo admite TypeScript menor a 6.1, así que se fijó 6.0.3. PostgreSQL 19.0 descartado en favor de 18.7 (ver ADR 0001) |
