import { Alert } from 'react-native';

interface Question {
  readonly title: string;
  readonly message: string;
  readonly action: string;
}

export function confirm({ title, message, action }: Question, onConfirm: () => void): void {
  Alert.alert(title, message, [
    { text: 'Cancelar', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
