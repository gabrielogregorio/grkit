import { toast } from '@/shared/ui/toast';
import { nativePhone } from './native-phone';

export async function saveText(name: string, mimeType: string, text: string): Promise<void> {
  const saved = await nativePhone.saveText(name, mimeType, text);
  toast(saved ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar o arquivo.');
}
