// Boot: pick a quality tier, wait briefly for the display fonts (3D signs draw text on canvases), start the
// router, register this app's own service worker (scope /app/, ADR 0002).
import * as kit from './core/three-kit.js';
import { start } from './core/router.js';
import { sleep } from './core/util.js';

document.documentElement.dataset.q = kit.getQuality();

const fonts = ['Rakkas', 'Ruqaa', 'Messiri', 'Amiri'].map(f => document.fonts?.load(`40px ${f}`, 'زمان').catch(() => {}));
await Promise.race([Promise.all(fonts), sleep(1800)]);
start();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then(reg => {
    // Warm the offline cache with every file listed in precache.json, in the background.
    const warm = () => (reg.active || reg.waiting || reg.installing)?.postMessage?.('warm');
    navigator.serviceWorker.ready.then(() => setTimeout(warm, 4000));
  }).catch(() => {});
}
