// Verifica que los límites entre módulos realmente se aplican: corre dependency-cruiser con la
// configuración real sobre fixtures con violaciones deliberadas y exige exactamente las esperadas.
// Si alguien relaja una regla en .dependency-cruiser.cjs, esta prueba falla.

import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../..', import.meta.url));
const fixtures = 'test/fixtures/boundaries/src';

interface Violation {
  rule: { name: string };
  from: string;
  to: string;
}

async function cruiseFixtures(): Promise<Violation[]> {
  const args = [fixtures, '--config', '.dependency-cruiser.cjs', '--output-type', 'json'];
  try {
    const { stdout } = await run('node_modules/.bin/depcruise', args, { cwd: root });
    return JSON.parse(stdout).summary.violations;
  } catch (error) {
    // depcruise termina con código distinto de 0 cuando hay violaciones; la salida JSON sigue en stdout.
    const { stdout } = error as { stdout: string };
    return JSON.parse(stdout).summary.violations;
  }
}

// Paquetes npm se muestran por nombre (npm:pg) para no depender de su estructura interna.
const shorten = (path: string) =>
  path.replace(`${fixtures}/`, '').replace(/^node_modules\/((?:@[^/]+\/)?[^/]+)\/.*$/, 'npm:$1');

describe('límites entre módulos (dependency-cruiser)', () => {
  it('detecta exactamente las violaciones deliberadas de los fixtures', async () => {
    const found = (await cruiseFixtures())
      .map((v) => `${v.rule.name}: ${shorten(v.from)} → ${shorten(v.to)}`)
      .sort();

    expect(found).toEqual(
      [
        'core-app-solo-dominio: core/app/importa-pg.ts → npm:pg',
        'core-domain-solo-hl7v2: core/domain/importa-node-fs.ts → fs',
        'core-domain-solo-hl7v2: core/domain/importa-pg.ts → npm:pg',
        'hl7v2-es-puro: hl7v2/importa-mllp.ts → mllp/codec.ts',
        'sim-prueba-caja-negra: sim/importa-core.ts → core/domain/ok.ts',
      ].sort(),
    );
  });

  it('no marca los imports permitidos (adaptadores → core y pg; evidence → core/domain)', async () => {
    const offenders = (await cruiseFixtures()).filter((v) =>
      /(adapters|evidence)\//.test(shorten(v.from)),
    );
    expect(offenders).toEqual([]);
  });
});
