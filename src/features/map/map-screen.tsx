import { Linking, Share, StyleSheet, Text, View } from 'react-native';
import { GpsStatus } from '@/shared/location/gps-status';
import { lastPlaceSetting, type Place } from '@/shared/location/last-place';
import { useGps } from '@/shared/location/use-gps';
import { copyText } from '@/shared/phone/copy-text';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { toast } from '@/shared/ui/toast';
import { currentPlace, describePlace, marksOf } from './place';
import { StreetMap } from './street-map';
import { useMap } from './use-map';
import { usePlaceSearch } from './use-place-search';

type PlaceAction = (latitude: string, longitude: string) => unknown;

function pageOf(latitude: string, longitude: string): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
}

function labelOf(me: Place | null, pin: Place | null): string {
  if (pin) {
    return 'Usar este ponto';
  }

  return me ? 'Usar minha posição' : 'Toque no mapa para escolher';
}

export function MapScreen() {
  const { palette } = useTheme();
  const gps = useGps();
  const me = currentPlace(gps.state);
  const { camera, pin, setCamera, dropPin, clearPin, goTo, followMe } = useMap(me);
  const { query, setQuery, searching, results, choose, search } = usePlaceSearch(goTo);
  const chosen = pin ?? me;
  const withPlace = (action: PlaceAction) => (): void => {
    if (chosen) {
      void action(chosen.latitude.toFixed(6), chosen.longitude.toFixed(6));
    } else {
      toast('Escolha um ponto primeiro.');
    }
  };
  const keep = (): void => {
    lastPlaceSetting.write(chosen);
    toast('Salvo. A bússola usa este ponto para o norte verdadeiro e o sol.');
  };

  return (
    <Screen fixed keepAwake>
      <GpsStatus gps={gps} />
      <View style={styles.search}>
        <Field
          label="Cidade ou coordenadas"
          value={query}
          maximumLength={120}
          onChange={setQuery}
          onDone={() => void search()}
        />
        <Button label={searching ? 'Buscando' : 'Buscar'} onPress={() => void search()} />
      </View>
      {results.map((place) => (
        <Row key={`${place.latitude},${place.longitude}`}>
          <Button label={place.name} onPress={() => choose(place)} />
        </Row>
      ))}
      <StreetMap camera={camera} marks={marksOf(me, pin)} onMove={setCamera} onTap={dropPin} onLocate={followMe} />
      <Text style={[styles.about, { color: palette.mute }]}>{describePlace(me, pin)}</Text>
      <Row>
        {pin && <Button label="Tirar ponto" onPress={clearPin} />}
        <Button label={labelOf(me, pin)} kind="primary" onPress={withPlace(keep)} />
      </Row>
      <Row>
        <Button label="Copiar" onPress={withPlace((latitude, longitude) => copyText(`${latitude},${longitude}`))} />
        <Button
          label="Compartilhar"
          onPress={withPlace((latitude, longitude) => Share.share({ message: pageOf(latitude, longitude) }))}
        />
        <Button
          label="Navegar"
          onPress={withPlace((latitude, longitude) =>
            Linking.openURL(`geo:${latitude},${longitude}?q=${latitude},${longitude}`).catch(() =>
              toast('Nenhum app de mapas no celular.'),
            ),
          )}
        />
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { alignItems: 'flex-end', flexDirection: 'row', gap: 8 },
  about: { fontSize: 14 },
});
