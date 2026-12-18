# ADR 0001 — Stack

- **Estado:** Propuesto (borrador asistido por IA; pendiente de revisión)
- **Fecha:** 2026-12-18

## Contexto
Sutura tiene que demostrar dominio de integración sanitaria y un control técnico total del
código, incluido el desarrollado con ayuda de IA. Lo central es el motor (mensajería,
transacciones, semántica), no una aplicación de administración. El autor domina Node.js,
TypeScript, React y PostgreSQL.

## Decisión
- **Node.js 26 LTS**, fijado en 26.15.1 (`.nvmrc`, `engines`, `engine-strict`). Está en Active
  LTS desde 2026-10-28 y tiene soporte hasta 2029-04-30. Node 24 está en mantenimiento desde
  2026-10-20. El TypeScript se ejecuta directamente con *type stripping*, que en Node 26 es
  estable y rechaza la sintaxis no borrable (enums, namespaces, parameter properties). Eso
  coincide con `erasableSyntaxOnly`.
- **TypeScript 6.0.3**, no 7.x. typescript-eslint 8.76 declara compatibilidad con TypeScript
  mayor o igual a 4.8.4 y menor a 6.1.0. Se revisa cuando typescript-eslint admita la 7.
- **PostgreSQL 18.7**, no 19.0. La 19.0 es la primera versión de su rama; la 18 es madura y
  tiene soporte por años.
- **HAPI FHIR 9.0.0 (R4)** como sistema externo y validador.
- **Toxiproxy 2.13.0** para fallas de red.
- `pg` con SQL escrito a mano; Vitest, ESLint (typescript-eslint) y dependency-cruiser.
- Imágenes de Compose fijadas por etiqueta exacta. Cuando exista una imagen propia del motor,
  la base de Node se fijará por digest.

## Consecuencias
- Un solo lenguaje para el motor, los actores, los escenarios, la CLI y el Showcase.
- Riesgo de compatibilidad con Node 26: verificado en M0 con la verificación completa, que pasa.
  **Respaldo:** Node 24, hasta su fin de vida (2028-04-30).
- Sin ORM: los bloqueos y las transacciones quedan visibles en el código.

## Alternativas descartadas
- **Rails:** rinde en CRUD y administración, que no es el núcleo del proyecto.
- **Java con HAPI v2:** es la referencia de la industria, pero quitaría el parser como pieza
  demostrable y no es el lenguaje fuerte del autor.
- **TypeScript 7:** incompatible hoy con typescript-eslint.
