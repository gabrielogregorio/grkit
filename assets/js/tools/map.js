import { native } from '../core/native.js';
import { button, h, setWindow, toast } from '../core/ui.js';
import { mountPlacePicker } from '../core/place.js';

export default {
  id: 'map', title: 'Mapa e posição', icon: 'map',
  mount(root, life) {
    setWindow({ keepOn: true });
    const picker = mountPlacePicker(root, life, () => toast('Salvo. A bússola usa este ponto para o norte verdadeiro e o sol.'));
    const withPlace = (action) => () => {
      const place = picker.chosen();
      if (place) {
        action(`${place.latitude.toFixed(6)},${place.longitude.toFixed(6)}`);
      } else {
        toast('Escolha um ponto primeiro.');
      }
    };
    root.append(h('div', { class: 'row' },
      button('Copiar', withPlace((text) => { native.copy(text); toast('Coordenadas copiadas'); })),
      button('Compartilhar', withPlace((text) => native.shareText(`https://www.openstreetmap.org/?mlat=${text.split(',')[0]}&mlon=${text.split(',')[1]}#map=17/${text.replace(',', '/')}`))),
      button('Navegar', withPlace((text) => native.openLink(`geo:${text}?q=${text}`)))));
    life.native('launch-failed', () => toast('Nenhum app de mapas no celular.'));
  },
};
