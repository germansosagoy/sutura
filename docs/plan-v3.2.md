# Sutura — plan v3.2 (antes "ClinicBridge")

Repositorio: `~/Projects/personal/sutura`. CLI: `sutura`.

## Contexto
Sutura es un proyecto de portfolio con dos objetivos que se refuerzan entre sí:
1. **Demostrar ingeniería real de integración sanitaria.** Un motor HL7 v2 → estado canónico →
   v2/FHIR, con garantías de entrega, recuperación ante fallos y verificación reproducible. Un
   ingeniero senior de Healthcare IT puede clonarlo, ejecutar escenarios, provocar fallos y
   comprobar las garantías.
2. **Hacer comprensible ese trabajo.** Un sitio *Sutura Showcase* (React), principalmente
   de lectura, con datos sintéticos y evidencia de ejecuciones reales, pensado para un recruiter
   o un ingeniero que visita el portfolio.

La v3.1 conservó la dirección y las decisiones de la v3: corrigió ocho puntos de precisión
técnica e incorporó el Showcase sin agregar al núcleo nada motivado por lo visual. La v3.2
resuelve seis puntos semánticos y operativos, verificados contra la documentación oficial de
HL7, FHIR y Node.js (ver "Fuentes verificadas"), y queda **cerrada para empezar M0**.

## Cambios de la v3.2
1. Dos máquinas de estado separadas: **informe** (OBR-25, tabla 0123) y **observación**
   (OBX-11, tabla 0085), con la diferencia semántica de X.
2. Correcciones: un F modificado **nunca** se convierte en C. Se definen C sin historial y el
   tratamiento de F y C que llegan en distinto orden temporal.
3. `ServiceRequest.status` sale del ciclo de vida de la orden (ORC-5, o ORC-1 si falta), nunca
   de OBR-25 ni de OBX-11.
4. FIFO por (canal, agregado) con estacionamiento sin interbloqueo y una regla de dependencias
   verificable.
5. Registro durable de intentos (incluidos los interrumpidos) y conexión dedicada para los
   bloqueos advisory de sesión.
6. Node.js 26 LTS; matriz de compatibilidad del parser con HL7 2.5.1 como versión objetivo.
7. Ajuste de consistencia interna: el estacionamiento pasa a M2, porque S4a lo necesita.

## Cambios de la v3.1
1. Máquinas de estado OBR-25 y OBX-11 corregidas, ordenadas por OBR-22. Tratamiento explícito
   de X y de los códigos no soportados.
2. Idempotencia en dos planos separados: entregas de red repetidas y efectos de negocio duplicados.
3. `LISTEN/NOTIFY` solo como aviso; polling obligatorio; FIFO con alcance definido y verificable.
4. En FHIR se separan tres identidades: la del recurso, la de su versión y la del mensaje.
   Provenance entra al MVP.
5. Claves naturales completas para paciente, orden, informe y observación.
6. Conteo de intentos que sobrevive a transacciones abortadas y a caídas del proceso.
7. Tres niveles de pruebas: CI rápido, extendido y caos manual.
8. Node.js fijado; criterios de aceptación del parser HL7 y del MLLP.
9. **Showcase** desde M1 hasta M6, alimentado por paquetes de evidencia. **Reemplaza a la
   consola React opcional de la v3.**

## Decisiones de la v3 que se mantienen
Node.js + TypeScript; PostgreSQL como único almacén y única cola; SQL escrito a mano con `pg`;
sin framework de colas; sin simulación determinista propia ni persistencia en memoria; estado
canónico relacional versionado con semántica FHIR y el JSON FHIR como proyección; HAPI FHIR como
sistema externo y validador; parser HL7 v2 propio; escenarios en TypeScript que tratan al motor
como caja negra; invariantes reutilizables como `sutura check`; failpoints solo en los adaptadores;
roadmap por capacidad demostrada; honestidad sobre lo "distribuido".

## Stack
| Pieza | Para qué |
|---|---|
| **Node.js 26 LTS ("Lithium")**, versión exacta fijada en M0 (hoy es 26.15.1) en `.nvmrc`, `engines` (`>=26 <27`) y la imagen Docker (por digest) | ver "Por qué Node.js 26" debajo |
| TypeScript estricto | lenguaje único para motor, actores, escenarios, CLI y Showcase |
| PostgreSQL | almacén, cola, bloqueos advisory, `LISTEN/NOTIFY` |
| `pg` + SQL a mano + migraciones SQL | las garantías se ven en el código |
| `net` de Node | MLLP |
| HAPI FHIR R4 (Docker) | sistema externo y `$validate` |
| Toxiproxy | fallas de red, incluido el toxic `slicer` para fragmentar TCP |
| Vitest · fast-check · Stryker | pruebas, propiedades y modelos con semilla, mutation testing |
| pino · `prom-client` | logs estructurados y métricas |
| Docker Compose | levantar todo con un comando |
| **React + Vite (sitio estático)** | Showcase; consume paquetes de evidencia, no un motor en vivo |

**Por qué Node.js 26 y no 24**
- Al 2026-12-18, Node 26 está en Active LTS (desde 2026-10-28); pasa a mantenimiento el
  2027-10-20 y llega a fin de vida el 2029-04-30.
- Node 24 ya está en mantenimiento (desde 2026-10-20) y llega a fin de vida el 2028-04-30.
- Elegir 26 da un año más de soporte y correcciones activas durante el desarrollo.
- *Type stripping* es estable y viene activado por defecto. Node 26 eliminó
  `--experimental-transform-types`, así que enums, namespaces y parameter properties se
  rechazan. Eso coincide con `erasableSyntaxOnly`: el runtime refuerza la regla que ya teníamos.
- **Riesgo:** compatibilidad de dependencias (`pg`, Vitest, Stryker, fast-check, pino,
  `prom-client`). Se verifica en el CI de M0. Si algo bloquea, el respaldo es Node 24 y la
  decisión queda en un ADR.
- A partir de Node 27, el proyecto Node pasa a una versión mayor por año y todas las líneas
  serán LTS. No afecta al MVP; la próxima migración sería a la siguiente LTS.

## Arquitectura
**Procesos:** `sutura engine` (escuchas MLLP + procesador de entrada + despachador de salida; N
instancias para concurrencia) · `sutura actor clinic` / `sutura actor lab` (sistemas simulados con
perfiles) · `sutura` (CLI de escenarios, chequeos, operación y exportación de evidencia) ·
PostgreSQL, HAPI, Toxiproxy.

**Topología del MVP:** Clínica → Motor → Laboratorio (ORM); Laboratorio → Motor → Clínica
(ORU v2 con MSH reescrito) + HAPI (paquete transaccional FHIR).

