import { toast } from '@/shared/ui/toast';
import { nativePhone } from './native-phone';

export async function copyText(text: string): Promise<void> {
  await nativePhone.copy(text);
  toast('Copiado');
}
