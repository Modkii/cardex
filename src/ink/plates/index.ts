// Gerado por `npm run ink:build` (a simulação de tinta do portfólio, em scripts/ink/). Não edite à mão.
import type { InkPlate } from '../plate';

import ceu from './ceu.json';
import colecao from './colecao.json';
import perfil from './perfil.json';

/** As chapas de tinta do app: os pontos já marmorizados, prontos para desenhar. */
export const INK_PLATES = { ceu, colecao, perfil } satisfies Record<string, InkPlate>;
