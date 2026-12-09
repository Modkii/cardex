// Roda scripts/scene/runBuild.ts no Node sem dependência nova:
// cada .ts é convertido na hora com o `typescript` que o projeto já tem.
const fs = require('node:fs');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(outputText, filename);
};

const { runSceneBuildCli } = require('./scene/runBuild.ts');

// Sem argumento, lê as imagens de `cena/fontes/` (uma por veículo, <nome>.png) e grava
// os pontos em `src/scene/data/`. Outra pasta de imagens: npm run scene:build -- <pasta>
process.exit(runSceneBuildCli(process.argv.slice(2)));
