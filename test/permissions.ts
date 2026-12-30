import { PermissionsAndroid } from 'react-native';

/** Android answers every permission the same way. Without this, tests have all of them refused. */
export function answerPermissions(given: boolean): void {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(given);
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(given ? 'granted' : 'denied');
}
