import { StyleSheet, Text, View } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { cardinal } from '@/shared/math/cardinal';
import type { Satellite } from '@/shared/phone/answers';
import { useTheme } from '@/shared/theme/use-theme';
import { drawSky } from './draw-sky';

const CONSTELLATIONS: Readonly<Record<number, string>> = {
  1: 'GPS',
  2: 'SBAS',
  3: 'GLONASS',
  4: 'QZSS',
  5: 'BeiDou',
  6: 'Galileo',
  7: 'NavIC',
};

export function SatellitesView({ satellites }: { readonly satellites: readonly Satellite[] }) {
  const { palette } = useTheme();
  const strongestFirst = [...satellites].sort((a, b) => b.strength - a.strength);

  return (
    <>
      <Drawing
        label={`${satellites.length} satélites no céu`}
        style={styles.sky}
        draw={(pen, size) => drawSky(pen, size, satellites, palette)}
      />
      {strongestFirst.map(({ id, constellation, strength, elevation, azimuth, used }) => (
        <View key={`${constellation}/${id}`} accessible style={[styles.row, { borderColor: palette.line }]}>
          <View>
            <Text style={[styles.name, { color: palette.ink }]}>
              {CONSTELLATIONS[constellation] ?? 'Outro'} {id}
            </Text>
            <Text style={{ color: palette.mute }}>
              {formatNumber(elevation)}° de altura, {formatNumber(azimuth)}° {cardinal(azimuth)}
            </Text>
          </View>
          <Text style={{ color: used ? palette.ok : palette.mute }}>
            {`${formatNumber(strength)} dB-Hz${used ? ', em uso' : ''}`}
          </Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 16 },
  row: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  sky: { aspectRatio: 1, width: '100%' },
});
