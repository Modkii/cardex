/**
 * Simplex noise 3D (Ashima Arts / Stefan Gustavson, licença MIT): o mesmo do
 * motor de tinta do portfólio (`src/ink/shaders.ts` de lá), que roda em GLSL.
 * Aqui é a mesma conta com números soltos, para rodar no Node ao gerar as
 * chapas de tinta. Não aloca nada: a simulação chama isto centenas de milhões
 * de vezes.
 */

// Guardadas no módulo: no Jest, buscar `Math` no global a cada chamada deixa a simulação ~60× mais lenta.
const { floor, abs, min, max } = Math;

function mod289(x: number): number {
  return x - floor(x * (1 / 289)) * 289;
}

function permute(x: number): number {
  return mod289((x * 34 + 1) * x);
}

/** Gradiente do vértice sorteado por `p`, já multiplicado pelo vetor até o ponto. */
function corner(p: number, x: number, y: number, z: number): number {
  const j = p - 49 * floor(p / 49);
  const xi = floor(j / 7);
  const yi = j - 7 * xi;
  let gx = xi * (2 / 7) - 13 / 14;
  let gy = yi * (2 / 7) - 13 / 14;
  const h = 1 - abs(gx) - abs(gy);
  if (h <= 0) {
    gx -= gx < 0 ? -1 : 1;
    gy -= gy < 0 ? -1 : 1;
  }
  const norm = 1.79284291400159 - 0.85373472095314 * (gx * gx + gy * gy + h * h);
  return (gx * x + gy * y + h * z) * norm;
}

function falloff(x: number, y: number, z: number): number {
  const m = max(0.6 - (x * x + y * y + z * z), 0);
  const m2 = m * m;
  return m2 * m2;
}

/** Ruído suave entre −1 e 1. */
export function snoise3(vx: number, vy: number, vz: number): number {
  const skew = (vx + vy + vz) / 3;
  const ix = floor(vx + skew);
  const iy = floor(vy + skew);
  const iz = floor(vz + skew);
  const unskew = (ix + iy + iz) / 6;
  const x0 = vx - ix + unskew;
  const y0 = vy - iy + unskew;
  const z0 = vz - iz + unskew;

  const gx = x0 >= y0 ? 1 : 0;
  const gy = y0 >= z0 ? 1 : 0;
  const gz = z0 >= x0 ? 1 : 0;
  const i1x = min(gx, 1 - gz);
  const i1y = min(gy, 1 - gx);
  const i1z = min(gz, 1 - gy);
  const i2x = max(gx, 1 - gz);
  const i2y = max(gy, 1 - gx);
  const i2z = max(gz, 1 - gy);

  const x1 = x0 - i1x + 1 / 6;
  const y1 = y0 - i1y + 1 / 6;
  const z1 = z0 - i1z + 1 / 6;
  const x2 = x0 - i2x + 1 / 3;
  const y2 = y0 - i2y + 1 / 3;
  const z2 = z0 - i2z + 1 / 3;
  const x3 = x0 - 0.5;
  const y3 = y0 - 0.5;
  const z3 = z0 - 0.5;

  const mx = mod289(ix);
  const my = mod289(iy);
  const mz = mod289(iz);
  const p0 = permute(permute(permute(mz) + my) + mx);
  const p1 = permute(permute(permute(mz + i1z) + my + i1y) + mx + i1x);
  const p2 = permute(permute(permute(mz + i2z) + my + i2y) + mx + i2x);
  const p3 = permute(permute(permute(mz + 1) + my + 1) + mx + 1);

  return (
    42 *
    (falloff(x0, y0, z0) * corner(p0, x0, y0, z0) +
      falloff(x1, y1, z1) * corner(p1, x1, y1, z1) +
      falloff(x2, y2, z2) * corner(p2, x2, y2, z2) +
      falloff(x3, y3, z3) * corner(p3, x3, y3, z3))
  );
}
