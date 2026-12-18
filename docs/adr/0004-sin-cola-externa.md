# ADR 0004 — PostgreSQL como única cola; sin framework de colas

- **Estado:** Propuesto (borrador asistido por IA; pendiente de revisión)
- **Fecha:** 2026-12-18

## Contexto
Las garantías de entrega (aceptación durable, deduplicación, FIFO por (canal, agregado),
registro de intentos) se apoyan en transacciones. Un sistema de colas externo duplicaría el
estado y obligaría a coordinar dos sistemas sin transacciones distribuidas.

## Decisión
- Las tablas de **entrada y salida** en PostgreSQL son la cola.
- Los workers se despiertan con `LISTEN/NOTIFY`, que es **solo un aviso**: el polling periódico
  es obligatorio y todo debe funcionar con `NOTIFY` desactivado.
- Un worker por agregado, mediante un bloqueo advisory de sesión sobre una conexión dedicada.
  La salida usa leases porque el envío ocurre fuera de la base.
- Sin PgBouncer en modo transacción.

## Consecuencias
- La aceptación, el procesamiento y la salida comparten transacciones: no hay ventanas entre
  dos sistemas.
- La capacidad queda acotada por PostgreSQL. Es suficiente y honesto para el alcance del proyecto.
- El diseño detallado se especifica en [garantías de entrega](../spec/garantias-de-entrega.md).
