import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Sheet } from '@/shared/ui/sheet';

const QUAKES = [
  { peak: 0.15, label: 'Leve, tipo caminhão passando' },
  { peak: 0.8, label: 'Moderado, balança o lustre' },
  { peak: 3, label: 'Forte, derruba coisas' },
  { peak: 9, label: 'De filme, destrói tudo' },
];

interface Props {
  readonly onChoose: (peak: number) => void;
  readonly onClose: () => void;
}

export function SimulatorSheet({ onChoose, onClose }: Props) {
  return (
    <Sheet title="Simular terremoto" onClose={onClose}>
      <Note>
        Soma um terremoto de mentira à leitura: primeiro a onda P, pequena e rápida, depois a onda S, que é a forte.
        Fica no histórico marcado como simulação.
      </Note>
      {QUAKES.map(({ peak, label }) => (
        <Button
          key={peak}
          label={label}
          onPress={() => {
            onChoose(peak);
            onClose();
          }}
        />
      ))}
      <Button label="Cancelar" onPress={onClose} />
    </Sheet>
  );
}
