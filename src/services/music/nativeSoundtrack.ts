import { Capacitor, registerPlugin } from '@capacitor/core';

export type NativeMusicIntent = { track: 'onboarding' | 'app'; playing: boolean; volume: number; fade: number };
export type NativeMusicState = { playing: boolean; track?: string; time?: number; volume?: number; outputVolume?: number; route?: string; error?: string };
const plugin = registerPlugin<{ update(intent: NativeMusicIntent): Promise<NativeMusicState> }>('NativeSoundtrack');
export const hasNativeSoundtrack = () => Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('NativeSoundtrack');

/** Serialize bridge calls and coalesce to the newest intent, so a delayed start
 * cannot win over a later mute/recording command. Unchanged polls check recovery. */
export class NativeSoundtrackController {
  state: NativeMusicState = { playing: false };
  private pending: NativeMusicIntent | null = null;
  private busy = false;
  private lastKey = '';
  private lastSent = 0;
  update(intent: NativeMusicIntent) {
    const key = JSON.stringify(intent);
    if (key === this.lastKey && Date.now() - this.lastSent < 1000) return;
    this.lastKey = key; this.lastSent = Date.now(); this.pending = intent;
    void this.flush();
  }
  private async flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.pending) {
        const intent = this.pending; this.pending = null;
        try { this.state = await plugin.update(intent); }
        catch { this.state = { playing: false, error: 'Native music unavailable' }; this.lastKey = ''; }
      }
    } finally { this.busy = false; }
  }
}
