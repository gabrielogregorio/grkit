import { PermissionsAndroid, Platform } from 'react-native';
import { reloadSensors } from './sensor-stream';

const NAMES = {
  location: PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  microphone: PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  camera: PermissionsAndroid.PERMISSIONS.CAMERA,
  steps: PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION,
  notifications: PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
} as const;
export type Permission = keyof typeof NAMES;

/** Before Android 13 notifications need no permission. */
const isGivenByDefault = (permission: Permission): boolean =>
  permission === 'notifications' && Number(Platform.Version) < 33;

export async function hasPermission(permission: Permission): Promise<boolean> {
  return isGivenByDefault(permission) || PermissionsAndroid.check(NAMES[permission]);
}

/** Asks only when it was not given yet. */
export async function askPermission(permission: Permission): Promise<boolean> {
  if (await hasPermission(permission)) {
    return true;
  }
  const given = (await PermissionsAndroid.request(NAMES[permission])) === PermissionsAndroid.RESULTS.GRANTED;
  if (given && permission === 'steps') {
    // Android hides the step sensors from the list until this permission is given.
    reloadSensors();
  }

  return given;
}
