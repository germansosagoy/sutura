#!/usr/bin/env node
/**
 * cli — punto de entrada `sutura`. Compone todos los módulos; nada depende de la CLI.
 *
 * En M0 solo informa la versión y el runtime: sirve para comprobar que Node 26 ejecuta el
 * TypeScript del proyecto directamente (type stripping) con la configuración `erasableSyntaxOnly`.
 * Los comandos reales (engine, actor, scenario, check, evidence…) llegan a partir de M1.
 */
import pkg from '../../package.json' with { type: 'json' };

const HELP = `sutura ${pkg.version}

Uso:
  sutura --version   Muestra la versión de Sutura y de Node.js
  sutura --help      Muestra esta ayuda

Los comandos del motor (engine, actor, scenario, check, evidence) llegan a partir de M1.
`;

const [command] = process.argv.slice(2);

switch (command) {
  case '--version':
  case '-v':
    process.stdout.write(`sutura ${pkg.version} (Node.js ${process.versions.node})\n`);
    break;
  case undefined:
  case '--help':
  case '-h':
    process.stdout.write(HELP);
    break;
  default:
    process.stderr.write(`Comando desconocido: ${command}\n\n${HELP}`);
    process.exitCode = 2;
}
