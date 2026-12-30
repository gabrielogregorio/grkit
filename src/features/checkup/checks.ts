import { SENSOR } from '@/shared/phone/sensor-stream';
import { BackCameraTest, FrontCameraTest } from './camera-tests';
import type { Check } from './check';
import {
  BiometricTest,
  ChargingTest,
  FlashTest,
  GpsTest,
  ScreenTouchTest,
  VibrationTest,
  VolumeKeysTest,
} from './other-tests';
import { AccelerometerTest, GyroscopeTest, LightTest, MagnetometerTest, ProximityTest } from './sensor-tests';
import { EarpieceTest, MicrophoneTest, SpeakerTest } from './sound-tests';

const ALONE = 'Passa sozinho';
const BY_EAR = 'Você confere o som';
const BY_EYE = 'Você confere a imagem';

export const CHECKS: readonly Check[] = [
  { id: 'touch', title: 'Toque na tela inteira', detail: ALONE, Test: ScreenTouchTest },
  {
    id: 'accelerometer',
    title: 'Acelerômetro',
    detail: ALONE,
    sensor: SENSOR.accelerometer,
    Test: AccelerometerTest,
  },
  { id: 'gyroscope', title: 'Giroscópio', detail: ALONE, sensor: SENSOR.gyroscope, Test: GyroscopeTest },
  { id: 'magnetometer', title: 'Magnetômetro', detail: ALONE, sensor: SENSOR.magnetic, Test: MagnetometerTest },
  { id: 'light', title: 'Sensor de luz', detail: ALONE, sensor: SENSOR.light, Test: LightTest },
  { id: 'proximity', title: 'Proximidade', detail: ALONE, sensor: SENSOR.proximity, Test: ProximityTest },
  { id: 'speaker', title: 'Alto-falantes', detail: BY_EAR, Test: SpeakerTest },
  { id: 'earpiece', title: 'Alto-falante de ligação', detail: BY_EAR, Test: EarpieceTest },
  { id: 'microphone', title: 'Microfone', detail: ALONE, Test: MicrophoneTest },
  { id: 'vibration', title: 'Vibração', detail: 'Você confere', Test: VibrationTest },
  { id: 'torch', title: 'Flash', detail: 'Você confere', Test: FlashTest },
  { id: 'cameraBack', title: 'Câmera de trás', detail: BY_EYE, Test: BackCameraTest },
  { id: 'cameraFront', title: 'Câmera da frente', detail: BY_EYE, Test: FrontCameraTest },
  { id: 'volume', title: 'Botões de volume', detail: ALONE, Test: VolumeKeysTest },
  { id: 'biometric', title: 'Biometria', detail: ALONE, Test: BiometricTest },
  { id: 'gps', title: 'GPS', detail: 'Passa sozinho, a céu aberto', Test: GpsTest },
  { id: 'charging', title: 'Carregamento', detail: ALONE, Test: ChargingTest },
];
