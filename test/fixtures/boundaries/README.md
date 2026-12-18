# Fixtures de límites

Código deliberadamente inválido. `test/guards/boundaries.test.ts` corre dependency-cruiser con la
configuración real (`.dependency-cruiser.cjs`) sobre esta carpeta y exige que cada violación se
detecte, y que los imports permitidos no se marquen. Está excluido de `tsc`, ESLint y Vitest.
