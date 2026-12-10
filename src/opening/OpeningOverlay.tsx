/**
 * A abertura do app (spec, seção 13): uma camada preta por cima de tudo, em que
 * pontos espalhados escorrem e formam a logo. A logo fica até a sessão ser
 * lida; depois os mesmos pontos viram o primeiro carro do mostruário, no lugar
 * exato em que a cena da tela Cardex o desenha, enquanto a camada some e a
 * interface aparece por baixo. Sem usuário (ou sem a cena), os pontos se
 * dissolvem para fora.
 *
 * Como na cena (`DotScene.tsx`): um `Atlas` do Skia com um sprite de ponto e
 * uma transformação por ponto, e um worklet que, a cada quadro, calcula as
 * posições na thread de UI. As regras do tempo ficam em `timeline.ts`.
 */
import { Atlas, Canvas, Group, notifyChange, type SkRSXform } from '@shopify/react-native-skia';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { PixelRatio, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { ATLAS_SAMPLING, createDotResources } from '@/scene/dotSprite';
import { useSceneAnchor } from '@/scene/sceneAnchor';
import { DOT_COUNT, sceneLayout } from '@/scene/sceneConfig';
import { SPARK_COUNT, SPARK_STRIDE, planSparks, sparkStep } from '@/scene/sparks';
import type { LoadedVehicle } from '@/scene/vehicles';
import { useTheme } from '@/theme/theme';

import { LOGO } from './logoDots';
import { scatterDots } from './motion';
import { LOGO_BOX, OPENING, OPENING_MAX_MS } from './openingConfig';
import { STEP, openingStep } from './step';
import { openingFrame } from './timeline';

export interface OpeningOverlayProps {
  /** O carro em que a logo vira (o One:1); null se ele não tem pontos: a logo se dissolve. */
  firstVehicle: LoadedVehicle | null;
  /** A sessão salva já foi lida. */
  sessionReady: boolean;
  signedIn: boolean;
  /** A abertura terminou: quem a montou a tira da tela. */
  onDone(): void;
}

const { NONE, HOLD, MORPH, DONE } = STEP;

export function OpeningOverlay({ firstVehicle, sessionReady, signedIn, onDone }: OpeningOverlayProps): ReactElement {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { anchor } = useSceneAnchor();
  const scale = sceneLayout(width).scale;

  // Fechar uma vez só: pelo fim da animação ou pelo tempo máximo, o que vier primeiro.
  const latestDone = useRef(onDone);
  useEffect(() => {
    latestDone.current = onDone;
  });
  const finished = useRef(false);
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    latestDone.current();
  }, []);
  useEffect(() => {
    finished.current = false;
    const timer = setTimeout(finish, OPENING_MAX_MS);
    return () => {
      finished.current = true;
      clearTimeout(timer);
    };
  }, [finish]);

  // Até a fase 3 a camada segura os toques; depois deixa a interface por baixo responder.
  const [passThrough, setPassThrough] = useState(false);

  // Tudo em unidades da cena (390 de largura). A logo fica no meio da tela.
  const [setup] = useState(() => {
    const unitsHeight = height / scale;
    const logoTop = (unitsHeight - LOGO.height) / 2;
    const logoLayout = LOGO.dots.slice();
    for (let i = 0; i < DOT_COUNT; i++) logoLayout[i * 3 + 1] += logoTop;
    const from = new Float32Array(DOT_COUNT * 3);
    scatterDots(DOT_COUNT, LOGO_BOX.width, unitsHeight, Date.now() % 100000, from);
    const pixelsPerUnit = scale * PixelRatio.get();
    const resources = createDotResources(from, pixelsPerUnit, theme.colors.text);
    const turn = () => Math.random() * 6.2832;
    return {
      logoTop,
      logoLayout,
      from,
      resources,
      phases: [turn(), turn(), turn(), turn()],
      /** O "toque" de cada troca: a frente da logo ao formar (a frente forma primeiro), o meio dela ao virar o carro. */
      formTap: [(LOGO_BOX.width - LOGO_BOX.carWidth) / 2, logoTop + LOGO.height * 0.85],
      morphTap: [LOGO_BOX.width / 2, logoTop + LOGO.height / 2],
    };
  });
  const resources = setup.resources;

  const from = useSharedValue(setup.from);
  const current = useSharedValue(setup.from.slice());
  const logoLayout = useSharedValue(setup.logoLayout);
  const carLayout = useSharedValue(new Float32Array(DOT_COUNT * 3));
  const target = useSharedValue(new Float32Array(DOT_COUNT * 3));
  const ctrl = useSharedValue(new Float32Array(DOT_COUNT * 2));
  const delay = useSharedValue(new Float32Array(DOT_COUNT));
  const sparkPlan = useSharedValue(new Float32Array(SPARK_COUNT * SPARK_STRIDE));
  const sparkLive = useSharedValue(new Float32Array(SPARK_COUNT * 3));
  const transforms = useSharedValue<SkRSXform[]>(resources?.transforms ?? []);
  const sparkTransforms = useSharedValue<SkRSXform[]>(resources?.sparkTransforms ?? []);

  const clock = useSharedValue(0);
  const readyFlag = useSharedValue(false);
  const anchorFlag = useSharedValue(false);
  const readyAt = useSharedValue(-1);
  const anchorAt = useSharedValue(-1);
  const signed = useSharedValue(false);
  const planned = useSharedValue<number>(NONE);
  const passed = useSharedValue(false);
  const backdrop = useSharedValue(1);
  const dotsAlpha = useSharedValue(reducedMotion ? 0 : 1);

  useEffect(() => {
    // Sem o carro nos dados, logado ou não, a logo se dissolve. `signed` antes de `readyFlag`:
    // um quadro entre as duas escritas nunca vê a sessão lida com o usuário errado.
    signed.value = signedIn && firstVehicle !== null;
    readyFlag.value = sessionReady;
  }, [sessionReady, signedIn, firstVehicle, readyFlag, signed]);

  // Onde o carro fica na tela: os pontos dele, levados para a posição que a cena informou.
  useEffect(() => {
    if (anchor === null || firstVehicle === null) return;
    const layout = new Float32Array(DOT_COUNT * 3);
    const dots = firstVehicle.dots;
    for (let i = 0; i < DOT_COUNT; i++) {
      layout[i * 3] = (anchor.x + dots[i * 3] * anchor.scale) / scale;
      layout[i * 3 + 1] = (anchor.y + dots[i * 3 + 1] * anchor.scale) / scale;
      layout[i * 3 + 2] = (dots[i * 3 + 2] * anchor.scale) / scale;
    }
    carLayout.value = layout;
    anchorFlag.value = true;
  }, [anchor, firstVehicle, scale, carLayout, anchorFlag]);

  const unit = resources?.unit ?? 0;
  const half = resources?.half ?? 0;
  const formTap = setup.formTap;
  const morphTap = setup.morphTap;
  const phases = setup.phases;
  useFrameCallback((info) => {
    if (planned.value === STEP.DONE) return;
    clock.value += Math.min(0.1, (info.timeSincePreviousFrame ?? 0) / 1000);
    const t = clock.value;
    if (readyFlag.value && readyAt.value < 0) readyAt.value = t;
    if (anchorFlag.value && anchorAt.value < 0) anchorAt.value = t;
    const frame = openingFrame(
      { elapsed: t, readyAt: readyAt.value, signedIn: signed.value, anchorAt: anchorAt.value, reducedMotion },
      OPENING,
    );
    backdrop.value = frame.backdrop;
    dotsAlpha.value = frame.dots;

    const before = planned.value;
    const live = current.value;
    const code = openingStep(
      frame.phase,
      frame.progress,
      before,
      reducedMotion,
      {
        count: DOT_COUNT,
        from: from.value,
        live,
        logo: logoLayout.value,
        car: carLayout.value,
        target: target.value,
        ctrl: ctrl.value,
        delay: delay.value,
        formTap,
        morphTap,
        phases,
        dissolveDistance: OPENING.dissolveDistance,
      },
    );
    planned.value = code;
    // Os toques passam para a interface só quando ela já aparece (a camada abaixo de 30%).
    if (!passed.value && (frame.backdrop < 0.3 || code === DONE)) {
      passed.value = true;
      scheduleOnRN(setPassThrough, true);
    }
    if (code === DONE) {
      scheduleOnRN(finish);
      return;
    }
    if (code === HOLD && before === HOLD) return;
    if (code === MORPH && before !== MORPH && !reducedMotion) planSparks(from.value, delay.value, DOT_COUNT, phases, sparkPlan.value);
    const forms = transforms.value;
    for (let i = 0; i < forms.length; i++) {
      const k = live[i * 3 + 2] * unit;
      forms[i].set(k, 0, live[i * 3] - k * half, live[i * 3 + 1] - k * half);
    }
    notifyChange(transforms);
    if (code === MORPH && !reducedMotion) {
      sparkStep(frame.progress * OPENING.morphS, sparkPlan.value, sparkLive.value);
      const spark = sparkLive.value;
      const sparkForms = sparkTransforms.value;
      for (let k = 0; k < sparkForms.length; k++) {
        const size = spark[k * 3 + 2] * unit;
        sparkForms[k].set(size, 0, spark[k * 3] - size * half, spark[k * 3 + 1] - size * half);
      }
      notifyChange(sparkTransforms);
    }
  }, true);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={passThrough ? 'none' : 'auto'}
      accessible={!passThrough}
      accessibilityViewIsModal={!passThrough}
      accessibilityLabel="Cardex"
    >
      <Animated.View
        testID="opening-backdrop"
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.bg }, backdropStyle]}
      />
      {resources !== null ? (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Group transform={[{ scale }]} opacity={dotsAlpha}>
            <Atlas image={resources.sprite} sprites={resources.sprites} transforms={transforms} sampling={ATLAS_SAMPLING} />
            <Atlas image={resources.sprite} sprites={resources.sparkSprites} transforms={sparkTransforms} sampling={ATLAS_SAMPLING} />
          </Group>
        </Canvas>
      ) : null}
    </View>
  );
}
