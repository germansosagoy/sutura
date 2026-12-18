// Verifica que las reglas de determinismo y pureza de eslint.config.js se aplican donde deben
// (hl7v2, mllp, core) y no fuera de esos módulos. Usa la configuración real del proyecto.

import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: fileURLToPath(new URL('../..', import.meta.url)) });

const RESTRICTED = new Set([
  'no-restricted-imports',
  'no-restricted-properties',
  'no-restricted-syntax',
  'no-restricted-globals',
]);

async function restrictedRules(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .map((m) => m.ruleId ?? 'fatal')
    .filter((rule) => RESTRICTED.has(rule) || rule === 'fatal');
}

const VIOLATIONS: Array<[string, string, string]> = [
  ['lee el reloj con Date.now()', 'export const t = Date.now();\n', 'no-restricted-properties'],
  ['lee el reloj con new Date()', 'export const t = new Date();\n', 'no-restricted-syntax'],
  ['usa Math.random()', 'export const r = Math.random();\n', 'no-restricted-properties'],
  ['genera un UUID no determinista', 'export const id = crypto.randomUUID();\n', 'no-restricted-properties'],
  ['usa un timer', 'setTimeout(() => undefined, 1);\n', 'no-restricted-globals'],
  ['lee el entorno', 'export const e = process.env;\n', 'no-restricted-globals'],
  ['usa Buffer', 'export const b = Buffer.from("x");\n', 'no-restricted-globals'],
  ['importa una API de Node', "import { readFileSync } from 'node:fs';\nexport const f = readFileSync;\n", 'no-restricted-imports'],
  ['importa una API de Node sin prefijo', "import { readFileSync } from 'fs';\nexport const f = readFileSync;\n", 'no-restricted-imports'],
];

describe('reglas de determinismo y pureza (ESLint)', () => {
  for (const module of ['src/core/domain', 'src/core/app', 'src/hl7v2', 'src/mllp']) {
    describe(module, () => {
      it.each(VIOLATIONS)('falla si %s', async (_case, code, rule) => {
        expect(await restrictedRules(`${module}/violacion.ts`, code)).toContain(rule);
      });
    });
  }

  it('permite reloj, timers y APIs de Node en los adaptadores', async () => {
    const code =
      "import { readFileSync } from 'node:fs';\n" +
      'export const t = Date.now();\n' +
      'export const f = readFileSync;\n' +
      'setTimeout(() => undefined, 1);\n';
    expect(await restrictedRules('src/adapters/reloj-real.ts', code)).toEqual([]);
  });

  it('permite pruebas con reloj dentro de los módulos puros', async () => {
    expect(await restrictedRules('src/core/domain/x.test.ts', 'export const t = Date.now();\n')).toEqual([]);
  });
});
