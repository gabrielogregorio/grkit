import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { Note } from '@/shared/ui/note';
import { Sheet } from '@/shared/ui/sheet';
import { toast } from '@/shared/ui/toast';
import { restoreCalibrations, restoreEverything, restoreOptions } from './restore';

const CHOICES = [
  {
    label: 'Só os ajustes',
    title: 'Voltar os ajustes?',
    message:
      'Tema, unidades, alertas, autoclicker e luz noturna voltam ao padrão. Calibrações, históricos, contadores e viagens ficam.',
    restore: restoreOptions,
  },
  {
    label: 'Só as calibrações',
    title: 'Apagar as calibrações?',
    message: 'Nível, régua e decibelímetro voltam ao padrão de fábrica.',
    restore: restoreCalibrations,
  },
  {
    label: 'Tudo, como recém-instalado',
    title: 'Apagar tudo?',
    message: 'Apaga também contadores, timers, viagens, tremores, códigos lidos e check-up. Não dá para desfazer.',
    restore: restoreEverything,
  },
];

export function RestoreSheet({ onClose }: { readonly onClose: () => void }) {
  return (
    <Sheet title="Restaurar padrão" onClose={onClose}>
      <Note>As permissões do Android não mudam.</Note>
      {CHOICES.map(({ label, title, message, restore }) => (
        <Button
          key={label}
          label={label}
          onPress={() =>
            confirm({ title, message, action: 'Restaurar' }, () => {
              restore();
              onClose();
              toast('Restaurado.');
            })
          }
        />
      ))}
      <Button label="Cancelar" kind="primary" onPress={onClose} />
    </Sheet>
  );
}
