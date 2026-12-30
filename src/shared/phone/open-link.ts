import { Linking } from 'react-native';
import { toast } from '@/shared/ui/toast';

export async function openLink(address: string): Promise<void> {
  try {
    await Linking.openURL(address);
  } catch {
    toast('Nenhum app no celular abre isso.');
  }
}