**Módulos**
| Módulo | Puede depender de |
|---|---|
| `hl7v2` (puro, sin APIs de Node) | nada |
| `mllp` (codec puro sobre bytes) | nada |
| `core/domain`, `core/app` | `hl7v2` |
| `adapters` | `core`, `mllp`, `hl7v2` |
| `sim` (actores, fallas, escenarios, oráculo) | `hl7v2`, `mllp`; nunca `core` |
| `evidence` (esquema del paquete + exportador) | lee la bitácora y los reportes; no depende de `core/app` |
| `cli` | todos los módulos del motor |
| `showcase/` (paquete aparte: corre en el navegador) | **solo `hl7v2` y los tipos de `evidence`** |

Que `hl7v2` sea puro permite que el Showcase **use el parser real** para anotar mensajes en el
navegador. Es una prueba concreta de que el límite entre módulos funciona.

## Claves naturales
| Entidad | Clave natural | Notas |
|---|---|---|
| Mensaje | (canal configurado, MSH-3, MSH-4, MSH-10) | el emisor se valida contra el canal de la conexión |
| Paciente | (autoridad PID-3.4 → namespace, PID-3.1, tipo PID-3.5 = MR) | si falta PID-3.4, se usa la autoridad por defecto del canal; las demás repeticiones de PID-3 quedan como identificadores secundarios |
| Orden / ServiceRequest | número del solicitante: (EI.2 namespace, o MSH-3 del solicitante si falta; EI.1) de ORC-2/OBR-2 | clave alternativa: número del laboratorio (namespace, EI.1) de ORC-3/OBR-3, única una vez asignada |
| Informe / DiagnosticReport | número del laboratorio (OBR-3) | 1:1 con OBR en el MVP; si el ORU no trae OBR-3 → cuarentena |
| Observación | (número del laboratorio, OBX-3 código + sistema tal como llega, OBX-4 sub-ID) | **OBX-1 no forma parte de la clave**: es solo la posición dentro del mensaje. OBX-3 repetido sin OBX-4 que lo distinga → cuarentena |

**Límite explícito del MVP:** un ORC/OBR por ORM y un OBR por ORU. Los mensajes con varias
órdenes se aceptan y van a cuarentena como "no soportado". Partirlos en la aceptación queda para
después del MVP.

## Semántica de estados
Fuentes: tablas HL7 0123, 0085, 0038 y 0119 (HL7 Terminology); FHIR R4; guía HL7 v2-to-FHIR
1.0.0 (ver "Fuentes verificadas").

### Principios
- **Tres ciclos de vida independientes:**
  - **informe**: OBR-25, tabla 0123 → `DiagnosticReport.status`;
  - **observación**: OBX-11, tabla 0085 → `Observation.status`;
  - **orden**: ORC-5 o ORC-1 → `ServiceRequest.status`.

  Ninguno se deriva de otro. Solo se cruzan mediante las reglas de consistencia de esta sección.
- **Clave de orden temporal:**
  - En ORU, **OBR-22** (fecha y hora del último cambio de estado del informe) se usa para
    las dos máquinas: OBX no tiene una marca propia de cambio de estado (OBX-19 es la hora del
    análisis, no del cambio de estado). La guía mapea OBR-22 → `DiagnosticReport.issued`, lo que
    es coherente con este uso.
  - En ADT se usa EVN-2.
  - Sin OBR-22 → cuarentena con runbook.
  - Sin OBR-25 → cuarentena: la guía lo considera un error del lado v2.
  - No se usa MSH-7, porque una retransmisión puede cambiarlo.
- **Un ORU se aplica de forma atómica.** Si el informe o cualquier observación cae en
  cuarentena, todo el mensaje va a cuarentena. Nunca se aplica un ORU parcial.
- **Hash clínico:** valor, tipo de valor, unidades, rango, interpretación y notas. **Excluye el
  estado** (lo gobiernan las máquinas), MSH, OBX-1 y OBR-22.

### Clasificación por tiempo (común a las dos máquinas de resultados)
Para cada informe u observación, según su clave natural:
1. Mismo (OBR-22, estado, hash) que **alguna** versión guardada → duplicado de negocio → sin efecto.
2. Mismo OBR-22 que la versión vigente, pero distinto estado o hash → ambiguo → cuarentena.
3. OBR-22 anterior a la versión vigente → **mensaje tardío** → tabla de mensajes tardíos.
4. OBR-22 posterior → **mensaje nuevo** → tabla de transiciones de la máquina correspondiente.

Una **reafirmación** (mensaje nuevo con el mismo estado y el mismo contenido que la versión
vigente) no crea versión ni mueve la marca temporal vigente; queda en la bitácora.

### Máquina del informe: OBR-25 (tabla 0123)
Semántica relevante de la tabla:
- **F**: resultados finales, guardados y verificados; *solo pueden cambiarse con un resultado
  corregido*.
- **C**: corregido, final; un resultado de una orden ya finalizada que fue corregido.
- **X**: *sin resultados; orden cancelada*. **Es un evento de la orden**, no de un análisis.

Soportados en el MVP: P, F, C, X.
- O, I, S, A, R, M y N → cuarentena "estado de informe no soportado".
- Y y Z → cuarentena "código válido solo en consultas".

| Vigente ↓ / entrante → | P | F | C | X |
|---|---|---|---|---|
| ∅ | aplica | aplica | aplica + aviso *C sin historial* | aplica |
| P | aplica (actualización) | aplica | aplica + aviso *C sin final registrado* | **cuarentena**: cancelar una orden que ya emitió preliminares contradice "sin resultados" |
| F | cuarentena: regresión | mismo contenido: reafirmación; distinto: **cuarentena *F modificado sin corrección*** | aplica | cuarentena: cancelación de un final |
| C | cuarentena: regresión | mismo contenido: reafirmación + aviso; distinto: cuarentena *F posterior a una corrección* | aplica (corrección adicional) | cuarentena |
| X | cuarentena | cuarentena | cuarentena | reafirmación |

### Máquina de la observación: OBX-11 (tabla 0085)
Semántica relevante de la tabla:
- **C**: el registro es una corrección y *reemplaza un resultado final*.
- **X**: *no se pueden obtener resultados para esta observación*. **Afecta solo a esa
  observación**: no cancela la orden ni el informe.

Soportados en el MVP: P, F, C, X. Los demás → cuarentena con su motivo:
- **D** (borrar el OBX) y **W** (publicado por error, por ejemplo para el paciente equivocado):
  severidad alta;
- U, A, B, V, I, N, O y R;
- S, que la tabla marca como deprecado desde 2.6.

