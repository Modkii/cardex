// Roda scripts/logos/runBuild.ts no Node sem dependência nova:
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

const { runLogosBuildCli } = require('./logos/runBuild.ts');

// Gera os logotipos cinza de assets/logos/ a partir de logos/fontes/ (ou da pasta dada).
process.exit(runLogosBuildCli(process.argv.slice(2)));
