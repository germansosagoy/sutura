// Configuración de ESLint.
//
// Además de las reglas recomendadas, este archivo aplica las reglas de determinismo y pureza
// del proyecto: los módulos `hl7v2`, `mllp` y `core` no pueden leer el reloj, generar aleatoriedad,
// usar timers ni importar APIs de Node. Tiempo, IDs y aleatoriedad entran por puertos
// (Clock, IdGenerator, Random); E/S solo por adaptadores.
// La prueba test/guards/determinism.test.ts verifica que estas reglas fallen cuando deben.

import { builtinModules } from 'node:module';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const PORTS_HINT = 'Usá los puertos Clock, IdGenerator o Random del núcleo.';

const PURE_MODULES = ['src/hl7v2/**/*.ts', 'src/mllp/**/*.ts', 'src/core/**/*.ts'];

export default defineConfig([
  globalIgnores(['node_modules/', 'coverage/', 'reports/', 'test/fixtures/', 'showcase/']),

  js.configs.recommended,
  tseslint.configs.recommended,

  {
    languageOptions: {
      globals: globals.node,
    },
  },

  {
    name: 'sutura/determinismo-y-pureza',
    files: PURE_MODULES,
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: builtinModules.map((name) => ({
            name,
            message: 'Módulo puro: sin APIs de Node. La E/S va en src/adapters.',
          })),
          patterns: [
            {
              group: ['node:*'],
              message: 'Módulo puro: sin APIs de Node. La E/S va en src/adapters.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: `Lectura del reloj. ${PORTS_HINT}` },
        { object: 'Math', property: 'random', message: `Aleatoriedad no controlada. ${PORTS_HINT}` },
        { object: 'crypto', property: 'randomUUID', message: `ID no determinista. ${PORTS_HINT}` },
        { object: 'crypto', property: 'getRandomValues', message: `Aleatoriedad no controlada. ${PORTS_HINT}` },
        { object: 'performance', property: 'now', message: `Lectura del reloj. ${PORTS_HINT}` },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: `new Date() sin argumentos lee el reloj. ${PORTS_HINT}`,
        },
        {
          selector: "CallExpression[callee.name='Date']",
          message: `Date() lee el reloj. ${PORTS_HINT}`,
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'process', message: 'Módulo puro: sin acceso al proceso ni al entorno.' },
        { name: 'Buffer', message: 'Módulo puro: usá Uint8Array (también corre en el navegador).' },
        { name: 'setTimeout', message: 'Los timers entran por el puerto Scheduler.' },
        { name: 'setInterval', message: 'Los timers entran por el puerto Scheduler.' },
        { name: 'setImmediate', message: 'Los timers entran por el puerto Scheduler.' },
        { name: 'fetch', message: 'Módulo puro: la red va en src/adapters.' },
      ],
    },
  },
]);
