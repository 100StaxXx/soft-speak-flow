import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

/** Temporary local-device evidence; enabled only by the dedicated build flag. */
export function startNativeMusicDiagnostics(read: () => unknown) {
  const history: unknown[] = [];
  let writing = false;
  const sample = async () => {
    if (writing) return;
    writing = true;
    history.push(read());
    if (history.length > 20) history.shift();
    try {
      await Filesystem.writeFile({ directory: Directory.Cache, path: 'cosmiq-music-diagnostics.json',
        data: JSON.stringify(history), encoding: Encoding.UTF8 });
    } catch { /* Diagnostics must never affect playback. */ }
    finally { writing = false; }
  };
  void sample();
  window.setInterval(() => { void sample(); }, 2000);
}
