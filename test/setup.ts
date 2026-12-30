import type * as RecordingPen from '@test/recording-pen';

jest.mock('expo-sqlite/kv-store', () => jest.requireActual<object>('@test/fake-storage'));
jest.mock('@/shared/phone/native-phone', () => jest.requireActual<object>('@test/fake-phone'));
jest.mock('@/shared/camera/native-camera', () => jest.requireActual<object>('@test/fake-camera'));
jest.mock('@/shared/ui/toast', () => ({ toast: jest.fn() }));
jest.mock('@/shared/ui/hide-header', () => ({ HideHeader: () => null }));
jest.mock('expo-sensors', () => jest.requireActual<object>('@test/fake-sensors'));
jest.mock('@shopify/react-native-skia', () => jest.requireActual<object>('@test/fake-skia'));
jest.mock('@/shared/drawing/skia-pen', () => ({
  createSkiaPen: () => jest.requireActual<typeof RecordingPen>('@test/recording-pen').createRecordingPen().pen,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
}));
