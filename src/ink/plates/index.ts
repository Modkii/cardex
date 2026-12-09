// Gerado por `npm run ink:build` (a simulação de tinta do portfólio, em scripts/ink/). Não edite à mão.
import type { InkPlate } from '../plate';

import cardComum from './cardComum.json';
import cardEpico from './cardEpico.json';
import cardExotico from './cardExotico.json';
import cardLendario from './cardLendario.json';
import cardMitico from './cardMitico.json';
import cardRaro from './cardRaro.json';
import cardex from './cardex.json';
import colecao from './colecao.json';
import perfil from './perfil.json';
import quadroComum from './quadroComum.json';
import quadroEpico from './quadroEpico.json';
import quadroExotico from './quadroExotico.json';
import quadroLendario from './quadroLendario.json';
import quadroMitico from './quadroMitico.json';
import quadroRaro from './quadroRaro.json';

/** As chapas de tinta do app: os pontos já marmorizados, prontos para desenhar. */
export const INK_PLATES = { cardComum, cardEpico, cardExotico, cardLendario, cardMitico, cardRaro, cardex, colecao, perfil, quadroComum, quadroEpico, quadroExotico, quadroLendario, quadroMitico, quadroRaro } satisfies Record<string, InkPlate>;
