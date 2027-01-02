import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { currentDevice } from '../input';
import { settings } from '../settings';

/** Vibration auf Mobilgeräten (nativ oder über die Web-API) und im Gamepad. */
export function haptic(k: 'light' | 'medium' | 'heavy' | 'success' | 'error') {
  if (!settings.vibration) return;
  if (currentDevice() === 'gamepad') {
    const p = navigator.getGamepads().find(Boolean);
    const m = { light: 0.25, medium: 0.5, heavy: 1, success: 0.5, error: 1 }[k];
    void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: k === 'heavy' || k === 'error' ? 220 : 90, strongMagnitude: m, weakMagnitude: m }).catch(() => {});
    return;
  }
  if (currentDevice() !== 'touch') return;
  const run = k === 'success' ? Haptics.notification({ type: NotificationType.Success }) : k === 'error' ? Haptics.notification({ type: NotificationType.Error }) : Haptics.impact({ style: { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy }[k] });
  run.catch(() => {});
}