| Vigente ↓ / entrante → | P | F | C | X |
|---|---|---|---|---|
| ∅ | aplica | aplica | aplica + aviso *C sin historial* | aplica |
| P | aplica (actualización) | aplica | aplica + aviso *C sin final registrado* | **aplica**: la medición no pudo completarse; el preliminar queda en el historial |
| F | cuarentena: regresión | mismo contenido: reafirmación; distinto: **cuarentena *F modificado sin corrección*** | aplica | cuarentena: retirar un final requiere C, D o W |
| C | cuarentena: regresión | mismo contenido: reafirmación + aviso; distinto: cuarentena | aplica | cuarentena |
| X | cuarentena | cuarentena | cuarentena | reafirmación |

La única diferencia entre las dos tablas es **P → X**: en la observación es válido (una medición
que no se pudo completar); en el informe va a cuarentena (una orden cancelada después de emitir
resultados). Es exactamente la diferencia entre las definiciones de X en 0085 y en 0123.

### Mensajes tardíos (OBR-22 anterior a la versión vigente)
"Superado" significa: sin efecto, registrado en la bitácora, sin cuarentena.

| Tardío ↓ / vigente → | P | F | C | X |
|---|---|---|---|---|
| P | superado | superado | superado | informe: cuarentena · observación: superado |
| F | cuarentena: revela una regresión | mismo contenido: superado; distinto: cuarentena (dos finales distintos sin corrección) | **superado** (la C reemplaza al final) | cuarentena |
| C | cuarentena: revela una regresión | cuarentena: revela un final posterior a una corrección | superado | cuarentena |
| X | cuarentena | cuarentena | cuarentena | superado |

### Consistencia entre informe y observaciones
| OBR-25 | OBX-11 admitidos |
|---|---|
| P | P, F, C, X |
| F | F, C, X |
| C | F, C, X (una corrección puede afectar solo a campos del informe) |
| X | sin OBX, o solo OBX en X |

Cualquier otra combinación → cuarentena.

### Correcciones: casos explícitos
1. **F con contenido distinto y sin C → nunca se convierte en C.** La tabla 0123 exige un
   resultado corregido para cambiar un final, y convertirlo sería cambiar el significado clínico
   de lo que envió el laboratorio. Va a cuarentena *F modificado sin corrección* y el estado
   vigente no cambia. El runbook indica pedir al laboratorio la corrección formal o resolverlo a mano.
2. **C sin historial (∅ → C) o sin final registrado (P → C) → se aplica.** Tanto la tabla 0085
   ("reemplaza un resultado final") como la 0123 ("orden ya finalizada") afirman que existió un
   final. El final pudo emitirse antes de que Sutura recibiera mensajes, perderse o seguir
   en tránsito. El contenido más nuevo es el clínicamente más seguro de entregar. Se registra un
   aviso y una tarea **no bloqueante**: "verificar final faltante". En FHIR el estado es
   `corrected`, coherente con su definición ("modificado después de ser final"), aunque el final
   no haya pasado por Sutura. Si el F llega después con un OBR-22 anterior, se trata como
   tardío y queda superado.
3. **F y C en distinto orden de llegada → decide OBR-22, nunca el orden de llegada:**
| Llega primero → después | Tiempos (OBR-22) | Resultado |
|---|---|---|
| C → F | F(t1) < C(t2) | F tardío → superado |
| F → C | F(t1) < C(t2) | flujo normal |
| C(t1) → F(t2) | final posterior a una corrección | mismo contenido: reafirmación + aviso; distinto: cuarentena |
| C(t2) → C(t1) | corrección vieja después de una nueva | C tardía → superada |
| F(t2) vigente → llega C(t1) | revela un final posterior a una corrección | cuarentena |

### Mapeo a FHIR R4 (guía v2-to-FHIR 1.0.0)
| Estado canónico | `DiagnosticReport.status` (desde OBR-25) | `Observation.status` (desde OBX-11) |
|---|---|---|
| P | preliminary | preliminary |
| F | final | final |
| C | corrected | corrected |
| X | cancelled | cancelled, con la extensión de código alternativo que conserva "X", como indica la guía |

- La proyección sale siempre del **estado canónico**. Las reafirmaciones y los avisos no cambian el estado.
- En R4, `corrected` es un subtipo de `amended` en ambos sistemas de códigos, y en
  DiagnosticReport `preliminary` es un subtipo de `partial`. Un consumidor que filtre por
  `amended` encuentra las correcciones.
- `DiagnosticReport.issued` ← OBR-22.

### Ciclo de vida de la orden: `ServiceRequest.status`
- **Fuente:** ORC-5 (estado de la orden, tabla 0038) cuando está valorado; si no, ORC-1 (código
  de control, tabla 0119), siguiendo el mapa de segmentos ORC de la guía. **Nunca** OBR-25 ni
  OBX-11: el mapa OBR → ServiceRequest de la guía no asigna ningún campo a `status`.
- **ORC-5 → status.** La guía no publica un mapa para la tabla 0038, así que este mapeo es
  propio y queda en un ADR:

| ORC-5 | `ServiceRequest.status` | En el MVP |
|---|---|---|
| IP, SC, A | active | sí |
| CM | completed | sí |
| CA, DC | revoked | sí |
| HD, RP, ER | — | no: la orden no cambia y se crea una tarea |

- **ORC-1 → status**, mapa de la guía, códigos del MVP:
  - NW y OK → `active`;
  - OC, CR y DC → `revoked`;
  - **CA → `active`**: es un *pedido* de cancelación, no su confirmación;
  - RE (observaciones a continuación, habitual en ORU) → no está mapeado → sin cambio.
- **Transiciones:** ∅ → active; active → completed | revoked. Cualquier otra (por ejemplo,
  completed → revoked, revoked → active) → la orden no cambia, se registra un aviso y se crea una
  tarea. **Las anomalías del ciclo de la orden nunca bloquean el procesamiento de resultados**:
  los resultados siguen sus propias máquinas, porque retener un resultado por un problema
  administrativo de la orden es clínicamente peor.
- **Sin derivaciones automáticas:**
  - Un ORU con OBR-25 = F y sin ORC-5 = CM deja la orden en `active`.
  - Un OBR-25 = X sin ORC-5 = CA/DC ni ORC-1 = OC/CR **no** revoca la orden: se crea una tarea
    "cancelación informada solo en el resultado".
  - El actor de laboratorio envía ORC-5 = CM con los finales, y ORC-1 = OC + ORC-5 = CA junto
    con OBR-25 = X.
- Una ORM de la clínica con ORC-1 distinto de NW (por ejemplo, CA) → cuarentena "control de
  orden no soportado". La cancelación desde la clínica sigue en "después del MVP".

