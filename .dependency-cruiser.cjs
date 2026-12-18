// Límites entre módulos de Sutura (plan v3.2, sección "Arquitectura").
//
// Las rutas usan el prefijo `(^|/)src/` para que las mismas reglas se apliquen tanto al código
// real como a los fixtures de test/fixtures/boundaries, que demuestran que cada regla falla
// cuando debe (ver test/guards/boundaries.test.ts).

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'sin-ciclos',
      comment: 'Ningún ciclo de dependencias entre archivos.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'sin-imports-irresolubles',
      comment: 'Todo import tiene que resolver a un archivo o paquete existente.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'hl7v2-es-puro',
      comment: 'hl7v2 no depende de nada: ni de otros módulos, ni de paquetes, ni de APIs de Node.',
      severity: 'error',
      from: { path: '(^|/)src/hl7v2/' },
      to: { pathNot: '(^|/)src/hl7v2/' },
    },
    {
      name: 'mllp-es-puro',
      comment: 'mllp es un codec puro sobre bytes: no depende de nada.',
      severity: 'error',
      from: { path: '(^|/)src/mllp/' },
      to: { pathNot: '(^|/)src/mllp/' },
    },
    {
      name: 'core-domain-solo-hl7v2',
      comment: 'El dominio solo puede depender de sí mismo y de hl7v2.',
      severity: 'error',
      from: { path: '(^|/)src/core/domain/' },
      to: { pathNot: '(^|/)src/(core/domain|hl7v2)/' },
    },
    {
      name: 'core-app-solo-dominio',
      comment: 'Los casos de uso dependen del dominio, de hl7v2 y de sus propios puertos; nunca de adaptadores ni paquetes.',
      severity: 'error',
      from: { path: '(^|/)src/core/app/' },
      to: { pathNot: '(^|/)src/(core/(app|domain)|hl7v2)/' },
    },
    {
      name: 'adapters-no-conocen-sim-evidence-cli',
      comment: 'Los adaptadores implementan puertos del núcleo; no dependen de la simulación, la evidencia ni la CLI.',
      severity: 'error',
      from: { path: '(^|/)src/adapters/' },
      to: { path: '(^|/)src/(sim|evidence|cli)/' },
    },
    {
      name: 'sim-prueba-caja-negra',
      comment: 'La simulación prueba el motor como caja negra: solo hl7v2 y mllp, nunca core ni adapters.',
      severity: 'error',
      from: { path: '(^|/)src/sim/' },
      to: { path: '(^|/)src/(core|adapters|evidence|cli)/' },
    },
    {
      name: 'evidence-sin-core-app',
      comment: 'El exportador de evidencia lee bitácora y reportes; no depende de los casos de uso, la simulación ni la CLI.',
      severity: 'error',
      from: { path: '(^|/)src/evidence/' },
      to: { path: '(^|/)src/(core/app|sim|cli)/' },
    },
    {
      name: 'nadie-depende-de-cli',
      comment: 'La CLI compone todo; nada depende de ella.',
      severity: 'error',
      from: { pathNot: '(^|/)src/cli/' },
      to: { path: '(^|/)src/cli/' },
    },
    {
      name: 'showcase-solo-hl7v2-y-tipos-de-evidence',
      comment: 'El Showcase corre en el navegador: del motor solo puede usar hl7v2 y el esquema de evidencia.',
      severity: 'error',
      from: { path: '(^|/)showcase/' },
      to: { path: '(^|/)src/', pathNot: '(^|/)src/(hl7v2/|evidence/schema)' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.js', '.json'],
    },
  },
};
