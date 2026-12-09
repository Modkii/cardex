// Gerado por `npm run logos:build` a partir das imagens de logos/fontes/. Não edite à mão.

/** Logotipo de uma marca: branco, com o desenho na transparência (o app pinta com o cinza do tema). */
export interface BrandLogo {
  source: number;
  /** Largura ÷ altura. */
  aspect: number;
}

/** Logotipo de cada marca que tem um, pelo ID da marca (marca sem logotipo fica de fora). */
export const BRAND_LOGOS: Readonly<Partial<Record<string, BrandLogo>>> = {
  alpine: { source: require('../../assets/logos/alpine.png'), aspect: 2.61 },
  apollo: { source: require('../../assets/logos/apollo.png'), aspect: 0.64 },
  'aston-martin': { source: require('../../assets/logos/aston-martin.png'), aspect: 4.39 },
  audi: { source: require('../../assets/logos/audi.png'), aspect: 2.81 },
  bentley: { source: require('../../assets/logos/bentley.png'), aspect: 3.71 },
  'bmw-m': { source: require('../../assets/logos/bmw-m.png'), aspect: 1.00 },
  brabus: { source: require('../../assets/logos/brabus.png'), aspect: 2.28 },
  bugatti: { source: require('../../assets/logos/bugatti.png'), aspect: 1.97 },
  byd: { source: require('../../assets/logos/byd.png'), aspect: 5.22 },
  cadillac: { source: require('../../assets/logos/cadillac.png'), aspect: 2.45 },
  chery: { source: require('../../assets/logos/chery.png'), aspect: 2.59 },
  chevrolet: { source: require('../../assets/logos/chevrolet.png'), aspect: 2.25 },
  chrysler: { source: require('../../assets/logos/chrysler.png'), aspect: 6.21 },
  citroen: { source: require('../../assets/logos/citroen.png'), aspect: 1.02 },
  dacia: { source: require('../../assets/logos/dacia.png'), aspect: 3.16 },
  delorean: { source: require('../../assets/logos/delorean.png'), aspect: 5.22 },
  dodge: { source: require('../../assets/logos/dodge.png'), aspect: 7.06 },
  ds: { source: require('../../assets/logos/ds.png'), aspect: 1.59 },
  ferrari: { source: require('../../assets/logos/ferrari.png'), aspect: 0.63 },
  ford: { source: require('../../assets/logos/ford.png'), aspect: 2.67 },
  hennessey: { source: require('../../assets/logos/hennessey.png'), aspect: 1.63 },
  hummer: { source: require('../../assets/logos/hummer.png'), aspect: 12.00 },
  hyundai: { source: require('../../assets/logos/hyundai.png'), aspect: 1.59 },
  jac: { source: require('../../assets/logos/jac.png'), aspect: 2.61 },
  jaguar: { source: require('../../assets/logos/jaguar.png'), aspect: 2.22 },
  jeep: { source: require('../../assets/logos/jeep.png'), aspect: 2.48 },
  kia: { source: require('../../assets/logos/kia.png'), aspect: 4.19 },
  koenigsegg: { source: require('../../assets/logos/koenigsegg.png'), aspect: 1.35 },
  lamborghini: { source: require('../../assets/logos/lamborghini.png'), aspect: 0.87 },
  lotus: { source: require('../../assets/logos/lotus.png'), aspect: 1.00 },
  mansory: { source: require('../../assets/logos/mansory.png'), aspect: 10.91 },
  mclaren: { source: require('../../assets/logos/mclaren.png'), aspect: 6.67 },
  'mercedes-amg': { source: require('../../assets/logos/mercedes-amg.png'), aspect: 1.00 },
  mini: { source: require('../../assets/logos/mini.png'), aspect: 2.28 },
  nissan: { source: require('../../assets/logos/nissan.png'), aspect: 1.20 },
  pagani: { source: require('../../assets/logos/pagani.png'), aspect: 8.57 },
  peugeot: { source: require('../../assets/logos/peugeot.png'), aspect: 0.91 },
  pontiac: { source: require('../../assets/logos/pontiac.png'), aspect: 1.46 },
  porsche: { source: require('../../assets/logos/porsche.png'), aspect: 0.78 },
  ram: { source: require('../../assets/logos/ram.png'), aspect: 0.97 },
  renault: { source: require('../../assets/logos/renault.png'), aspect: 1.19 },
  rimac: { source: require('../../assets/logos/rimac.png'), aspect: 1.61 },
  'rolls-royce': { source: require('../../assets/logos/rolls-royce.png'), aspect: 0.76 },
  ruf: { source: require('../../assets/logos/ruf.png'), aspect: 2.37 },
  tesla: { source: require('../../assets/logos/tesla.png'), aspect: 1.00 },
  toyota: { source: require('../../assets/logos/toyota.png'), aspect: 1.55 },
  volkswagen: { source: require('../../assets/logos/volkswagen.png'), aspect: 1.00 },
  volvo: { source: require('../../assets/logos/volvo.png'), aspect: 1.00 },
  'w-motors': { source: require('../../assets/logos/w-motors.png'), aspect: 0.82 },
};
