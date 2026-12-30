// Position chooser: live GPS, approximate network position, place search and a map to tap on.
import { FoundPlaces, readAnswer, type GpsState } from './answers.ts';
import { gpsStatus } from './gps-status.ts';
import { fresh } from './gps.ts';
import { StreetMap, type Mark } from './map.ts';
import { cardinal, distanceBetween, parseCoordinates } from './math.ts';
import { native, phone } from './native.ts';
import { preferences, type Place } from './settings.ts';
import { button, format, h, toast, type Life } from './ui.ts';

const BRAZIL = { latitude: -15, longitude: -53, zoom: 3 };
const SOURCES: Readonly<Record<Place['source'], string>> = {
  gps: 'pelo GPS',
  network: 'aproximada, por Wi-Fi e antenas',
  map: 'escolhida no mapa',
};
const [ONE_PLACE_ZOOM, COORDINATES_ZOOM, SAVED_ZOOM] = [14, 15, 13];

export const placeSource = (place: Place): string => SOURCES[place.source];

/** The best position the phone has now: a fresh GPS fix, or else the approximate one. */
function currentPlace({ fix, rough }: GpsState): Place | null {
  const current = fresh(fix);
  if (current) {
    const { latitude, longitude, altitude, accuracy } = current;

    return { latitude, longitude, altitude: altitude ?? 0, accuracy, source: 'gps' };
  }

  return rough && { ...rough, altitude: 0, source: 'network' };
}

const pinAt = (latitude: number, longitude: number): Place => ({
  latitude,
  longitude,
  altitude: 0,
  accuracy: null,
  source: 'map',
});

const distanceText = (meters: number): string =>
  meters < 1000 ? `${format(meters)} m` : `${format(meters / 1000, meters < 100000 ? 1 : 0)} km`;

function describePlace(me: Place | null, pin: Place | null): string {
  const chosen = pin ?? me;
  if (!chosen) {
    return 'Sem posição ainda. Toque no mapa ou busque uma cidade.';
  }
  const position = `${chosen.latitude.toFixed(5)}, ${chosen.longitude.toFixed(5)}`;
  if (pin && me) {
    const { meters, bearing } = distanceBetween(me, pin);

    return `${position}. A ${distanceText(meters)} de você, ${format(bearing)}° ${cardinal(bearing)}`;
  }

  return `${position}, ${placeSource(chosen)}${chosen.accuracy ? `, ± ${format(chosen.accuracy)} m` : ''}`;
}

function useLabel(me: Place | null, pin: Place | null): string {
  if (pin) {
    return 'Usar este ponto';
  }

  return me ? 'Usar minha posição' : 'Toque no mapa para escolher';
}

/** Fills `root` with the chooser. `onuse` runs when the person confirms. */
export function mountPlacePicker(
  root: HTMLElement,
  life: Life,
  onuse: (place: Place) => void,
): { readonly chosen: () => Place | null } {
  const saved = preferences.get('lastPlace');
  let pin = saved?.source === 'map' ? saved : null;
  let me: Place | null = null;
  let follow = !saved;
  let centered = false;
  const status = gpsStatus();
  const about = h('p', { class: 'note place-about' });
  const use = button(
    '',
    () => {
      const chosen = pin ?? me;
      if (chosen) {
        preferences.set('lastPlace', chosen);
        onuse(chosen);
      }
    },
    'primary',
  );
  const clear = button('Tirar ponto', () => {
    pin = null;
    paint();
  });
  const map = new StreetMap(saved ? { ...saved, zoom: SAVED_ZOOM } : BRAZIL, {
    ontap: ({ latitude, longitude }) => {
      pin = pinAt(latitude, longitude);
      paint();
    },
    onmove: () => {
      follow = false;
    },
    onlocate: () => {
      follow = true;
      centered = false;
      if (!me) {
        toast('Ainda sem posição. Veja o status acima.');
      }
      paint();
    },
  });

  const paint = (): void => {
    const marks: Mark[] = [];
    if (me) {
      const near = me.source === 'gps';
      if (follow) {
        const arrival = near ? 16 : 14;
        map.look(me.latitude, me.longitude, centered ? map.zoom : arrival);
        centered = true;
      }
      marks.push({
        latitude: me.latitude,
        longitude: me.longitude,
        accuracy: me.accuracy,
        kind: near ? 'me' : 'rough',
      });
    }
    if (pin) {
      marks.push({ latitude: pin.latitude, longitude: pin.longitude, accuracy: null, kind: 'pin' });
    }
    map.setMarks(marks);
    use.disabled = !pin && !me;
    use.textContent = useLabel(me, pin);
    clear.hidden = !pin;
    about.textContent = describePlace(me, pin);
  };

  const field = h('input', {
    class: 'field',
    type: 'search',
    placeholder: 'Cidade ou coordenadas',
    'aria-label': 'Buscar lugar',
    enterkeyhint: 'search',
  });
  const results = h('div', { class: 'list place-results', hidden: true });
  const go = (latitude: number, longitude: number, zoom: number): void => {
    follow = false;
    results.hidden = true;
    pin = pinAt(latitude, longitude);
    map.look(latitude, longitude, zoom);
    paint();
  };
  const find = button('Buscar', () => search());
  const search = (): void => {
    const query = field.value.trim();
    field.blur();
    if (!query) {
      return;
    }
    const typed = parseCoordinates(query);
    if (typed) {
      go(typed.latitude, typed.longitude, COORDINATES_ZOOM);

      return;
    }
    find.disabled = true;
    find.textContent = 'Buscando';
    native.findPlaces(query);
  };
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      search();
    }
  });
  life.native('places', (payload) => {
    find.disabled = false;
    find.textContent = 'Buscar';
    const places = readAnswer(FoundPlaces, payload);
    const [first, second] = places;
    if (!first) {
      toast('Não achei esse lugar. Confira o nome e a internet.');
    } else if (!second) {
      go(first.latitude, first.longitude, ONE_PLACE_ZOOM);
    } else {
      results.hidden = false;
      results.replaceChildren(
        ...places.map((place) =>
          h(
            'button',
            { onclick: () => go(place.latitude, place.longitude, ONE_PLACE_ZOOM) },
            h('span', { class: 'name' }, place.name),
          ),
        ),
      );
    }
  });

  root.classList.add('fixed');
  root.append(
    status.element,
    h('div', { class: 'row place-search' }, field, find),
    results,
    map.element,
    about,
    h('div', { class: 'row' }, clear, use),
  );
  if (native.hasPermission('ACCESS_FINE_LOCATION')) {
    native.gpsWanted(true);
  }
  life.onClose(() => native.gpsWanted(false));
  life.every(500, () => {
    const state = phone.gpsState();
    status.update(state);
    me = currentPlace(state);
    paint();
  });
  life.frame(() => map.draw());

  return { chosen: () => pin ?? me };
}
