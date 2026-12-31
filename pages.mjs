import process from 'node:process';
import { copyFile, mkdir } from 'node:fs/promises';
import { build, loadEnv } from 'vite';

const env = loadEnv('production', process.cwd());
for (const key of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_APP_ID', 'VITE_ADMIN_UID']) {
    if (!env[key]) throw new Error('Configurazione mancante per ' + key);
}
for (const key of ['VITE_FIREBASE_VAPID_KEY', 'VITE_FIREBASE_MESSAGING_SENDER_ID']) {
    if (!env[key]?.trim()) console.warn('::warning::Notifiche disattivate. Manca ' + key + ' in DIVANEXUS_ENV.');
}
await build({ base: '/divanexus/' });
// Static entry points let BrowserRouter handle direct visits and reloads on Pages.
for (const route of ['app', 'university', 'profile', 'admin', 'love-tracker']) {
    await mkdir('dist/' + route, { recursive: true });
    await copyFile('dist/index.html', 'dist/' + route + '/index.html');
}