### Otras reglas semánticas (sin cambios)
- Correlación por número del solicitante y del laboratorio.
- Paciente del resultado = el de la orden; si no coincide → cuarentena.
- Zona horaria del emisor para TS sin zona.
- UCUM y LOINC con las dos codificaciones, sin conversión de unidades.
- OBX-7 → referenceRange; OBX-8 → interpretation; NTE → note.
- **`""` (nulo explícito de HL7) ≠ campo vacío.** En un A08, `""` borra el valor y el campo
  vacío significa "sin cambios". El parser preserva la diferencia.

## Idempotencia: dos planos
| Plano | Qué se repite | Garantía | Mecanismo | Cómo se verifica |
|---|---|---|---|---|
| Entrada de red | el mismo mensaje físico llega N veces | **se procesa una vez; el ACK es idéntico** | deduplicación de transporte (emisor + MSH-10 + hash sin MSH-7); ACK guardado | entregas recibidas ≥ mensajes procesados; ACK comparados byte a byte |
| Efecto de negocio | el mismo hecho clínico llega con otro MSH-10, se reprocesa o se reintenta tras una caída | **como máximo una versión canónica por (clave natural, OBR-22, estado, hash clínico)** | clasificación por tiempo + restricción `UNIQUE` en la base | invariante SQL: no hay dos versiones con la misma combinación |
| Salida canónica | se reintenta el procesamiento | **una entrada de salida por (destino, versión canónica)** | `UNIQUE (destino, versión_id)` | invariante SQL |
| Salida de red | la misma entrada se envía N veces (lease vencido, ACK perdido) | **al menos una vez**, con identidad estable | MSH-10 fijo por entrada; ids FHIR deterministas | el actor de la clínica registra recepciones; envíos ≥ efectos = 1 |
| Efecto en el destino | depende del destino | exactamente un efecto **si el destino deduplica con la identidad que le damos** | v2: el actor de la clínica deduplica por MSH-10; FHIR: `PUT` con id determinista | invariante externa: un recurso y un contenido por clave en HAPI. Se verifica en M1 si HAPI crea versión en un `PUT` sin cambios; si la crea, la invariante se define sobre el contenido y no sobre `versionId` |

Lo que **no** se promete: exactamente una entrega en la red. No existe sin la cooperación del destino.

## Activación y FIFO
**`LISTEN/NOTIFY` es solo un aviso.**
- Se emite `NOTIFY` dentro de la transacción que crea trabajo. PostgreSQL lo entrega recién en
  el commit y lo descarta si hay rollback. No lleva datos: solo el nombre del canal.
- Las notificaciones pueden perderse (reconexión, reinicio) y no son durables. Por eso el
  **polling es obligatorio**: cada worker consulta cada `T_poll` (configurable; 1 s en los
  escenarios) y hace un barrido completo al conectar o reconectar.
- `LISTEN` usa una conexión dedicada, fuera del pool.
- **Criterio verificable:** la suite extendida corre también con `NOTIFY` desactivado. Todos los
  escenarios deben pasar; solo cambia la latencia.

**Alcance del FIFO (definido con precisión)**
- Entrada: **FIFO por (canal emisor, agregado)**, en orden de aceptación (`seq` asignado en la
  aceptación). Es exacto porque A5 permite un solo mensaje en vuelo por conexión: el siguiente no
  llega hasta que el anterior se confirmó. Entre emisores distintos **no existe orden definido**.
  Eso lo resuelven la semántica (estacionar dependencias, máquinas de estado con OBR-22), no la cola.
  Si un mismo emisor abre varias conexiones en paralelo, el orden entre ellas tampoco está
  definido (queda documentado).
- Procesamiento: un solo worker por agregado (bloqueo advisory, ver "Intentos"), que toma el
  mensaje elegible de menor `seq` según F1–F2. Dentro del bloqueo se asigna `proc_seq`.
- Salida: **FIFO por (destino, agregado)**. Solo la cabeza puede estar en vuelo; un reintento
  puede duplicar la cabeza, pero nunca adelantarla.
- **Invariantes:**
  - para cada (canal, agregado), el orden de `proc_seq` es igual al orden de `seq`, incluidos
    los mensajes reactivados;
  - para cada (destino, agregado), la primera recepción de cada entrada en el actor respeta el
    orden de la salida.

### FIFO y mensajes estacionados
**El problema:** si un mensaje estacionado bloqueara todo su agregado, el mensaje que resuelve
la dependencia podría quedar detrás de él, y ninguno avanzaría hasta el vencimiento.

- **F1 Elegibilidad.** Un mensaje `accepted` es elegible si en **su mismo (canal, agregado)** no
  hay ningún mensaje con `seq` menor en estado `accepted` o `parked`. Los mensajes de otros
  canales del mismo agregado no lo bloquean.
- **F2 Selección.** Entre los elegibles de un agregado se procesa el de menor `seq`, con el
  bloqueo advisory del agregado tomado.
- **F3 Estacionamiento.** El mensaje estacionado sale de la selección y guarda su dependencia
  (`waiting_for` = tipo + clave natural) y su vencimiento. **Sigue reteniendo a los mensajes
  posteriores de su mismo (canal, agregado)**, para mantener el FIFO estricto, pero no retiene a
  otros canales ni a otros agregados.
- **F4 Reactivación.** El mensaje que crea la dependencia, en la misma transacción, devuelve a
  `accepted` a los estacionados que la esperaban (por un índice sobre `waiting_for`), con su
  `seq` original, y emite `NOTIFY`. Si un estacionado vence, pasa a cuarentena y libera la cola
  de su (canal, agregado).
- **F5 Regla de diseño.** Una dependencia solo puede resolverla un mensaje de **otro canal o de
  otro agregado**. Así el mensaje que resuelve nunca queda detrás del que espera.

| Mensaje (canal) | Agregado | Depende de | Lo resuelve |
|---|---|---|---|
| ADT^A04 (clínica) | paciente | — | — |
| ADT^A08 (clínica) | paciente | **nada**: un A08 sin paciente previo lo crea, con aviso | — |
| ORM^O01 (clínica) | orden | paciente | A04 (mismo canal, **otro agregado**) |
| ORU^R01 (laboratorio) | orden | orden | ORM (**otro canal**) |

El A08 no puede depender del A04: los dos son del mismo canal y del mismo agregado, así que el
A04 quedaría detrás del A08 estacionado y ninguno avanzaría (interbloqueo). Por eso un A08 sin
paciente previo lo crea. El grafo de dependencias ORU → ORM → paciente es **acíclico**: no hay
esperas circulares, y el vencimiento acota cualquier espera.

**Verificación**
- S4a ampliado: el ORU llega antes que su ORM → queda estacionado; el ORM se procesa sin
  esperarlo; el ORU se reactiva y se aplica. Un segundo ORU de la misma orden queda detrás del
  primero y se procesa después.
