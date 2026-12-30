import type { Sensor } from '@/shared/phone/answers';

type Kind = readonly [name: string, unit: string, axes: readonly string[]];

const XYZ = ['X', 'Y', 'Z'];
const XYZW = [...XYZ, 'W'];
const EVENT = ['Evento'];
/** By the number of the sensor type in Android. */
const KINDS: Readonly<Record<number, Kind>> = {
  1: ['Acelerômetro', 'm/s²', XYZ],
  2: ['Campo magnético', 'µT', XYZ],
  3: ['Orientação', '°', ['Direção', 'Inclinação', 'Rolagem']],
  4: ['Giroscópio', 'rad/s', XYZ],
  5: ['Luz', 'lux', ['Luz']],
  6: ['Pressão', 'hPa', ['Pressão']],
  8: ['Proximidade', 'cm', ['Distância']],
  9: ['Gravidade', 'm/s²', XYZ],
  10: ['Aceleração sem gravidade', 'm/s²', XYZ],
  11: ['Rotação', '', XYZW],
  12: ['Umidade', '%', ['Umidade']],
  13: ['Temperatura ambiente', '°C', ['Temperatura']],
  14: ['Campo magnético sem calibrar', 'µT', XYZ],
  15: ['Rotação sem bússola', '', XYZW],
  16: ['Giroscópio sem calibrar', 'rad/s', XYZ],
  17: ['Movimento significativo', '', EVENT],
  18: ['Detector de passo', '', ['Passo']],
  19: ['Contador de passos', 'passos', ['Passos']],
  20: ['Rotação geomagnética', '', XYZW],
  21: ['Batimentos', 'bpm', ['Batimentos']],
  22: ['Detector de inclinação', '', EVENT],
  25: ['Pegar o celular', '', EVENT],
  27: ['Posição da tela', '', ['Posição']],
  29: ['Parado', '', EVENT],
  30: ['Detector de movimento', '', EVENT],
  35: ['Acelerômetro sem calibrar', 'm/s²', XYZ],
  65587: ['Cor da luz (Samsung)', '', ['Canal 1', 'Canal 2', 'Canal 3']],
};

export interface SensorKind {
  readonly name: string;
  readonly unit: string;
  readonly axes: readonly string[];
}

export function kindOf(sensor: Pick<Sensor, 'type' | 'name'>): SensorKind {
  const [name, unit, axes] = KINDS[sensor.type] ?? [sensor.name, '', ['V1', 'V2', 'V3']];

  return { name, unit, axes };
}
