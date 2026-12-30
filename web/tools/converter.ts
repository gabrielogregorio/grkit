import { preferences } from '../core/settings.ts';
import { h, setWindow, type Tool } from '../core/ui.ts';

interface Unit {
  readonly name: string;
  readonly toBase: (value: number) => number;
  readonly fromBase: (value: number) => number;
}

/** How many base units each one is worth. */
const LINEAR: Readonly<Record<string, readonly (readonly [name: string, factor: number])[]>> = {
  Comprimento: [
    ['mm', 0.001],
    ['cm', 0.01],
    ['m', 1],
    ['km', 1000],
    ['polegada', 0.0254],
    ['pé', 0.3048],
    ['jarda', 0.9144],
    ['milha', 1609.344],
    ['milha náutica', 1852],
  ],
  Peso: [
    ['mg', 1e-6],
    ['g', 0.001],
    ['kg', 1],
    ['tonelada', 1000],
    ['arroba (15 kg)', 15],
    ['onça', 0.028349523125],
    ['libra', 0.45359237],
  ],
  Volume: [
    ['ml', 0.001],
    ['litro', 1],
    ['m³', 1000],
    ['colher de chá (5 ml)', 0.005],
    ['colher de sopa (15 ml)', 0.015],
    ['xícara (240 ml)', 0.24],
    ['galão (EUA)', 3.785411784],
    ['onça líquida (EUA)', 0.0295735295625],
  ],
  Área: [
    ['cm²', 0.0001],
    ['m²', 1],
    ['hectare', 10000],
    ['km²', 1e6],
    ['alqueire paulista', 24200],
    ['alqueire mineiro', 48400],
    ['acre', 4046.8564224],
    ['pé²', 0.09290304],
  ],
  Velocidade: [
    ['m/s', 1],
    ['km/h', 1 / 3.6],
    ['mph', 0.44704],
    ['nó', 1852 / 3600],
  ],
  Tempo: [
    ['segundo', 1],
    ['minuto', 60],
    ['hora', 3600],
    ['dia', 86400],
    ['semana', 604800],
    ['ano (365 dias)', 31536000],
  ],
  Pressão: [
    ['Pa', 1],
    ['kPa', 1000],
    ['bar', 100000],
    ['psi', 6894.757293],
    ['atm', 101325],
    ['mmHg', 133.322387],
  ],
  Energia: [
    ['J', 1],
    ['kJ', 1000],
    ['kcal', 4184],
    ['Wh', 3600],
    ['kWh', 3.6e6],
    ['BTU', 1055.05585],
  ],
  Potência: [
    ['W', 1],
    ['kW', 1000],
    ['cv', 735.49875],
    ['hp', 745.699872],
  ],
  Dados: [
    ['byte', 1],
    ['kB', 1e3],
    ['MB', 1e6],
    ['GB', 1e9],
    ['TB', 1e12],
    ['KiB', 1024],
    ['MiB', 1048576],
    ['GiB', 1073741824],
  ],
};
const TEMPERATURE: readonly Unit[] = [
  { name: '°C', toBase: (value) => value, fromBase: (value) => value },
  { name: '°F', toBase: (value) => ((value - 32) * 5) / 9, fromBase: (value) => (value * 9) / 5 + 32 },
  { name: 'K', toBase: (value) => value - 273.15, fromBase: (value) => value + 273.15 },
];

const linearUnit = ([name, factor]: readonly [string, number]): Unit => ({
  name,
  toBase: (value) => value * factor,
  fromBase: (value) => value / factor,
});
const GROUPS = new Map<string, readonly Unit[]>([
  ...Object.entries(LINEAR).map(([name, units]) => [name, units.map(linearUnit)] as const),
  ['Temperatura', TEMPERATURE],
]);
const unitsOf = (group: string): readonly Unit[] => GROUPS.get(group) ?? TEMPERATURE;

/** Accepts "1.234,5" and "1234.5". */
function parseTyped(typed: string): number {
  return Number(typed.includes(',') ? typed.replace(/\./g, '').replace(',', '.') : typed);
}

export const converterTool: Tool = {
  id: 'converter',
  title: 'Conversor',
  icon: 'converter',
  mount(root) {
    setWindow({});
    let { group, from, amount } = preferences.get('converter');
    const list = h('div', { class: 'list' });
    const input = h('input', {
      class: 'field',
      style: 'font-size:28px;min-height:64px',
      inputmode: 'decimal',
      value: amount,
      'aria-label': 'Valor',
      oninput: () => {
        amount = input.value;
        paint();
      },
    });
    const option = (value: string, current: string): HTMLElement =>
      h('option', { value, selected: value === current }, value);
    const unitSelect = h('select', {
      class: 'field',
      'aria-label': 'Unidade',
      onchange: () => {
        from = unitSelect.value;
        paint();
      },
    });
    const fillUnits = (): void => unitSelect.replaceChildren(...unitsOf(group).map(({ name }) => option(name, from)));
    const groupSelect = h(
      'select',
      {
        class: 'field',
        'aria-label': 'Grandeza',
        onchange: () => {
          group = groupSelect.value;
          from = unitsOf(group)[0]?.name ?? '';
          fillUnits();
          paint();
        },
      },
      [...GROUPS.keys()].map((name) => option(name, group)),
    );
    const paint = (): void => {
      const typed = input.value.trim();
      const number = parseTyped(typed);
      const base =
        unitsOf(group)
          .find(({ name }) => name === from)
          ?.toBase(number) ?? NaN;
      list.replaceChildren(
        ...unitsOf(group)
          .filter(({ name }) => name !== from)
          .map(({ name, fromBase }) =>
            h(
              'div',
              {},
              h('span', { class: 'name' }, name),
              h(
                'b',
                { class: 'value', style: 'font-size:20px;font-weight:500' },
                typed && Number.isFinite(base)
                  ? fromBase(base).toLocaleString('pt-BR', { maximumSignificantDigits: 7 })
                  : '-',
              ),
            ),
          ),
      );
      preferences.set('converter', { group, from, amount });
    };
    fillUnits();
    paint();
    root.append(groupSelect, h('div', { class: 'row' }, input, unitSelect), list);
  },
};
