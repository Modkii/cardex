// Roda scripts/catalog/runImport.ts no Node sem dependência nova:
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

const { runImport } = require('./catalog/runImport.ts');

const dir = process.argv[2];
if (!dir) {
  console.error('Uso: npm run catalog:import -- <pasta com as abas da planilha em CSV>');
  process.exit(1);
}
process.exit(runImport(dir));
