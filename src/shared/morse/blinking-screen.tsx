import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/shared/ui/button';
import { FullScreen } from '@/shared/ui/full-screen';
import type { Word } from './encode';
import type { Sending } from './morse-sender';

interface Props {
  readonly sending: Sending;
  readonly words: readonly Word[];
  readonly onStop: () => void;
}

/** The screen as a lamp, over the page, which stays open because it may be receiving at the same time. */
export function BlinkingScreen({ sending, words, onStop }: Props) {
  if (!sending.onScreen) {
    return null;
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <FullScreen color={sending.lit ? '#FFFFFF' : '#000000'} brightness={1} onClose={onStop}>
        <Text style={styles.letter}>{sending.letter === null ? '' : words.flat()[sending.letter]?.letter}</Text>
        <View style={styles.stop}>
          <Button label="Parar" onPress={onStop} />
        </View>
      </FullScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  letter: { color: '#808080', fontSize: 40, marginTop: 64, textAlign: 'center' },
  stop: { bottom: 32, left: 32, position: 'absolute', right: 32 },
});
