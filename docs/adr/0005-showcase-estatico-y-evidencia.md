# ADR 0005 — Showcase estático alimentado por paquetes de evidencia

- **Estado:** Propuesto (borrador asistido por IA; pendiente de revisión)
- **Fecha:** 2026-12-18

## Contexto
El proyecto tiene que ser comprensible para quien visita el portfolio (recruiters e ingenieros),
sin exponer un motor en vivo y sin agregar al núcleo nada motivado por lo visual.

## Decisión
- El **Sutura Showcase** es un sitio estático (React + Vite) que lee **paquetes de evidencia**:
  JSON versionado con esquema, generado por `sutura evidence export` a partir de corridas reales
  de CI (nivel 2).
- Cada paquete trae un manifiesto (SHA de git, enlace a la corrida de CI, semillas, hashes).
  Todo dato mostrado enlaza a su origen.
- Un paquete inválido rompe el build del sitio.
- El Showcase solo puede depender de `src/hl7v2` (para anotar mensajes con el parser real) y del
  esquema de `src/evidence`. Lo verifica dependency-cruiser.
- El exportador solo lee lo que ya existe por razones operativas (bitácora, reportes, métricas).

## Consecuencias
- No hay superficie de ataque ni costo de operación, y el sitio no se rompe durante una visita.
- La evidencia es verificable porque el repositorio y sus corridas de CI son públicos.
- No hay interacción en vivo. Un modo local contra el motor queda para después del MVP.
