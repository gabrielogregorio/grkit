import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Choice } from '@/shared/ui/choice';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { convert } from './convert';
import { converterSetting } from './settings';
import { GROUP_NAMES, unitsOf } from './units';

export function ConverterScreen() {
  const { palette } = useTheme();
  const [state, setState] = useSetting(converterSetting);
  const { group, from, amount } = state;

  return (
    <Screen>
      <Choice
        title="Grandeza"
        options={GROUP_NAMES}
        value={group}
        onChange={(next) => setState({ ...state, group: next, from: unitsOf(next)[0]?.name ?? '' })}
      />
      <Row>
        <TextInput
          accessibilityLabel="Valor"
          inputMode="decimal"
          value={amount}
          onChangeText={(next) => setState({ ...state, amount: next })}
          style={[styles.input, { backgroundColor: palette.panel, borderColor: palette.line, color: palette.ink }]}
        />
        <Choice
          title="Unidade"
          options={unitsOf(group).map(({ name }) => name)}
          value={from}
          onChange={(next) => setState({ ...state, from: next })}
        />
      </Row>
      <View>
        {convert(group, from, amount).map(({ unit, value }) => (
          <View key={unit} accessible style={[styles.line, { borderColor: palette.line }]}>
            <Text style={[styles.unit, { color: palette.ink }]}>{unit}</Text>
            <Text selectable style={[styles.value, { color: palette.ink }]}>
              {value}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: 10, borderWidth: 1, flex: 1, fontSize: 28, minHeight: 64, paddingHorizontal: 12 },
  line: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', gap: 10, minHeight: 52 },
  unit: { flex: 1, fontSize: 16 },
  value: { fontSize: 20, fontVariant: ['tabular-nums'], fontWeight: '500' },
});
