# Sutura Showcase

Sitio estático (React + Vite) que explica y demuestra el trabajo del motor a partir de
**paquetes de evidencia** generados por corridas reales de CI. Es un paquete aparte porque corre
en el navegador; del motor solo puede usar `src/hl7v2` y el esquema de `src/evidence`
(regla `showcase-solo-hl7v2-y-tipos-de-evidence` en `.dependency-cruiser.cjs`).

Empieza en M1 (Showcase v0). Ver `docs/plan-v3.2.md`, sección "Sutura Showcase".
