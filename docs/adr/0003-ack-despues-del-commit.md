# ADR 0003 — ACK en modo original después del commit de aceptación

- **Estado:** Propuesto (borrador asistido por IA; pendiente de revisión)
- **Fecha:** 2026-12-18

## Contexto
En el modo de ACK original de HL7 v2, AA significa "aceptado por la aplicación". Un motor que
almacena y reenvía necesita separar la **aceptación** (el mensaje está guardado de forma
durable) del **procesamiento** (los efectos de negocio están aplicados).

## Decisión
- Se responde **AA solo después del commit** que persiste el mensaje crudo y su clave de
  deduplicación. Si la base no está disponible, no hay ACK y se cierra la conexión, para que el
  emisor reintente.
- Un error estructural (por ejemplo, MSH inválido) se responde con **AR** y un segmento ERR, y el
  mensaje se guarda para auditoría.
- Un duplicado de transporte recibe **el ACK original guardado**, byte a byte.
- Los errores de procesamiento posteriores a la aceptación **no vuelven en el ACK**: van a
  cuarentena o a una cola de trabajo, con trazabilidad.
- El ACK lleva el MSH-12 del mensaje recibido.

## Consecuencias
- Ningún mensaje confirmado se pierde ante una caída posterior (cubierto por la matriz de caídas de M4).
- El emisor no se entera de los rechazos de negocio por el ACK: hacen falta operación y
  runbooks (M6).
- El modo de ACK mejorado (MSH-15/16, commit ACK + ACK de aplicación) es la forma estándar de
  separar ambos momentos. Queda para después del MVP.
