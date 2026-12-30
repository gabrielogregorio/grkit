import { formatNumber } from '@/shared/format/format-number';
import type { GpsState } from '@/shared/phone/answers';
import { fresh } from './fresh';

const NEEDED = 4;
const LONG_WAIT = 45;

export interface GpsDescription {
  readonly stage: 'permission' | 'off' | 'fixed' | 'lost' | 'searching';
  readonly title: string;
  readonly detail: string;
  /** From 0 to 1. */
  readonly progress: number;
}

function qualityOf(accuracy: number): string {
  if (accuracy <= 8) {
    return 'ótima';
  }

  return accuracy <= 25 ? 'boa' : 'fraca';
}

/** Says what the GPS is doing right now, so a search never looks frozen. `seconds` is how long it has searched. */
export function describeGps(state: GpsState, seconds: number): GpsDescription {
  if (!state.permission) {
    return {
      stage: 'permission',
      title: 'Falta permitir a localização',
      detail: 'Sem ela o GPS não liga.',
      progress: 0,
    };
  }
  if (!state.enabled) {
    return {
      stage: 'off',
      title: 'A localização do celular está desligada',
      detail: 'Ligue nos ajustes e volte aqui. A busca começa sozinha.',
      progress: 0,
    };
  }
  const { fix, satellitesVisible: visible } = state;
  const current = fresh(fix);
  if (current) {
    const used = `${state.satellitesUsed} satélites em uso`;

    return current.accuracy === null
      ? { stage: 'fixed', title: 'Posição encontrada', detail: used, progress: 1 }
      : {
          stage: 'fixed',
          title: `Posição encontrada, precisão ${qualityOf(current.accuracy)}`,
          detail: `± ${formatNumber(current.accuracy)} m, ${used}`,
          progress: 1,
        };
  }
  const strong = Math.min(visible, state.satellitesStrong);
  if (fix) {
    return {
      stage: 'lost',
      title: `Sinal perdido há ${formatNumber(fix.ageMs / 1000)} s`,
      detail: `${visible} satélites à vista, ${strong} com sinal bom. Tentando de novo.`,
      progress: Math.min(0.9, strong / NEEDED),
    };
  }
  const time = `Buscando há ${seconds} s`;
  const help = seconds >= LONG_WAIT ? ' Dentro de casa pode nunca chegar: vá para a janela ou para fora.' : '';
  if (visible === 0) {
    return {
      stage: 'searching',
      title: 'Procurando satélites',
      detail: `${time}, nenhum ouvido ainda.${help}`,
      progress: 0.05,
    };
  }

  return {
    stage: 'searching',
    title: strong >= NEEDED ? 'Quase lá, calculando a posição' : 'Captando satélites',
    detail: `${time}: ${visible} à vista, ${strong} com sinal bom de ${NEEDED} necessários.${help}`,
    progress: Math.min(0.9, 0.1 + (0.8 * strong) / NEEDED),
  };
}
