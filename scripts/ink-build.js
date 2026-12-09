// Roda scripts/ink/runBuild.ts no Node sem dependência nova:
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

const { runInkBuildCli } = require('./ink/runBuild.ts');

// Gera as chapas de tinta de `src/ink/plates/` com a simulação do portfólio. Leva alguns minutos.
process.exit(runInkBuildCli());
