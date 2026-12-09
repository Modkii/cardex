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

const { runImportCli } = require('./catalog/runImport.ts');

// Sem argumento, importa a pasta `catalogo/` do projeto. Outra pasta: npm run catalog:import -- <pasta>
// Com --remover (npm run catalog:import:remove), aceita que versões saiam do catálogo.
process.exit(runImportCli(process.argv.slice(2)));
