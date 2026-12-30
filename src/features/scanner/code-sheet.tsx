import { Share, StyleSheet, Text } from 'react-native';
import { copyText } from '@/shared/phone/copy-text';
import { nativePhone } from '@/shared/phone/native-phone';
import { openLink } from '@/shared/phone/open-link';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Facts } from '@/shared/ui/facts';
import { Note } from '@/shared/ui/note';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { describeCode } from './describe';
import { formatName } from './formats';
import type { ReadCode } from './settings';

interface Props {
  readonly code: ReadCode;
  readonly onClose: () => void;
}

export function CodeSheet({ code: { text, format }, onClose }: Props) {
  const { palette } = useTheme();
  const { title, fields, link, wifi, copy, copyLabel } = describeCode(text, format);

  return (
    <Sheet title={title} onClose={onClose}>
      {fields.length > 0 && <Facts values={fields} />}
      <Text selectable style={[styles.text, { backgroundColor: palette.well, color: palette.ink }]}>
        {text}
      </Text>
      <Note>{`${formatName(format)}, ${text.length} caracteres`}</Note>
      {link && <Button label={link.label} kind="primary" onPress={() => void openLink(link.address)} />}
      {wifi && <Button label="Abrir redes Wi-Fi" onPress={() => nativePhone.openSettings('wifi')} />}
      <Button label={copyLabel} kind={link ? 'plain' : 'primary'} onPress={() => void copyText(copy)} />
      <Row>
        <Button label="Compartilhar" onPress={() => void Share.share({ message: text })} />
        <Button label="Ler outro" onPress={onClose} />
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({ text: { borderRadius: 10, fontSize: 15, padding: 12 } });
