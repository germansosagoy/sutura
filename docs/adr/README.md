# Decisiones de arquitectura (ADR)

Cada ADR registra una decisión, su contexto y sus consecuencias. Los marcados como **Propuesto**
son borradores redactados con asistencia de IA a partir del diseño acordado. Pasan a **Aceptado**
cuando el autor los revisa.

| # | Decisión | Estado |
|---|---|---|
| [0001](0001-stack.md) | Stack: Node.js 26 LTS, TypeScript 6.0, PostgreSQL 18, HAPI FHIR 9 | Propuesto |
| [0002](0002-modelo-canonico.md) | Estado canónico relacional versionado; FHIR como proyección | Propuesto |
| [0003](0003-ack-despues-del-commit.md) | ACK en modo original después del commit de aceptación | Propuesto |
| [0004](0004-sin-cola-externa.md) | PostgreSQL como única cola; sin framework de colas | Propuesto |
| [0005](0005-showcase-estatico-y-evidencia.md) | Showcase estático alimentado por paquetes de evidencia | Propuesto |