- En S7 se intercalan al azar A04, ORM y ORU entre canales.
- La invariante de `proc_seq` frente a `seq` incluye los mensajes reactivados.

## Intentos, caídas y transacciones abortadas
**El problema:** si el contador de intentos se incrementa dentro de la transacción de
procesamiento, un rollback o la muerte del proceso lo deshacen. Un mensaje que tumba el proceso
quedaría en un bucle infinito.

**Registro durable de intentos.** Hay dos tablas, `processing_attempts` (entrada) y
`delivery_attempts` (salida), con un registro por intento: `started_at`, dueño (proceso y PID
del backend de PostgreSQL), `outcome` (`ok | transient | error | business | interrupted`),
clase de error y SQLSTATE. Contar intentos es consultar esos registros: no existe un contador
mutable que un rollback pueda deshacer.

**Ciclo de un intento de entrada**
1. El worker obtiene del pool una **conexión dedicada** y la usa en exclusiva durante todo el ciclo.
2. `pg_try_advisory_lock(<clase "agregado">, <id del agregado>)`. Se usa la forma de dos
   enteros, con un espacio propio que no choca con otros usos, y el id surrogado (bigint) del
   agregado, sin hash. Si no lo obtiene, el agregado está en manos de otro worker.
3. **Transacción 1** (corta y confirmada):
   - marca como `interrupted` todo intento del agregado con `outcome` nulo; por construcción,
     solo puede pertenecer a un dueño anterior del bloqueo que perdió su sesión;
   - elige la cabeza según F1–F2;
   - si la cabeza acumula `N_crash` intentos `interrupted` o `N_err` intentos `error`, la pasa a
     `failed`, bloquea el agregado, alerta y termina;
   - si no, inserta el intento nuevo.
4. **Transacción 2:** procesamiento (P1). `outcome = ok` (o `business`, si estaciona o pone en
   cuarentena) se escribe **en la misma transacción que los efectos**.
5. Si hay una excepción: rollback y **transacción 3**, que registra `transient` o `error` según
   el SQLSTATE y la clase de la excepción.
6. `pg_advisory_unlock` y devolución de la conexión al pool. **Si el unlock falla o el estado de
   la sesión es incierto, la conexión se destruye** (en node-postgres, `release` con error) en
   lugar de volver al pool: al cerrarse la sesión, se libera el bloqueo.

**Por qué funciona:** un bloqueo de sesión vive exactamente lo que vive su conexión. Si el
proceso muere en cualquier punto, PostgreSQL cierra la sesión y libera el bloqueo; el siguiente
dueño encuentra el intento sin resultado y lo marca `interrupted`. Un rollback nunca borra un
intento: o ya estaba confirmado (transacción 1), o su resultado se confirma junto con los
efectos (transacción 2).

**Reglas de conexión**
- Una conexión dedicada por worker activo, que **nunca vuelve al pool con un bloqueo tomado**. El
  adaptador encapsula el ciclo completo y no expone el bloqueo suelto (prueba unitaria + regla de lint).
- Sin PgBouncer en modo transacción, porque rompe los bloqueos de sesión y `LISTEN`. Si alguna
  vez se agrega un pooler, solo en modo sesión (ADR).
- Tamaño del pool ≥ workers + 1 conexión `LISTEN` por proceso + despachador + operaciones. Se
  verifica contra `max_connections` al arrancar.
- Las conexiones de worker configuran `idle_in_transaction_session_timeout` (termina la sesión
  de una transacción colgada y, con ella, libera el bloqueo) y keepalives TCP (detectan un host
  muerto). La conexión `LISTEN` no usa ese timeout.

**Clasificación**
| Resultado | Ejemplo | Acción |
|---|---|---|
| `transient` | 40001 (serialización), 40P01 (deadlock), pérdida de conexión que se pudo registrar | reintento con backoff (`not_before`); no cuenta como falla |
| `error` | excepción de código, 57014 (statement timeout) | cuenta; con `N_err` = 5 → `failed` |
| `interrupted` | el proceso o la sesión murieron durante el intento | cuenta; con `N_crash` = 3 → `failed` |
| `business` | cuarentena o estacionamiento | no es una falla |

`failed` bloquea solo ese agregado y dispara una alerta. Los demás siguen.

**Limitación documentada:** un reinicio de PostgreSQL interrumpe los intentos en curso, y cada
uno suma un `interrupted`. Con `N_crash` = 3, un mismo mensaje tolera dos reinicios consecutivos.

**Salida.** Se toma la entrada en una transacción corta que inserta un `delivery_attempt` y fija
`claimed_until`. El envío ocurre fuera de la base. El resultado se registra en otra transacción.
Un intento sin resultado cuyo lease venció se marca `interrupted` cuando alguien vuelve a tomar
la entrada. Acá se mantiene el lease, y no un bloqueo de sesión, porque una conexión TCP medio
abierta, con el proceso vivo, nunca liberaría ese bloqueo.
- Destino no disponible (timeout, 5xx, conexión rechazada) → `transient`, con reintentos **sin
  límite**, backoff acotado y alerta por antigüedad. Un laboratorio caído dos horas no debe
  convertir sus órdenes en `failed`.
- AR o 4xx → `failed`.
- `interrupted` ≥ `N_crash` → `failed`.

**Verificación**
- Se mata el proceso con `kill -9` en cada paso del ciclo (1 a 6) y se comprueban los registros
  de intentos esperados.
- Al terminar cada corrida, `pg_locks` no muestra bloqueos advisory en sesiones inactivas
  (invariante interna).

**S8 — mensaje veneno:** un mensaje provoca la caída del proceso. Después de `N_crash`
reinicios, solo su agregado queda bloqueado y el resto sigue fluyendo.

## Identidad FHIR y procedencia
| Identidad | De dónde sale | Uso en FHIR |
|---|---|---|
| **Recurso** | clave natural de la entidad | `id` = UUIDv5(namespace del proyecto, clave natural) + `identifier`: Patient (system de la autoridad), ServiceRequest (PLAC y FILL), DiagnosticReport (FILL), Observation (clave compuesta) |
| **Versión** | versión canónica (procesamiento de un mensaje sobre un agregado) | un recurso **Provenance** con `id` = UUIDv5(id de la versión canónica): `target` = recursos afectados; `recorded`; `agent` = Sutura (ensamblador) y el sistema de origen (autor) |
| **Mensaje** | emisor + MSH-10 | `Provenance.entity` (role = source, `what.identifier` = emisor\|MSH-10). **Nunca** define la identidad de un recurso |

- Cada versión canónica se publica como **un paquete `transaction`**: `PUT` de los recursos
  afectados más su Provenance. HAPI lo aplica de forma atómica y, como los ids son deterministas,
  un reintento no tiene efecto adicional.
