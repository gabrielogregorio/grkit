import { StyleSheet, View } from 'react-native';
import { nativePhone } from '@/shared/phone/native-phone';
import { AccessCard } from '@/shared/ui/access-card';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Screen } from '@/shared/ui/screen';
import { Section } from '@/shared/ui/section';
import { MODES } from './modes';
import { TestPad } from './test-pad';
import { TimePanel } from './time-panel';
import { useTaps } from './use-taps';

export function TapsScreen() {
  const { form, change, state } = useTaps();

  return (
    <Screen>
      {state.enabled ? (
        <Button
          label={state.shown ? 'Esconder a barra' : 'Mostrar a barra na tela'}
          kind={state.shown ? 'plain' : 'primary'}
          onPress={() => void nativePhone.tapShow(!state.shown)}
        />
      ) : (
        <AccessCard />
      )}
      <Section>Modo</Section>
      <View style={styles.modes}>
        {MODES.map(({ id, label }) => (
          <Button key={id} label={label} on={id === form.mode} onPress={() => change({ mode: id })} />
        ))}
      </View>
      <Note>{MODES.find(({ id }) => id === form.mode)?.about}</Note>
      <TimePanel form={form} onChange={change} />
      <TestPad />
      <Note>
        Volume para baixo sempre para tudo, e apagar a tela também. Na barra: Mover arrasta, Ponto e Tirar mudam os
        alvos, Ajustes abre estas mesmas opções flutuando, sem sair do app em uso.
      </Note>
      <Note>
        Para ligar sem abrir o app: ponha o widget Autoclicker na tela inicial ou o botão Autoclicker nas configurações
        rápidas.
      </Note>
    </Screen>
  );
}

const styles = StyleSheet.create({ modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
