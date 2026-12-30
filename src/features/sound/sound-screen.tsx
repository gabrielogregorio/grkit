import { useSetting } from '@/shared/settings/use-setting';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { LevelView } from './level-view';
import { modeSetting } from './settings';
import { TunerView } from './tuner-view';

const MODES = [
  ['level', 'Decibelímetro'],
  ['tuner', 'Afinador'],
] as const;

export function SoundScreen() {
  const [mode, setMode] = useSetting(modeSetting);

  return (
    <Screen keepAwake>
      <Segmented options={MODES} value={mode} onChange={setMode} />
      {mode === 'level' ? <LevelView /> : <TunerView />}
    </Screen>
  );
}
