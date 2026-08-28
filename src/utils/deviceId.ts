import { v4 as uuidv4 } from 'uuid';
import { safeStorage } from './safeStorage';

export function getDeviceId(): string {
  try {
    let deviceId = safeStorage.getItem('device_id');

    if (!deviceId) {
      deviceId = uuidv4();
      safeStorage.setItem('device_id', deviceId);
    }

    return deviceId;
  } catch (e) {
    console.warn('Error in getDeviceId:', e);
    return 'device_' + Math.random().toString(36).substring(2, 15);
  }
}
