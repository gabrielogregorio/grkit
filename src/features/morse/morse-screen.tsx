import { BlinkingScreen } from '@/shared/morse/blinking-screen';
import { encode } from '@/shared/morse/encode';
import { useMorseSender } from '@/shared/morse/use-morse-sender';
import { useSetting } from '@/shared/settings/use-setting';
import { Screen } from '@/shared/ui/screen';
import { ReceivePanel } from './receive-panel';
import { SendPanel } from './send-panel';
import { morseSetting } from './settings';

export function MorseScreen() {
  const [options, setOptions] = useSetting(morseSetting);
  const { sender, sending } = useMorseSender();
  const coded = encode(options.text);

  return (
    <>
      <Screen keepAwake>
        <SendPanel coded={coded} options={options} sender={sender} sending={sending} onChange={setOptions} />
        <ReceivePanel onlyTone={options.onlyTone} onOnlyTone={(onlyTone) => setOptions({ ...options, onlyTone })} />
      </Screen>
      <BlinkingScreen sending={sending} words={coded.words} onStop={() => sender.stop()} />
    </>
  );
}
