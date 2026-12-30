import { Chart } from '@/shared/chart/chart';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import { useSetting } from '@/shared/settings/use-setting';
import { BigNumber } from '@/shared/ui/big-number';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Slider } from '@/shared/ui/slider';
import { StatusText } from '@/shared/ui/status-text';
import { SwitchRow } from '@/shared/ui/switch-row';
import { toast } from '@/shared/ui/toast';
import { Warning } from '@/shared/ui/warning';
import { MAX_THRESHOLD, METAL_DEFAULTS, MIN_THRESHOLD, type MetalOptions } from './metal-options';
import { metalStatus } from './metal-status';
import { metalSetting } from './settings';
import { CHART_SECONDS, useMetal } from './use-metal';

export function MetalScreen() {
  const [options, setOptions] = useSetting(metalSetting);
  const change = (part: Partial<MetalOptions>): void => setOptions({ ...options, ...part });
  const setLimit = (threshold: number): void => change({ threshold: clamp(threshold, MIN_THRESHOLD, MAX_THRESHOLD) });
  const metal = useMetal(options, (threshold) => {
    setLimit(threshold);
    toast(`Pronto. O alerta dispara a partir de ${threshold} µT.`);
  });

  return (
    <Screen keepAwake>
      {!metal.available && <Warning>Este aparelho não tem magnetômetro.</Warning>}
      <BigNumber value={formatNumber(metal.change, 1)} unit="µT" alert={metal.alert} />
      <StatusText>{metalStatus({ settled: metal.base !== null, lesson: metal.lesson, alert: metal.alert })}</StatusText>
      <Chart
        label="Variação do campo nos últimos segundos"
        points={metal.points}
        colors={['accent']}
        seconds={CHART_SECONDS}
        minimumSpan={20}
        digits={0}
        floor={0}
        mark={options.threshold}
      />
      <Slider
        label="Alerta a partir de"
        shown={`${options.threshold} µT`}
        value={options.threshold}
        minimum={MIN_THRESHOLD}
        maximum={MAX_THRESHOLD}
        onChange={setLimit}
      />
      <Row>
        <Button label="− 1" onPress={() => setLimit(options.threshold - 1)} />
        <Button label="+ 1" onPress={() => setLimit(options.threshold + 1)} />
        <Button label="Ajustar sozinho" onPress={metal.learn} />
      </Row>
      <Button label="Zerar aqui" kind="primary" onPress={metal.zero} />
      <Row>
        <SwitchRow label="Som" on={options.sound} onChange={(sound) => change({ sound })} />
        <SwitchRow label="Vibrar" on={options.vibrate} onChange={(vibrate) => change({ vibrate })} />
      </Row>
      <SwitchRow
        label="Ignorar giro do celular"
        on={options.ignoreTurns}
        onChange={(ignoreTurns) => {
          change({ ignoreTurns });
          metal.zero();
        }}
      />
      <SwitchRow
        label="Acompanhar o ambiente aos poucos"
        on={options.follow}
        onChange={(follow) => change({ follow })}
      />
      <Readouts
        values={[
          ['Campo total', `${formatNumber(Math.hypot(...metal.field), 1)} µT`],
          ['Referência', metal.base === null ? 'lendo' : `${formatNumber(metal.base, 1)} µT`],
          ['Pico', `${formatNumber(metal.peak, 1)} µT`],
          ['X / Y / Z', metal.field.map((value) => formatNumber(value)).join(' / ')],
        ]}
      />
      <Button
        label="Voltar ao padrão"
        onPress={() => {
          setOptions(METAL_DEFAULTS);
          metal.zero();
          toast('Metais voltou ao padrão.');
        }}
      />
      <Note>
        Apita à toa? Toque em Ajustar sozinho e ande com o celular longe de metal: ele mede quanto o lugar varia e põe o
        alerta logo acima. Para procurar algo pequeno na parede, baixe o alerta e, se não for girar o celular, desligue
        Ignorar giro: fica mais sensível.
      </Note>
      <Note>
        Acha ferro e aço (prego, parafuso, vergalhão) a poucos centímetros. Não acha cobre, alumínio nem fio com
        segurança: não use para decidir onde furar perto de instalação elétrica.
      </Note>
    </Screen>
  );
}
