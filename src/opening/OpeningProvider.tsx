/**
 * Monta a abertura (spec, seção 13) por cima do app, uma vez só, quando a raiz
 * monta: voltar do fundo ou entrar pelo login não a mostram de novo. Também
 * guarda onde a cena está na tela (`SceneAnchorProvider`), para a abertura
 * entregar os pontos da logo no lugar do primeiro carro.
 */
import { createContext, useContext, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { sceneVehicles } from '@/scene/DotScene';
import { SceneAnchorProvider } from '@/scene/sceneAnchor';
import { vehicleIndex, type LoadedVehicle } from '@/scene/vehicles';
import { useAuth } from '@/state/AuthContext';

import { OpeningOverlay } from './OpeningOverlay';

/** A logo se baseia no Koenigsegg One:1, e é nele que ela vira (o Gabriel escolheu, 2026-12-09). */
export const OPENING_VEHICLE_ID = 'one-1';

interface OpeningValue {
  /** A abertura está na tela. */
  opening: boolean;
  /** O carro em que a cena abre: o One:1 enquanto há abertura; depois, nenhum (a cena sorteia). */
  firstVehicleId: string | undefined;
}

const OpeningContext = createContext<OpeningValue>({ opening: false, firstVehicleId: undefined });

function openingVehicle(): LoadedVehicle | null {
  const vehicles = sceneVehicles();
  const index = vehicleIndex(vehicles, OPENING_VEHICLE_ID);
  return index === undefined ? null : vehicles[index];
}

export function OpeningProvider({ children }: { children: ReactNode }): ReactElement {
  const { user, loading } = useAuth();
  const [opening, setOpening] = useState(true);
  const [vehicle] = useState(openingVehicle);
  const value = useMemo(() => ({ opening, firstVehicleId: opening ? OPENING_VEHICLE_ID : undefined }), [opening]);

  return (
    <SceneAnchorProvider>
      <OpeningContext.Provider value={value}>
        <View style={styles.fill}>
          {children}
          {opening ? (
            <OpeningOverlay
              firstVehicle={vehicle}
              sessionReady={!loading}
              signedIn={user !== null}
              onDone={() => setOpening(false)}
            />
          ) : null}
        </View>
      </OpeningContext.Provider>
    </SceneAnchorProvider>
  );
}

/** Sem provider (telas nos testes), não há abertura. */
export function useOpening(): OpeningValue {
  return useContext(OpeningContext);
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
