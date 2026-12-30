// Position chooser: live GPS, approximate network position, place search and a map to tap on.
import { native } from './native.js';
import { button, format, h, preferences, toast } from './ui.js';
import { StreetMap } from './map.js';
import { gpsStatus } from './gps-status.js';
import { STALE_MS } from './gps.js';
import { cardinal, distanceBetween, parseCoordinates } from './math.js';

const BRAZIL = { latitude: -15, longitude: -53, zoom: 3 };
const SOURCES = { gps: 'pelo GPS', network: 'aproximada, por Wi-Fi e antenas', map: 'escolhida no mapa' };

export const savedPlace = () => preferences.get('lastPlace', null);
export const placeSource = (place) => SOURCES[place?.source] || SOURCES.gps;

export function savePlace(place) {
  preferences.set('lastPlace', place);
}

/** The best position the phone has now: a fresh GPS fix, or else the approximate one. */
export function currentPlace({ fix, rough } = {}) {
  if (fix && fix.ageMs <= STALE_MS) {
    return { latitude: fix.latitude, longitude: fix.longitude, altitude: fix.altitude || 0, accuracy: fix.accuracy, source: 'gps' };
  }

  return rough ? { latitude: rough.latitude, longitude: rough.longitude, altitude: 0, accuracy: rough.accuracy, source: 'network' } : null;
}

/** Fills `root` with the chooser. onuse(place) runs when the person confirms. */
export function mountPlacePicker(root, life, onuse) {
  const saved = savedPlace();
  let pin = saved?.source === 'map' ? saved : null;
  let me = null;
  let follow = !saved;
  let centered = false;
  const status = gpsStatus();
  const about = h('p', { class: 'note place-about' });
  const use = button('', () => {
    const chosen = pin || me;
    savePlace(chosen);
    onuse(chosen);
  }, 'primary');
  const clear = button('Tirar ponto', () => { pin = null; paint(); });
  const map = new StreetMap(saved ? { ...saved, zoom: 13 } : BRAZIL, {
    ontap: (point) => { pin = { ...point, altitude: 0, source: 'map' }; paint(); },
    onmove: () => { follow = false; },
    onlocate: () => {
      follow = true;
      centered = false;
      if (!me) {
        toast('Ainda sem posição. Veja o status acima.');
      }
      paint();
    },
  });

  const paint = () => {
    if (me && follow) {
      map.look(me.latitude, me.longitude, centered ? map.zoom : me.source === 'gps' ? 16 : 14);
      centered = true;
    }
    map.setMarks([me && { ...me, kind: me.source === 'gps' ? 'me' : 'rough' }, pin && { ...pin, kind: 'pin' }].filter(Boolean));
    const chosen = pin || me;
    use.disabled = !chosen;
    use.textContent = pin ? 'Usar este ponto' : me ? 'Usar minha posição' : 'Toque no mapa para escolher';
    clear.hidden = !pin;
    let text = chosen ? `${chosen.latitude.toFixed(5)}, ${chosen.longitude.toFixed(5)}` : 'Sem posição ainda. Toque no mapa ou busque uma cidade.';
    if (pin && me) {
      const { meters, bearing } = distanceBetween(me, pin);
      text += `. A ${meters < 1000 ? `${format(meters)} m` : `${format(meters / 1000, meters < 100000 ? 1 : 0)} km`} de você, ${format(bearing)}° ${cardinal(bearing)}`;
    } else if (chosen) {
      text += `, ${placeSource(chosen)}${chosen.accuracy ? `, ± ${format(chosen.accuracy)} m` : ''}`;
    }
    about.textContent = text;
  };

  const field = h('input', { class: 'field', type: 'search', placeholder: 'Cidade ou coordenadas', 'aria-label': 'Buscar lugar', enterkeyhint: 'search' });
  const results = h('div', { class: 'list place-results', hidden: true });
  const go = (latitude, longitude, zoom) => {
    follow = false;
    results.hidden = true;
    pin = { latitude, longitude, altitude: 0, source: 'map' };
    map.look(latitude, longitude, zoom);
    paint();
  };
  const find = button('Buscar', () => search());
  const search = () => {
    const query = field.value.trim();
    field.blur();
    if (!query) {
      return;
    }
    const typed = parseCoordinates(query);
    if (typed) {
      go(typed.latitude, typed.longitude, 15);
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
    const places = JSON.parse(payload);
    if (places.length === 0) {
      toast('Não achei esse lugar. Confira o nome e a internet.');
    } else if (places.length === 1) {
      go(places[0].latitude, places[0].longitude, 14);
    } else {
      results.hidden = false;
      results.replaceChildren(...places.map((place) => h('button', { onclick: () => go(place.latitude, place.longitude, 14) }, h('span', { class: 'name' }, place.name))));
    }
  });

  root.classList.add('fixed');
  root.append(status.element, h('div', { class: 'row place-search' }, field, find), results, map.element, about, h('div', { class: 'row' }, clear, use));
  if (native.hasPermission('ACCESS_FINE_LOCATION')) {
    native.gpsWanted(true);
  }
  life.onClose(() => native.gpsWanted(false));
  life.every(500, () => {
    const state = JSON.parse(native.gpsState(false));
    status.update(state);
    me = currentPlace(state);
    paint();
  });
  life.frame(() => map.draw());

  return { chosen: () => pin || me };
}
