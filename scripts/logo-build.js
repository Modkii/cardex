// Roda scripts/logo/build.ts no Node sem dependência nova:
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

const { runLogoBuildCli } = require('./logo/build.ts');

// Sem argumento, lê logo/jesko-desenho.png e grava as duas imagens e src/opening/data/logo.json.
// Outros: npm run logo:build -- <desenho.png> <saida.png> [largura] [altura]
process.exit(runLogoBuildCli(process.argv.slice(2)));
