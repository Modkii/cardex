const { TestEnvironment } = require('jest-environment-node');

/**
 * Ambiente Node para testes que falam com a rede de verdade. O preset jest-expo troca o `fetch`
 * global por um stub; aqui o `fetch` do Node fica guardado em `globalThis.nodeFetch`.
 */
module.exports = class NodeFetchEnvironment extends TestEnvironment {
  async setup() {
    await super.setup();
    this.global.nodeFetch = fetch;
  }
};
