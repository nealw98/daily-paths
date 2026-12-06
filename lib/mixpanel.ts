import { Mixpanel } from 'mixpanel-react-native';
import { registerDeviceProperties } from './deviceAnalytics';

const token = process.env.EXPO_PUBLIC_MIXPANEL_TOKEN;

let mixpanel: Mixpanel | null = null;
let ready: Promise<Mixpanel | null> | null = null;

export function initMixpanel(): Promise<Mixpanel | null> {
  if (!token) {
    console.log('[ANALYTICS] Mixpanel token not found, skipping init');
    return Promise.resolve(null);
  }
  if (ready) return ready;

  ready = (async () => {
    const mp = new Mixpanel(token, true);
    await mp.init();
    // Device and layout super properties go on before anything can track,
    // so the first app_opened of the launch carries them.
    try {
      await registerDeviceProperties(mp);
    } catch (err) {
      console.log('[ANALYTICS] Failed to register device properties:', err);
    }
    mixpanel = mp;
    console.log('[ANALYTICS] Mixpanel initialized');
    return mp;
  })();
  return ready;
}

export function getMixpanel(): Mixpanel | null {
  return mixpanel;
}

/** Resolves once Mixpanel is initialized (null when there's no token). */
export function whenMixpanelReady(): Promise<Mixpanel | null> {
  return initMixpanel();
}