- `meta.source` = URI del **sistema de origen** (por ejemplo, el laboratorio), tal como lo
  define la especificación. Nunca es el id de un mensaje.
- Un mensaje obsoleto o duplicado no genera Provenance, porque no produjo ningún efecto.
- Provenance pasa del "después del MVP" al MVP (M2).
- Se verifica en M1 que HAPI acepte ids asignados por el cliente con formato UUID.

## Criterios de aceptación: parser HL7 v2
- Delimitadores leídos de MSH-1/MSH-2, nunca fijos; prueba con delimitadores no estándar.
- Terminador `\r`. En la entrada se toleran `\n` y `\r\n` (con marca); la salida siempre usa `\r`.
- Escapes `\F\ \S\ \T\ \R\ \E\` y `\Xhh\` en ambos sentidos; los desconocidos se preservan tal cual.
- Repeticiones, componentes y subcomponentes; **`""` distinto de vacío**.
- MSH-18: UTF-8 y 8859-1; si falta, se usa el valor por defecto del canal. Se decodifica
  **después** de desempaquetar el MLLP, nunca por fragmento TCP. Bytes inválidos para el juego
  de caracteres declarado → AR, porque nunca se corrompe un nombre en silencio. "Muñoz" va y
  vuelve en ambos juegos de caracteres.
- Segmentos Z y estándares desconocidos: se preservan en orden.
- Campos obligatorios de MSH: 3, 4, 7, 9, 10, 11, 12. Si falta MSH-10 → AR.
- Tipo y evento no soportados → AR con ERR-3 = 200.
- Los errores son tipados, con ubicación (segmento, repetición, campo, componente) → ERR-2 y
  ERR-3 (tabla 0357: 100, 101, 102, 103, 200, 203, 207).
- Versiones según la matriz de compatibilidad; MSH-12 queda registrado.
- Límite de tamaño configurable (1 MB por defecto) → AR.

**Evidencia:**
- corpus de al menos 60 mensajes sintéticos por categoría: válidos, mañas, Latin-1, Z, escapes,
  errores esperados;
- ida y vuelta **byte a byte idéntica** en el 100 % de los válidos (salvo la normalización del
  terminador, documentada);
- propiedad `parse(serialize(m)) ≡ m` sobre mensajes generados;
- *fuzzing* con bytes aleatorios: nunca una excepción no controlada, siempre un error tipado.

### Matriz de compatibilidad (versión objetivo: HL7 v2.5.1)
| MSH-12 | Nivel | Qué significa |
|---|---|---|
| **2.5.1** | **Objetivo** | perfil completo del MVP; corpus principal; versión de todo lo que Sutura emite hacia la clínica y el laboratorio |
| 2.5 | Soportada | se acepta y procesa igual que 2.5.1; cualquier diferencia que aparezca en los segmentos del MVP se documenta en la matriz |
| 2.3, 2.3.1, 2.4, 2.6 | Tolerada (solo lectura) | se acepta si los campos del perfil se pueden leer; las diferencias de tipos de datos entre versiones se documentan caso por caso con ejemplos del corpus |
| ≤ 2.2 y ≥ 2.7 | No soportada | AR con ERR-3 = 203 (versión no soportada) |

- **ACK:** lleva el MSH-12 del mensaje recibido, para que el emisor pueda leerlo.
- **Estructuras:** ADT^A04 y ADT^A08 (estructura ADT_A01), ORM^O01, ORU^R01 y ACK. Si falta
  MSH-9.3 (versiones anteriores), se infiere de MSH-9.1 y MSH-9.2.
- **Corpus:** además de los 60 mensajes, al menos un caso por cada combinación de versión
  soportada o tolerada × tipo de mensaje. Se agregan casos de las versiones no soportadas para
  verificar el AR 203.
- La matriz vive en `docs/spec/hl7-compatibility.md` y cada fila se respalda con casos del corpus.
- HL7 Terminology no indica en qué versión aparece cada código de las tablas 0085 y 0123. Como
  el MVP solo admite P, F, C y X en ambas, esto no cambia las reglas.

## Criterios de aceptación: MLLP
- Empaquetado `0x0B … 0x1C 0x0D`, operando sobre bytes.
- El decodificador maneja: un mensaje partido en N fragmentos, varios mensajes en un fragmento,
  basura antes de `0x0B` (se descarta y se registra), falta del `0x0D` final (se tolera, con
  marca), tamaño máximo de trama, cierre a mitad de trama (se descarta el parcial y no hay ACK).
- Un mensaje en vuelo por conexión; los mensajes encadenados se procesan en orden; timeouts de
  inactividad y de ACK configurables; N conexiones concurrentes.

**Evidencia:**
- propiedad: cualquier partición de un flujo de bytes produce la misma secuencia de mensajes;
- prueba con el toxic `slicer` de Toxiproxy;
- prueba con 50 conexiones concurrentes sin mezclar mensajes.

## Niveles de prueba
| Nivel | Cuándo | Contenido | Objetivo |
|---|---|---|---|
| **1 — CI rápido** | cada push y cada PR (bloqueante) | lint, límites entre módulos, reglas de determinismo, tipos; unitarias; propiedades con corridas fijas (1000) y semillas fijas, más una semilla aleatoria registrada; corpus HL7; archivos dorados FHIR; integración con PostgreSQL; S1 de punta a punta con HAPI; matriz de caídas × 1 repetición | < 10 min |
| **2 — Extendido** | nightly, manual y **obligatorio para cerrar un hito** | todos los escenarios con `--repeat 20`; concurrencia 8 × 5000 × 10; matriz de caídas × 20; fallas de red con Toxiproxy; corrida con `NOTIFY` desactivado; propiedades con 100 000 corridas y semillas aleatorias; Stryker; `$validate` sobre todas las salidas | publica el **paquete de evidencia** |
| **3 — Caos manual** | quien revisa, en su máquina | `sutura load` + matar o reiniciar el motor cuando quiera + `sutura check` | lo verifica una persona |

Política: cualquier falla del nivel 2 es un error hasta que se demuestre lo contrario. La
semilla y el manifiesto quedan guardados.

## Sutura Showcase
**Propósito:** explicar y demostrar. Es de lectura, usa datos sintéticos y muestra resultados
de ejecuciones reales. No es un panel de administración, no tiene autenticación, no tiene
controles en vivo ni funciones comerciales. La CLI sigue siendo la herramienta de operación.

**Decisión: sitio estático que consume paquetes de evidencia.**
- **Paquete de evidencia** = JSON versionado con esquema, generado por `sutura evidence export`
  a partir de corridas reales del nivel 2. Contiene un manifiesto (SHA de git, enlace a la
  corrida de CI, fecha, semillas, hashes), mensajes crudos de muestra, ACK, versiones canónicas,
  paquetes FHIR, bitácora, veredictos y métricas muestreadas.
- **Por qué estático:**
  - no hay un motor público que reciba entradas, así que no hay superficie de ataque ni costo
    de operación;
  - no se rompe durante la visita de un recruiter;
  - cada dato mostrado se puede rastrear hasta un SHA y una corrida de CI que el visitante puede abrir.
- El esquema se valida al exportar y al compilar el sitio: **un paquete inválido rompe el build**.
- **Regla para proteger el núcleo:** el exportador solo lee la bitácora, los reportes y las
  métricas que ya existen por razones operativas. Si el Showcase necesitara un dato que no
  existe, se deriva en el exportador o se descarta. **Nunca se agrega al núcleo por motivos visuales.**
- Datos visiblemente sintéticos (por ejemplo, `PRUEBA^ANA`), con la aclaración en el sitio.

**Secciones**
1. **En 2 minutos** (para recruiters): qué problema resuelve, qué está demostrado, tres números
   clave con su enlace a la evidencia, y un recorrido guiado de hasta 5 pasos.
2. **Arquitectura:** sistemas conectados y módulos; cada pieza con su "por qué" y su ADR.
3. **Recorrido de un mensaje** (la pieza central para ingenieros de salud): mensaje HL7 crudo
   anotado con el parser real (segmento, campo, significado) → ACK → versión canónica → paquete
   FHIR, con una **lente de transformación** que vincula cada campo v2 con su elemento FHIR y
   con la fila de la tabla de mapeo.
4. **Escenarios:** un caso de estudio por escenario: el problema, qué haría un sistema ingenuo,
   qué hace Sutura, diagrama de secuencia generado desde la bitácora e invariantes con su veredicto.
5. **Recuperación:** grilla de la matriz de caídas (punto de falla × tipo de mensaje ×
   repeticiones), línea de tiempo de una caída real y drenaje de la cola tras la caída del laboratorio.
6. **Evidencia de pruebas:** niveles, cantidades, semillas, mutation score, estadísticas de
   repetición, enlaces a CI y una guía "verificalo vos mismo" con los comandos exactos.

**Criterios transversales del Showcase:**
- todo valor mostrado enlaza a su origen en el paquete de evidencia;
- 0 violaciones graves de accesibilidad (axe);
- presupuesto de tamaño definido en M1;
- se despliega como sitio estático desde CI.

## Roadmap
Cada hito cierra con `make demo-mN`, la evidencia del nivel 2 y una **entrega del Showcase**.

**M0 — Especificación y base**
Repositorio, Compose, CI de nivel 1, límites entre módulos, Node fijado. ADRs: stack, modelo
canónico, semántica del ACK, ausencia de cola externa, **sitio estático + paquete de evidencia**.
Especificaciones en `docs/spec/`: garantías, estados (las tablas de arriba), claves naturales,
invariantes.
*Evidencia:* el CI falla ante violaciones de límites o de determinismo; especificaciones revisadas.

**M1 — Flujo de punta a punta, camino feliz** *(capacidad 1)*
S1 completo con MLLP real, ACK después del commit, un worker, `PUT` con id determinista en HAPI.
Se verifica el comportamiento de HAPI ante `PUT` sin cambios y con ids UUID. Exportador y esquema
de evidencia v0.
*Showcase v0:* arquitectura + recorrido de un mensaje S1 (crudo → ACK → FHIR), a partir de un
paquete generado por CI.
*Evidencia:* `make demo-m1` en menos de un minuto; el Showcase v0 desplegado y vinculado a una
corrida de CI.

**M2 — Semántica HL7 y transformación a FHIR** *(capacidades 2 y 3)*
Parser completo según sus criterios y la matriz de compatibilidad; las dos máquinas de estado,
mensajes tardíos y consistencia informe–observaciones; ciclo de vida de la orden; claves
naturales; estacionamiento de dependencias (F3–F5); Provenance + paquete transaccional;
UCUM/LOINC; `""` frente a vacío. S4a, S4b y S5.
*Showcase:* lente de transformación campo por campo; diagramas de las dos máquinas de estado;
casos S4 y S5.
*Evidencia:* criterios del parser cumplidos; el 100 % de las salidas pasa `$validate`; archivos
dorados; tabla de mapeo con referencias a la guía.

**M3 — Integridad ante duplicados y concurrencia** *(capacidad 4)*
Idempotencia en dos planos, `UNIQUE` de negocio y de salida, bloqueos advisory con conexión
dedicada, FIFO con su alcance (incluidos los mensajes reactivados), `LISTEN/NOTIFY` + polling,
prueba por modelo. S2 y S7.
*Showcase:* recibido frente a procesado frente a efectos; verificación visual del FIFO por agregado.
*Evidencia:* 8 × 5000 con 20 % de duplicados y reordenamientos, 0 violaciones en 10
repeticiones; también con `NOTIFY` desactivado; 10 000 secuencias del modelo sin divergencias.

**M4 — Recuperación ante fallos** *(capacidad 5)*
Failpoints, registro durable de intentos, leases de salida, backoff, bloqueo de agregados,
Toxiproxy. S3, S6 y S8.
*Showcase:* grilla de la matriz de caídas; línea de tiempo de una caída; drenaje tras la caída
del laboratorio; caso del mensaje veneno.
*Evidencia:*
- 5 puntos de falla × 3 tipos de mensaje × 20 repeticiones con SIGKILL: 0 pérdidas, 0 efectos duplicados;
- `kill -9` en cada paso del ciclo de intento, con los registros esperados;
- en S8, solo el agregado del mensaje veneno queda bloqueado.

**M5 — Verificación para quien revisa** *(capacidad 6)*
`sutura scenario run --all`, manifiesto, `--repeat`, diagramas Mermaid desde la bitácora, caso de
estudio por escenario, modo de caos manual, Stryker con umbral.
*Showcase:* sección de evidencia completa y guía "verificalo vos mismo".
*Evidencia:*
- desde el clon hasta el primer reporte en 15 minutos o menos;
- mutation score de al menos 80 % en `core/domain` y en la lógica de entrega;
- una variante del motor con un error introducido a propósito hace fallar al menos un escenario.

**M6 — Operación y diagnóstico** *(capacidad 7)*
`sutura message show` (trazabilidad completa), `sutura quarantine list/resolve`, `sutura reprocess`,
`sutura aggregate unblock`, `sutura mapping add` + reproceso, métricas y runbooks.
*Showcase completo:* historia de operación (cómo se diagnostica un incidente, con la salida real
de `sutura message show` tomada del paquete), página "En 2 minutos" pulida, accesibilidad y
rendimiento verificados.
*Evidencia:* cada motivo de cuarentena tiene un runbook ejecutable; reprocesar dos veces da el
mismo estado; se cumplen los criterios transversales del Showcase.

## Escenarios
| # | Escenario | Invariantes principales | Hito |
|---|---|---|---|
| S1 | Flujo completo | una orden; un DiagnosticReport final; paciente correcto; ACK AA; Z preservados; orden `completed` solo si llegó ORC-5 = CM | M1 |
| S4a | Resultado antes que su orden | el ORU estacionado no bloquea al ORM; se reactiva y se aplica; un segundo ORU de la misma orden respeta el FIFO; sin orden al vencer → cuarentena; nunca una Observation sin orden | M2 |
| S4b | P tardía después de F | el estado sigue en F; la P queda superada en la bitácora, sin cuarentena | M2 |
| S5 | Correcciones: C antes que F, C sin historial, F modificado sin C | el F tardío queda superado; la C sin historial se aplica con aviso y tarea; el F modificado va a cuarentena sin cambiar el estado; "corrected" en la clínica y en HAPI | M2 |
| S2 | ACK perdido y reenvío | se procesa una vez; ACK idéntico | M3 |
| S7 | Carga concurrente con duplicados | una versión por hecho clínico; FIFO dentro de su alcance; nada perdido | M3 |
| S3 | Laboratorio caído un tiempo T | nada `failed`; orden preservado; mismo MSH-10 en los reintentos | M4 |
| S6 | Matriz de caídas del motor | 0 pérdidas, 0 efectos duplicados | M4 |
| S8 | Mensaje veneno | `failed` después de `N_crash`; solo ese agregado bloqueado | M4 |

## Uso de IA con control técnico
Sin cambios respecto de la v3: especificaciones e invariantes escritas a mano antes del código;
Stryker como barrera objetiva; `docs/ai-usage.md` por hito; no se delega la semántica de entrega
ni las invariantes sin especificación. Se suma un uso adecuado: borradores de los textos de los
casos de estudio del Showcase, revisados contra la evidencia.

## Después del MVP
Cancelación de una orden con el resultado en vuelo (ORC-1 = CA), dividir mensajes con varias
órdenes en la aceptación, OBX-11 U/D/W, OBR-22 opcional por canal, ACK mejorado, OML^O21/SPM,
A40 y emparejamiento de pacientes, perfil argentino, OpenTelemetry, modo "en vivo" local del
Showcase contra un motor levantado con Compose.

## Fuentes verificadas (2026-12-18)
- **Tablas HL7 v2** (HL7 Terminology, CodeSystem v2.0.0):
  - [0123](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0123.html)
  - [0085](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0085.html)
  - [0038](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0038.html)
  - [0119](https://terminology.hl7.org/6.0.2/CodeSystem-v2-0119.html)

  Las páginas de la edición vigente (7.5.0) solo mostraban un aviso de redirección, así que se
  leyó la 6.0.2. **En M0 se vuelve a comparar con la edición vigente.**
- **FHIR R4 (4.0.1):**
  - [RequestStatus](https://hl7.org/fhir/R4/codesystem-request-status.html)
  - [ObservationStatus](https://hl7.org/fhir/R4/codesystem-observation-status.html)
  - [DiagnosticReportStatus](https://hl7.org/fhir/R4/codesystem-diagnostic-report-status.html)
  - [Meta.source](https://hl7.org/fhir/R4/resource-definitions.html#Meta.source)
- **Guía HL7 v2-to-FHIR 1.0.0 (STU 1):** mapas de conceptos (marcados como experimentales)
  - [0123 → DiagnosticReport.status](https://hl7.org/fhir/uv/v2mappings/ConceptMap-table-hl70123-queries-to-diagnostic-report-status.html)
  - [0085 → Observation.status](https://hl7.org/fhir/uv/v2mappings/ConceptMap-table-hl70085-to-observation-status.html)
  - [0119 → RequestStatus](https://hl7.org/fhir/uv/v2mappings/ConceptMap-table-hl70119-to-request-status.html)
  - segmentos [ORC → ServiceRequest](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-orc-to-servicerequest.html), [OBR → ServiceRequest](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-obr-to-servicerequest.html), [OBR → DiagnosticReport](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-obr-to-diagnosticreport.html) y [OBX → Observation](https://hl7.org/fhir/uv/v2mappings/ConceptMap-segment-obx-to-observation.html)
  - para la tabla 0038, la guía no publica mapa: lo indica [unspecified_mapping](https://hl7.org/fhir/uv/v2mappings/unspecified_mapping.html).
- **Node.js:** [calendario oficial](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json),
  [versiones](https://nodejs.org/en/about/previous-releases) y la
  [documentación de TypeScript en v26](https://nodejs.org/docs/latest-v26.x/api/typescript.html).

## Arranque de M0
La v3.2 queda cerrada. Aprobarla inicia M0 en `~/Projects/personal/sutura`.

**Reparto de trabajo, coherente con la política de IA**
- **Yo armo la base técnica:**
  - repositorio git;
  - `package.json` con Node 26 fijado (`.nvmrc`, `engines`);
  - TypeScript estricto con `erasableSyntaxOnly`;
  - estructura de módulos (`src/hl7v2`, `src/mllp`, `src/core/{domain,app}`, `src/adapters`,
    `src/sim`, `src/evidence`, `src/cli`, `showcase/`);
  - dependency-cruiser con las reglas de límites;
  - ESLint con las prohibiciones de determinismo en `core`;
  - Vitest;
  - `compose.yaml` con PostgreSQL, HAPI FHIR R4 y Toxiproxy;
  - workflow de CI de nivel 1;
  - `README` mínimo y `docs/ai-usage.md`.
- **Borradores de ADR, para que los revises:** stack (Node 26 con 24 como respaldo), modelo
  canónico, semántica del ACK, sin cola externa, sitio estático + paquete de evidencia.
- **Vos escribís las especificaciones de `docs/spec/`** (garantías, estados, claves naturales,
  invariantes, compatibilidad HL7) a partir de esta v3.2. Yo dejo solo la estructura de cada
  archivo, con títulos. La IA no escribe las especificaciones contra las que después se prueba.

**Verificación de M0**
- Build y tipos limpios en Node 26.
- Una prueba de muestra pasa con Vitest.
- dependency-cruiser **falla** con un import prohibido de prueba (por ejemplo, `core` → `pg`).
- ESLint **falla** con `Date.now` en `core`.
- `docker compose up` levanta PostgreSQL, HAPI (`/fhir/metadata` responde) y Toxiproxy.
- Se revalidan las tablas de HL7 Terminology contra su edición vigente.

**Fuera de M0:** no se crea un remoto ni se hace push sin que lo pidas. El workflow de CI queda
escrito y corre recién cuando el repositorio tenga un remoto.
