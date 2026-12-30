import { native } from '../core/native.ts';
import { button, h, setWindow, toast, type Tool } from '../core/ui.ts';
import { mountPlacePicker } from '../core/place.ts';

export const mapTool: Tool = {
  id: 'map',
  title: 'Mapa e posição',
  icon: 'map',
  mount(root, life) {
    setWindow({ keepOn: true });
    const picker = mountPlacePicker(root, life, () =>
      toast('Salvo. A bússola usa este ponto para o norte verdadeiro e o sol.'),
    );
    const withPlace = (action: (latitude: string, longitude: string) => void) => () => {
      const place = picker.chosen();
      if (place) {
        action(place.latitude.toFixed(6), place.longitude.toFixed(6));
      } else {
        toast('Escolha um ponto primeiro.');
      }
    };
    root.append(
      h(
        'div',
        { class: 'row' },
        button(
          'Copiar',
          withPlace((latitude, longitude) => {
            native.copy(`${latitude},${longitude}`);
            toast('Coordenadas copiadas');
          }),
        ),
        button(
          'Compartilhar',
          withPlace((latitude, longitude) =>
            native.shareText(
              `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`,
            ),
          ),
        ),
        button(
          'Navegar',
          withPlace(
            (latitude, longitude) => void native.openLink(`geo:${latitude},${longitude}?q=${latitude},${longitude}`),
          ),
        ),
      ),
    );
    life.native('launch-failed', () => toast('Nenhum app de mapas no celular.'));
  },
};
